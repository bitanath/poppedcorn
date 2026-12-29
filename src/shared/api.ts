export interface PowerupCounts {
  hint: number;
  time: number;
}

export interface Profile {
  xp: number;
  level: number;
  solved: number;
  powerups: PowerupCounts;
}

export interface InitResponse {
  username: string | null;
  loggedIn: boolean;
  profile: Profile;
  subredditName: string | undefined;
}

export interface MascotUrls {
  kernel: string;
  popcorn: string;
}

export interface RoundData {
  roundId: string;
  movieHash: string;
  poster: string;
  answer: string;
  durationMs: number;
  deadline: number;
  serverNow: number;
  powerups: PowerupCounts;
  mascot: MascotUrls;
}

export interface RevealedSolution {
  name: string;
  funfact: string;
  poster: string;
  unpixellated: string;
  clue: string;
}

export interface SubmitResponse {
  correct: boolean;
  expired: boolean;
  points: number;
  profile: Profile;
  /** Only present when the player guessed correctly. */
  solution?: RevealedSolution;
  levelUp: boolean;
  message?: string;
}

export interface LetterResponse {
  correct: boolean;
  deadline: number;
  serverNow: number;
  solved: boolean;
  expired: boolean;
  powerups: PowerupCounts;
  result?: SubmitResponse;
  /** Positive bonus added to the timer for this guess (0 if no guess was processed). */
  timeDeltaMs: number;
}

export interface HintResponse {
  clue: string;
  powerups: PowerupCounts;
  deadline: number;
  serverNow: number;
}

export interface TimeResponse {
  deadline: number;
  serverNow: number;
  powerups: PowerupCounts;
  /** Positive time added to the deadline by this powerup, in ms. */
  timeDeltaMs: number;
}

export interface ResumeResponse {
  deadline: number;
  serverNow: number;
}


export interface LeaderboardEntry {
  rank: number;
  username: string;
  score: number;
  level: number;
  isMe: boolean;
  avatarUrl: string | null;
}

export interface LeaderboardResponse {
  entries: LeaderboardEntry[];
  me: LeaderboardEntry | null;
  totalPlayers: number;
}

export type ApiError = { status: 'error'; message: string };

export const POSTER_SIZE = 384;
export const ROUND_DURATION_MS = 120_000;
export const POWERUP_BONUS_MS = 60_000;
export const CORRECT_LETTER_BONUS_MS = 2_000;
export const WRONG_LETTER_BONUS_MS = 1_000;
export const GRACE_MS = 1_500;
export const DEFAULT_HINT_POWERUPS = 3;
export const DEFAULT_TIME_POWERUPS = 3;
export const MAX_CHARGE = 99;

export function posterKey(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function posterPath(name: string): string {
  return `/posters/${posterKey(name)}.webp`;
}

export function unpixellatedPath(name: string): string {
  return `/unpixellated/${posterKey(name)}.webp`;
}

/** Letters used in the gameplay letter bank (a-z only). */
export function answerLetters(name: string): string {
  return name.toLowerCase().replace(/[^a-z]/g, '');
}

export function normalizeGuess(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Build the scrambled letter bank: the actual title's letters, optionally
 * padded with the letters of a "bait" movie title when the combined length is
 * short enough (<= 28 letters). Sorted for display.
 */
export function pickLetterBank(actualName: string, similarTitles: string[]): string[] {
  const actual = answerLetters(actualName);
  let best = actual;
  let bestLen = Infinity;

  for (const title of similarTitles) {
    const combined = actual + answerLetters(title);
    if (combined.length <= 28 && combined.length < bestLen) {
      bestLen = combined.length;
      best = combined;
    }
  }

  return best.toUpperCase().split('').sort();
}

export function levelForXp(xp: number): number {
  return 1 + Math.floor(xp / 150);
}

export function xpIntoLevel(xp: number): number {
  return xp % 150;
}
