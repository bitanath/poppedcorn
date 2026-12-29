import { reddit, redis } from '@devvit/web/server';
import {
  CORRECT_LETTER_BONUS_MS,
  DEFAULT_HINT_POWERUPS,
  DEFAULT_TIME_POWERUPS,
  GRACE_MS,
  POWERUP_BONUS_MS,
  ROUND_DURATION_MS,
  WRONG_LETTER_BONUS_MS,
  answerLetters,
  levelForXp,
} from '../shared/api';
import type {
  HintResponse,
  LeaderboardEntry,
  LeaderboardResponse,
  LetterResponse,
  PowerupCounts,
  Profile,
  ResumeResponse,
  RoundData,
  SubmitResponse,
  TimeResponse,
} from '../shared/api';
import {
  MOVIES,
  getMovieByHash,
  movieMascot,
  movieUnpixellated,
  moviePoster,
  randomMovie,
} from './content';
import type { Movie } from './content';
import { buildDailyCongratsMessage, pickHintForDay, warmHintPool } from './llm';
import {
  KEYS,
  addPowerups,
  cacheAvatar,
  defaultProfile,
  getCachedAvatar,
  getPowerups,
  getProfile,
  saveProfile,
  spendPowerup,
} from './store';

export class GameError extends Error {
  constructor(
    message: string,
    public readonly status: 400 | 404 | 409 | 403 = 400
  ) {
    super(message);
  }
}

function dateKeyOf(ts: number): string {
  return new Date(ts).toISOString().slice(0, 10);
}

function dayNumber(dateKey: string): number {
  return Math.floor(Date.parse(`${dateKey}T00:00:00Z`) / 86_400_000);
}

export function todayKey(now = Date.now()): string {
  return dateKeyOf(now);
}

export function dailyMovie(dateKey: string): Movie {
  const index = ((dayNumber(dateKey) % MOVIES.length) + MOVIES.length) % MOVIES.length;
  return MOVIES[index]!;
}

export function todayDailyMovie(now = Date.now()): Movie {
  return dailyMovie(todayKey(now));
}

export async function initInfo(userId: string | undefined): Promise<{
  profile: Profile;
}> {
  if (!userId) {
    return { profile: defaultProfile() };
  }
  const profile = await getProfile(userId);
  return { profile };
}

async function pickEndlessMovie(userId: string | undefined): Promise<Movie> {
  if (!userId) return randomMovie();

  const seenKey = KEYS.seen(userId);
  const seenCount = await redis.hLen(seenKey);
  if (seenCount >= MOVIES.length) {
    await redis.del(seenKey);
    return randomMovie();
  }

  for (let attempt = 0; attempt < 60; attempt++) {
    const candidate = randomMovie();
    const seen = await redis.hGet(seenKey, candidate.hash);
    if (seen === undefined) return candidate;
  }

  const seen = await redis.hGetAll(seenKey);
  const unseen = MOVIES.filter((movie) => seen[movie.hash] === undefined);
  if (unseen.length === 0) {
    await redis.del(seenKey);
    return randomMovie();
  }
  return unseen[Math.floor(Math.random() * unseen.length)]!;
}

export async function createRound(params: {
  userId: string | undefined;
  movieHash?: string | undefined;
  dailyDate?: string | undefined;
}): Promise<RoundData> {
  const { userId, movieHash, dailyDate } = params;

  let movie: Movie | undefined;
  let fixedClue: string | null = null;
  let roundDailyDate = '';
  let roundDailyPostId = '';

  if (dailyDate && /^\d{4}-\d{2}-\d{2}$/.test(dailyDate)) {
    const record = await redis.hGetAll(KEYS.daily(dailyDate));
    if (record.movieHash && record.clue && (!movieHash || record.movieHash === movieHash)) {
      const daily = getMovieByHash(record.movieHash);
      if (daily) {
        movie = daily;
        fixedClue = record.clue;
        roundDailyDate = dailyDate;
        roundDailyPostId = record.postId ?? '';
      }
    }
  }

  if (!movie) {
    if (movieHash) {
      const requested = getMovieByHash(movieHash);
      if (!requested) throw new GameError('Movie not found', 404);
      movie = requested;
    } else {
      movie = await pickEndlessMovie(userId);
    }
  }

  const clue = fixedClue ?? (await pickHintForDay(movie, Date.now(), false));
  const now = Date.now();
  const roundId = crypto.randomUUID();
  const deadline = now + ROUND_DURATION_MS;

  await redis.hSet(KEYS.round(roundId), {
    owner: userId ?? 'guest',
    movieHash: movie.hash,
    startedAt: String(now),
    deadline: String(deadline),
    durationMs: String(ROUND_DURATION_MS),
    clue,
    dailyDate: roundDailyDate,
    dailyPostId: roundDailyPostId,
    submitted: '0',
    progress: '0',
    hintUsed: '0',
    timeUsed: '0',
    frozenAt: '',
  });
  await redis.expire(KEYS.round(roundId), 3600);
  if (userId) {
    await redis.hSet(KEYS.seen(userId), { [movie.hash]: '1' });
  }
  if (!fixedClue) {
    void warmHintPool(movie);
  }

  const powerups: PowerupCounts = userId
    ? await getPowerups(userId)
    : {
        hint: DEFAULT_HINT_POWERUPS,
        time: DEFAULT_TIME_POWERUPS,
      };

  return {
    roundId,
    movieHash: movie.hash,
    poster: moviePoster(movie),
    answer: movie.name,
    durationMs: ROUND_DURATION_MS,
    deadline,
    serverNow: now,
    powerups,
    mascot: movieMascot(movie),
  };
}

interface StoredRound {
  owner: string;
  movieHash: string;
  startedAt: string;
  deadline: string;
  durationMs: string;
  clue: string;
  dailyDate?: string;
  dailyPostId?: string;
  submitted: string;
  progress: string;
  hintUsed: string;
  timeUsed: string;
  /** Timestamp (ms) when the timer was frozen by an open hint, or '' when running. */
  frozenAt?: string;
}

async function loadRound(roundId: string, userId: string | undefined): Promise<StoredRound> {
  const round = (await redis.hGetAll(KEYS.round(roundId))) as Partial<StoredRound>;
  if (!round.movieHash || !round.deadline) {
    throw new GameError('Round not found or expired', 404);
  }
  const owner = userId ?? 'guest';
  if (round.owner !== owner) {
    throw new GameError('This round belongs to someone else', 403);
  }
  return round as StoredRound;
}

function frozenAtOf(round: StoredRound): number {
  const value = parseInt(round.frozenAt || '0', 10);
  return Number.isFinite(value) && value > 0 ? value : 0;
}

function isRoundFrozen(round: StoredRound): boolean {
  return frozenAtOf(round) > 0;
}

/** Deadline while accounting for time spent frozen by an open hint. */
function effectiveDeadline(round: StoredRound, now: number): number {
  const deadline = parseInt(round.deadline, 10);
  const frozenAt = frozenAtOf(round);
  return frozenAt > 0 ? deadline + Math.max(0, now - frozenAt) : deadline;
}

function guestPowerups(round: StoredRound): PowerupCounts {
  const hintUsed = parseInt(round.hintUsed || '0', 10) || 0;
  const timeUsed = parseInt(round.timeUsed || '0', 10) || 0;
  return {
    hint: Math.max(0, DEFAULT_HINT_POWERUPS - hintUsed),
    time: Math.max(0, DEFAULT_TIME_POWERUPS - timeUsed),
  };
}

async function roundPowerups(round: StoredRound, userId: string | undefined): Promise<PowerupCounts> {
  return userId ? getPowerups(userId) : guestPowerups(round);
}

async function consumeRoundPowerup(
  roundId: string,
  round: StoredRound,
  userId: string | undefined,
  kind: keyof PowerupCounts
): Promise<PowerupCounts> {
  if (userId) {
    const remaining = await spendPowerup(userId, kind);
    if (remaining === null) {
      throw new GameError(`No ${kind} powerups left`, 409);
    }
    return getPowerups(userId);
  }

  const field = kind === 'hint' ? 'hintUsed' : 'timeUsed';
  const seed = kind === 'hint' ? DEFAULT_HINT_POWERUPS : DEFAULT_TIME_POWERUPS;
  const used = parseInt(round[field] || '0', 10) || 0;
  if (used >= seed) {
    throw new GameError(`No ${kind} powerups left`, 409);
  }
  const newUsed = await redis.hIncrBy(KEYS.round(roundId), field, 1);
  round[field] = String(newUsed);
  return guestPowerups(round);
}

async function resolveUsername(userId: string): Promise<string | null> {
  const cached = await redis.hGet(KEYS.usernames, userId);
  if (cached) return cached;
  try {
    const username = await reddit.getCurrentUsername();
    if (username) {
      await redis.hSet(KEYS.usernames, { [userId]: username });
      return username;
    }
  } catch (error) {
    console.warn('Could not resolve username for congrats:', error);
  }
  return null;
}

async function postDailyCongrats(round: StoredRound, userId: string, now: number): Promise<void> {
  const dateKey = round.dailyDate;
  const postId = round.dailyPostId;
  if (!dateKey || !postId || !postId.startsWith('t3_')) return;
  try {
    const username = await resolveUsername(userId);
    if (!username) return;

    const dedupeKey = KEYS.dailySolved(dateKey);
    const claimed = await redis.hSetNX(dedupeKey, userId, '1');
    if (claimed !== 1) return;

    const startedAt = parseInt(round.startedAt, 10) || now;
    const seconds = Math.max(1, Math.round((now - startedAt) / 1000));
    const text = await buildDailyCongratsMessage(username, seconds);
    try {
      await reddit.submitComment({
        id: postId as `t3_${string}`,
        text,
        runAs: 'APP',
      });
    } catch (error) {
      await redis.hDel(dedupeKey, [userId]);
      console.warn(
        'Daily congrats comment failed:',
        error instanceof Error ? error.message : error
      );
    }
  } catch (error) {
    console.warn('Daily congrats error:', error instanceof Error ? error.message : error);
  }
}

async function finalizeRound(params: {
  roundId: string;
  round: StoredRound;
  userId: string | undefined;
  movie: Movie;
  correct: boolean;
}): Promise<SubmitResponse> {
  const { roundId, round, userId, movie, correct } = params;
  const now = Date.now();
  const deadline = effectiveDeadline(round, now);
  const expired = now > deadline + GRACE_MS;
  const isCorrect = correct && !expired;

  await redis.hSet(KEYS.round(roundId), { submitted: '1', frozenAt: '' });
  await redis.hIncrBy(KEYS.movieStats, `${movie.hash}:attempts`, 1);
  if (isCorrect) {
    await redis.hIncrBy(KEYS.movieStats, `${movie.hash}:solves`, 1);
  }

  const solution = {
    name: movie.name,
    funfact: movie.funfact,
    poster: moviePoster(movie),
    unpixellated: movieUnpixellated(movie),
    clue: round.clue,
  };

  const baseProfile = userId
    ? await getProfile(userId)
    : { ...defaultProfile(), powerups: guestPowerups(round) };

  if (!isCorrect) {
    // Never reveal the movie details on a miss / timeout / skip.
    return {
      correct: false,
      expired,
      points: 0,
      profile: baseProfile,
      levelUp: false,
      message: expired ? 'Time is up!' : 'Not quite!',
    };
  }

  const points = 1;

  if (!userId) {
    return {
      correct: true,
      expired: false,
      points,
      profile: baseProfile,
      solution,
      levelUp: false,
      message: 'Sign in to save your score and progress!',
    };
  }

  const profile = await getProfile(userId);
  const previousLevel = profile.level;
  profile.xp += 10;
  profile.solved += 1;
  profile.level = levelForXp(profile.xp);
  let levelUp = false;
  if (profile.level > previousLevel) {
    levelUp = true;
    await addPowerups(userId, 'time', profile.level - previousLevel);
  }
  // Every correct guess grants +1 Hint and +1 Time powerup.
  await addPowerups(userId, 'hint', 1);
  await addPowerups(userId, 'time', 1);

  await saveProfile(userId, profile);
  await redis.zIncrBy(KEYS.leaderboard, userId, 1);
  profile.powerups = await getPowerups(userId);

  if (round.dailyDate && round.dailyPostId) {
    await postDailyCongrats(round, userId, now);
  }

  return {
    correct: true,
    expired: false,
    points,
    profile,
    solution,
    levelUp,
  };
}

export async function submitLetter(params: {
  roundId: string;
  userId: string | undefined;
  letter: string;
}): Promise<LetterResponse> {
  const { roundId, userId } = params;
  const round = await loadRound(roundId, userId);
  if (round.submitted === '1') {
    throw new GameError('Round already finished', 409);
  }
  if (isRoundFrozen(round)) {
    throw new GameError('Hint is open — close it to continue', 409);
  }
  const movie = getMovieByHash(round.movieHash);
  if (!movie) throw new GameError('Movie not found', 404);

  const letter = params.letter.trim().toUpperCase().slice(0, 1);
  if (!/^[A-Z]$/.test(letter)) throw new GameError('Invalid letter', 400);

  const now = Date.now();
  const currentDeadline = parseInt(round.deadline, 10);
  if (now > currentDeadline + GRACE_MS) {
    const result = await finalizeRound({
      roundId,
      round,
      userId,
      movie,
      correct: false,
    });
    return {
      correct: false,
      deadline: currentDeadline,
      serverNow: now,
      solved: true,
      expired: true,
      powerups: result.profile.powerups,
      result,
      timeDeltaMs: 0,
    };
  }

  const letters = answerLetters(movie.name).toUpperCase();
  const progress = parseInt(round.progress || '0', 10) || 0;
  const expected = letters[progress] ?? '';

  if (letter === expected) {
    const nextProgress = progress + 1;
    await redis.hSet(KEYS.round(roundId), { progress: String(nextProgress) });
    const newDeadline = await redis.hIncrBy(
      KEYS.round(roundId),
      'deadline',
      CORRECT_LETTER_BONUS_MS
    );
    round.deadline = String(newDeadline);
    round.progress = String(nextProgress);
    const powerups = await roundPowerups(round, userId);

    if (nextProgress >= letters.length) {
      const result = await finalizeRound({
        roundId,
        round,
        userId,
        movie,
        correct: true,
      });
      return {
        correct: true,
        deadline: newDeadline,
        serverNow: Date.now(),
        solved: true,
        expired: result.expired,
        powerups: result.profile.powerups,
        result,
        timeDeltaMs: CORRECT_LETTER_BONUS_MS,
      };
    }

    if (Date.now() > newDeadline + GRACE_MS) {
      const result = await finalizeRound({
        roundId,
        round,
        userId,
        movie,
        correct: false,
      });
      return {
        correct: true,
        deadline: newDeadline,
        serverNow: Date.now(),
        solved: true,
        expired: true,
        powerups: result.profile.powerups,
        result,
        timeDeltaMs: CORRECT_LETTER_BONUS_MS,
      };
    }

    return {
      correct: true,
      deadline: newDeadline,
      serverNow: Date.now(),
      solved: false,
      expired: false,
      powerups,
      timeDeltaMs: CORRECT_LETTER_BONUS_MS,
    };
  }

  const newDeadline = await redis.hIncrBy(
    KEYS.round(roundId),
    'deadline',
    WRONG_LETTER_BONUS_MS
  );
  round.deadline = String(newDeadline);
  const powerups = await roundPowerups(round, userId);

  if (Date.now() > newDeadline + GRACE_MS) {
    const result = await finalizeRound({
      roundId,
      round,
      userId,
      movie,
      correct: false,
    });
    return {
      correct: false,
      deadline: newDeadline,
      serverNow: Date.now(),
      solved: true,
      expired: true,
      powerups: result.profile.powerups,
      result,
      timeDeltaMs: WRONG_LETTER_BONUS_MS,
    };
  }

  return {
    correct: false,
    deadline: newDeadline,
    serverNow: Date.now(),
    solved: false,
    expired: false,
    powerups,
    timeDeltaMs: WRONG_LETTER_BONUS_MS,
  };
}

export async function giveUpRound(params: {
  roundId: string;
  userId: string | undefined;
}): Promise<SubmitResponse> {
  const { roundId, userId } = params;
  const round = await loadRound(roundId, userId);
  if (round.submitted === '1') {
    throw new GameError('Round already finished', 409);
  }
  if (isRoundFrozen(round)) {
    throw new GameError('Hint is open — close it to continue', 409);
  }
  const movie = getMovieByHash(round.movieHash);
  if (!movie) throw new GameError('Movie not found', 404);
  return finalizeRound({ roundId, round, userId, movie, correct: false });
}

export async function useHintPowerup(params: {
  roundId: string;
  userId: string | undefined;
}): Promise<HintResponse> {
  const { roundId, userId } = params;
  const round = await loadRound(roundId, userId);
  if (round.submitted === '1') throw new GameError('Round already finished', 409);

  const now = Date.now();
  const frozenAt = frozenAtOf(round);
  if (frozenAt > 0) {
    // Already frozen by this hint (e.g. retried request): never charge twice.
    const powerups = await roundPowerups(round, userId);
    return {
      clue: round.clue,
      powerups,
      deadline: parseInt(round.deadline, 10) + Math.max(0, now - frozenAt),
      serverNow: now,
    };
  }

  if (now > parseInt(round.deadline, 10) + GRACE_MS) {
    throw new GameError('Too late — time already ran out', 409);
  }
  const powerups = await consumeRoundPowerup(roundId, round, userId, 'hint');
  const freezeAt = Date.now();
  await redis.hSet(KEYS.round(roundId), {
    hintRevealed: '1',
    frozenAt: String(freezeAt),
  });
  return {
    clue: round.clue,
    powerups,
    deadline: parseInt(round.deadline, 10),
    serverNow: freezeAt,
  };
}

export async function useTimePowerup(params: {
  roundId: string;
  userId: string | undefined;
}): Promise<TimeResponse> {
  const { roundId, userId } = params;
  const round = await loadRound(roundId, userId);
  if (round.submitted === '1') throw new GameError('Round already finished', 409);
  if (isRoundFrozen(round)) {
    throw new GameError('Hint is open — close it to continue', 409);
  }
  const now = Date.now();
  if (now > parseInt(round.deadline, 10) + GRACE_MS) {
    throw new GameError('Too late — time already ran out', 409);
  }
  const powerups = await consumeRoundPowerup(roundId, round, userId, 'time');
  const newDeadline = await redis.hIncrBy(KEYS.round(roundId), 'deadline', POWERUP_BONUS_MS);
  return {
    deadline: newDeadline,
    serverNow: Date.now(),
    powerups,
    timeDeltaMs: POWERUP_BONUS_MS,
  };
}

export async function resumeRound(params: {
  roundId: string;
  userId: string | undefined;
}): Promise<ResumeResponse> {
  const { roundId, userId } = params;
  const round = await loadRound(roundId, userId);
  if (round.submitted === '1') throw new GameError('Round already finished', 409);
  const now = Date.now();
  const frozenAt = frozenAtOf(round);
  if (frozenAt <= 0) {
    return { deadline: parseInt(round.deadline, 10), serverNow: now };
  }
  const pausedMs = Math.max(0, now - frozenAt);
  const newDeadline = await redis.hIncrBy(KEYS.round(roundId), 'deadline', pausedMs);
  await redis.hSet(KEYS.round(roundId), { frozenAt: '' });
  return { deadline: newDeadline, serverNow: Date.now() };
}


interface ResolvedRow {
  rank: number;
  username: string;
  score: number;
  level: number;
  isMe: boolean;
  avatarUrl: string | null;
}

async function resolveRows(
  rows: Array<{ member: string; score: number; rank: number }>,
  meId: string | undefined
): Promise<ResolvedRow[]> {
  const ids = [...new Set([...rows.map((r) => r.member), ...(meId ? [meId] : [])])];
  const [names, profiles] = await Promise.all([
    Promise.all(ids.map((id) => redis.hGet(KEYS.usernames, id))),
    Promise.all(ids.map((id) => redis.hGet(KEYS.players, id))),
  ]);

  const usernameById = new Map<string, string>();
  const levelById = new Map<string, number>();
  ids.forEach((id, i) => {
    const name = names[i];
    usernameById.set(
      id,
      typeof name === 'string' && name.length > 0 ? name : `player_${id.slice(-4)}`
    );
    let level = 1;
    const rawProfile = profiles[i];
    if (typeof rawProfile === 'string') {
      try {
        const parsed = JSON.parse(rawProfile) as { level?: number };
        level = parsed.level ?? 1;
      } catch {
        level = 1;
      }
    }
    levelById.set(id, level);
  });

  const avatarById = new Map<string, string | null>();
  await Promise.all(
    ids.map(async (id) => {
      let url = await getCachedAvatar(id);
      if (!url) {
        const username = usernameById.get(id);
        if (username && !username.startsWith('player_')) {
          try {
            const fetched = await reddit.getSnoovatarUrl(username);
            if (fetched) {
              url = fetched;
              await cacheAvatar(id, fetched);
            }
          } catch (error) {
            console.warn(`Could not fetch snoovatar for ${username}:`, error);
          }
        }
      }
      avatarById.set(id, url ?? null);
    })
  );

  return rows.map((r) => ({
    rank: r.rank,
    username: usernameById.get(r.member) ?? 'unknown',
    score: r.score,
    level: levelById.get(r.member) ?? 1,
    isMe: r.member === meId,
    avatarUrl: avatarById.get(r.member) ?? null,
  }));
}

export async function getLeaderboard(userId: string | undefined): Promise<LeaderboardResponse> {
  const totalPlayers = await redis.zCard(KEYS.leaderboard);
  const top = await redis.zRange(KEYS.leaderboard, 0, 9, { by: 'rank', reverse: true });
  const sorted = [...top].sort((a, b) => b.score - a.score);

  const rows = sorted.map((entry, i) => ({
    member: entry.member,
    score: entry.score,
    rank: i + 1,
  }));

  const resolved = await resolveRows(rows, userId);

  let me: LeaderboardEntry | null = null;
  if (userId) {
    const inTop = resolved.find((r) => r.isMe);
    if (inTop) {
      me = inTop;
    } else {
      const [score, rankAsc] = await Promise.all([
        redis.zScore(KEYS.leaderboard, userId),
        redis.zRank(KEYS.leaderboard, userId),
      ]);
      if (score !== undefined && rankAsc !== undefined) {
        const rank = totalPlayers - rankAsc;
        const [meRow] = await resolveRows([{ member: userId, score, rank }], userId);
        me = meRow ?? null;
      }
    }
  }

  return { entries: resolved, me, totalPlayers };
}
