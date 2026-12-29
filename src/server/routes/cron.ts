import { Hono } from 'hono';
import { redis } from '@devvit/web/server';
import { MOVIES } from '../content';
import { postDailyPost } from '../daily';
import { getHintBudgetRemaining, getHintPool } from '../llm';
import { KEYS } from '../store';

export const cron = new Hono();

cron.post('/daily', async (c) => {
  try {
    const result = await postDailyPost();
    console.log('Daily cron result:', JSON.stringify(result));
    return c.json({ status: 'ok', ...result }, 200);
  } catch (error) {
    console.error('Daily cron error:', error);
    return c.json(
      { status: 'error', message: error instanceof Error ? error.message : 'Unknown error' },
      500
    );
  }
});

cron.post('/hint-refresh', async (c) => {
  try {
    if ((await getHintBudgetRemaining()) <= 0) {
      return c.json({ status: 'ok', skipped: 'budget-exhausted' }, 200);
    }

    const raw = await redis.hGet(KEYS.meta, 'hintRefreshCursor');
    const parsed = raw ? parseInt(raw, 10) : 0;
    const cursor = Number.isFinite(parsed)
      ? ((parsed % MOVIES.length) + MOVIES.length) % MOVIES.length
      : 0;
    const movie = MOVIES[cursor]!;
    const pool = await getHintPool(movie);
    const hints = Math.max(0, pool.length - 1);
    const next = (cursor + 1) % MOVIES.length;

    await redis.hSet(KEYS.meta, { hintRefreshCursor: String(next) });

    const result = {
      status: 'ok',
      movie: movie.name,
      hints,
      cursor: next,
    };
    console.log('Hint refresh:', JSON.stringify(result));
    return c.json(result, 200);
  } catch (error) {
    console.error('Hint refresh error:', error);
    return c.json(
      { status: 'error', message: error instanceof Error ? error.message : 'Unknown error' },
      500
    );
  }
});
