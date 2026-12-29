import { redis } from '@devvit/web/server';
import type { PowerupCounts, Profile } from '../shared/api';
import { DEFAULT_HINT_POWERUPS, DEFAULT_TIME_POWERUPS } from '../shared/api';

export const KEYS = {
  players: 'app:players',
  hintPowerups: 'app:powerups:hint',
  timePowerups: 'app:powerups:time',
  usernames: 'app:usernames',
  avatars: 'app:avatars',
  leaderboard: 'app:leaderboard',
  movieStats: 'app:movie_stats',
  llmHints: 'app:llm_hints',
  meta: 'app:meta',
  seen: (userId: string) => `app:seen:${userId}`,
  daily: (dateKey: string) => `app:daily:${dateKey}`,
  dailySolved: (dateKey: string) => `app:daily_solved:${dateKey}`,
  round: (roundId: string) => `app:round:${roundId}`,
  hintBudget: (dateKey: string) => `app:hint_budget:${dateKey}`,
} as const;

export function defaultPowerups(): PowerupCounts {
  return {
    hint: DEFAULT_HINT_POWERUPS,
    time: DEFAULT_TIME_POWERUPS,
  };
}

export function defaultProfile(): Profile {
  return {
    xp: 0,
    level: 1,
    solved: 0,
    powerups: defaultPowerups(),
  };
}

async function readAndSeed(key: string, userId: string, seed: number): Promise<number> {
  await redis.hSetNX(key, userId, String(seed));
  const raw = await redis.hGet(key, userId);
  const parsed = raw === undefined ? seed : parseInt(raw, 10);
  return Number.isFinite(parsed) ? parsed : seed;
}

function powerupSeed(kind: keyof PowerupCounts): number {
  return kind === 'hint' ? DEFAULT_HINT_POWERUPS : DEFAULT_TIME_POWERUPS;
}

function powerupKey(kind: keyof PowerupCounts): string {
  return kind === 'hint' ? KEYS.hintPowerups : KEYS.timePowerups;
}

export async function getPowerups(userId: string): Promise<PowerupCounts> {
  const [hint, time] = await Promise.all([
    readAndSeed(KEYS.hintPowerups, userId, DEFAULT_HINT_POWERUPS),
    readAndSeed(KEYS.timePowerups, userId, DEFAULT_TIME_POWERUPS),
  ]);
  return { hint, time };
}

export async function getProfile(userId: string): Promise<Profile> {
  const [raw, powerups] = await Promise.all([
    redis.hGet(KEYS.players, userId),
    getPowerups(userId),
  ]);
  if (!raw) {
    return { ...defaultProfile(), powerups };
  }
  try {
    const parsed = JSON.parse(raw) as Partial<Profile>;
    return {
      ...defaultProfile(),
      xp: parsed.xp ?? 0,
      level: parsed.level ?? 1,
      solved: parsed.solved ?? 0,
      powerups,
    };
  } catch {
    return { ...defaultProfile(), powerups };
  }
}

export async function saveProfile(userId: string, profile: Profile): Promise<void> {
  await redis.hSet(KEYS.players, {
    [userId]: JSON.stringify({
      xp: profile.xp,
      level: profile.level,
      solved: profile.solved,
    }),
  });
}

/** Atomically spends one powerup. Returns remaining count, or null if none left. */
export async function spendPowerup(
  userId: string,
  kind: keyof PowerupCounts
): Promise<number | null> {
  const key = powerupKey(kind);
  // Ensure the user has a seeded balance before decrementing.
  await redis.hSetNX(key, userId, String(powerupSeed(kind)));
  const remaining = await redis.hIncrBy(key, userId, -1);
  if (remaining < 0) {
    await redis.hIncrBy(key, userId, 1);
    return null;
  }
  return remaining;
}

export async function addPowerups(
  userId: string,
  kind: keyof PowerupCounts,
  amount: number
): Promise<void> {
  if (amount <= 0) return;
  const key = powerupKey(kind);
  await redis.hSetNX(key, userId, String(powerupSeed(kind)));
  await redis.hIncrBy(key, userId, amount);
}

export async function rememberUsername(
  userId: string,
  username: string | undefined
): Promise<void> {
  if (!username) return;
  await redis.hSet(KEYS.usernames, { [userId]: username });
}

export async function getCachedAvatar(userId: string): Promise<string | null> {
  const raw = await redis.hGet(KEYS.avatars, userId);
  return raw && raw.length > 0 ? raw : null;
}

export async function cacheAvatar(userId: string, url: string): Promise<void> {
  if (!url) return;
  await redis.hSet(KEYS.avatars, { [userId]: url });
}
