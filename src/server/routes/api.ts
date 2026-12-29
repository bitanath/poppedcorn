import { Hono } from 'hono';
import { context, reddit } from '@devvit/web/server';
import {
  GameError,
  createRound,
  getLeaderboard,
  giveUpRound,
  initInfo,
  resumeRound,
  submitLetter,
  useHintPowerup,
  useTimePowerup,
} from '../game';
import { cacheAvatar, getCachedAvatar, rememberUsername } from '../store';

export const api = new Hono();

function errorResponse(
  c: { json: (body: unknown, status?: number) => Response },
  error: unknown
): Response {
  if (error instanceof GameError) {
    return c.json({ status: 'error', message: error.message }, error.status);
  }
  console.error('API error:', error);
  const message = error instanceof Error ? error.message : 'Unknown error';
  return c.json({ status: 'error', message }, 500);
}

async function currentUsername(userId: string | undefined): Promise<string | null> {
  if (!userId) return null;
  try {
    const username = await reddit.getCurrentUsername();
    if (username) {
      await rememberUsername(userId, username);
      const cached = await getCachedAvatar(userId);
      if (!cached) {
        try {
          const avatar = await reddit.getSnoovatarUrl(username);
          if (avatar) await cacheAvatar(userId, avatar);
        } catch (error) {
          console.warn('Could not fetch snoovatar:', error);
        }
      }
      return username;
    }
  } catch (error) {
    console.warn('Could not fetch username:', error);
  }
  return null;
}

api.get('/init', async (c) => {
  try {
    const userId = context.userId;
    const [username, info] = await Promise.all([currentUsername(userId), initInfo(userId)]);
    return c.json({
      username,
      loggedIn: Boolean(userId),
      profile: info.profile,
      subredditName: context.subredditName,
    });
  } catch (error) {
    return errorResponse(c, error);
  }
});

api.post('/round', async (c) => {
  try {
    const body = (await c.req.json().catch(() => ({}))) as {
      movieHash?: unknown;
      dailyDate?: unknown;
    };
    const movieHash = typeof body.movieHash === 'string' && body.movieHash ? body.movieHash : undefined;
    const dailyDate =
      typeof body.dailyDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.dailyDate)
        ? body.dailyDate
        : undefined;
    const round = await createRound({ userId: context.userId, movieHash, dailyDate });
    return c.json(round);
  } catch (error) {
    return errorResponse(c, error);
  }
});

api.post('/round/letter', async (c) => {
  try {
    const body = (await c.req.json()) as { roundId?: string; letter?: string };
    if (!body.roundId || typeof body.letter !== 'string') {
      return c.json({ status: 'error', message: 'roundId and letter are required' }, 400);
    }
    const result = await submitLetter({
      roundId: body.roundId,
      userId: context.userId,
      letter: body.letter,
    });
    return c.json(result);
  } catch (error) {
    return errorResponse(c, error);
  }
});

api.post('/round/giveup', async (c) => {
  try {
    const body = (await c.req.json()) as { roundId?: string };
    if (!body.roundId) {
      return c.json({ status: 'error', message: 'roundId is required' }, 400);
    }
    const result = await giveUpRound({ roundId: body.roundId, userId: context.userId });
    return c.json(result);
  } catch (error) {
    return errorResponse(c, error);
  }
});

api.post('/round/hint', async (c) => {
  try {
    const body = (await c.req.json()) as { roundId?: string };
    if (!body.roundId) {
      return c.json({ status: 'error', message: 'roundId is required' }, 400);
    }
    const result = await useHintPowerup({ roundId: body.roundId, userId: context.userId });
    return c.json(result);
  } catch (error) {
    return errorResponse(c, error);
  }
});

api.post('/round/time', async (c) => {
  try {
    const body = (await c.req.json()) as { roundId?: string };
    if (!body.roundId) {
      return c.json({ status: 'error', message: 'roundId is required' }, 400);
    }
    const result = await useTimePowerup({ roundId: body.roundId, userId: context.userId });
    return c.json(result);
  } catch (error) {
    return errorResponse(c, error);
  }
});

api.post('/round/resume', async (c) => {
  try {
    const body = (await c.req.json()) as { roundId?: string };
    if (!body.roundId) {
      return c.json({ status: 'error', message: 'roundId is required' }, 400);
    }
    const result = await resumeRound({ roundId: body.roundId, userId: context.userId });
    return c.json(result);
  } catch (error) {
    return errorResponse(c, error);
  }
});

api.get('/leaderboard', async (c) => {
  try {
    const board = await getLeaderboard(context.userId);
    return c.json(board);
  } catch (error) {
    return errorResponse(c, error);
  }
});
