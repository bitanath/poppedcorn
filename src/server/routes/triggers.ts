import { Hono } from 'hono';
import { context, reddit, redis } from '@devvit/web/server';
import { createPost } from '../core/post';
import { getMovieByHash } from '../content';
import { postDailyPost } from '../daily';
import { todayKey } from '../game';
import { getHintPool, pickHintFromPool } from '../llm';
import { KEYS } from '../store';

export const triggers = new Hono();

triggers.post('/on-app-install', async (c) => {
  try {
    if (!context.subredditName) {
      return c.json({ status: 'error', message: 'subredditName missing' }, 400);
    }
    const post = await createPost();
    console.log(`Popped Corn: created post ${post.id} on install to r/${context.subredditName}`);
    return c.json({ status: 'ok' }, 200);
  } catch (error) {
    console.error('Popped Corn onAppInstall error:', error);
    return c.json({ status: 'error' }, 500);
  }
});

triggers.post('/on-app-upgrade', async (c) => {
  try {
    // Migrate existing game post id for installs created before meta storage.
    const existing = await redis.hGet(KEYS.meta, 'gamePostId');
    if (!existing) {
      await redis.hSet(KEYS.meta, { gamePostId: 't3_1yuq5fw' });
    }
    // One-time fresh daily custom post when this version is installed.
    const flag = await redis.hGet(KEYS.meta, 'testDailyPostedV2');
    if (flag !== '1') {
      const result = await postDailyPost(Date.now(), true);
      await redis.hSet(KEYS.meta, { testDailyPostedV2: '1' });
      console.log('Popped Corn onAppUpgrade test daily post v2:', JSON.stringify(result));
    }

    // One-time powerup reset for testing (Hint + Time only now).
    const resetFlag = await redis.hGet(KEYS.meta, 'resetPowerupsV4');
    if (resetFlag !== '1') {
      const usernames = await redis.hGetAll(KEYS.usernames);
      for (const [uid, name] of Object.entries(usernames)) {
        if (name.toLowerCase() === 'bitanath') {
          await redis.hSet(KEYS.hintPowerups, { [uid]: '3' });
          await redis.hSet(KEYS.timePowerups, { [uid]: '3' });
          console.log(`Popped Corn: reset powerups to 3 each for ${name} (${uid})`);
        }
      }
      await redis.del('app:powerups:hide');
      await redis.hSet(KEYS.meta, { resetPowerupsV4: '1' });
    }

    // One-time: switch today's already-posted daily clue from the original
    // wording to a cached rephrased hint when one is available.
    const dailyClueFlag = await redis.hGet(KEYS.meta, 'dailyClueFromCacheV1');
    if (dailyClueFlag !== '1') {
      try {
        const now = Date.now();
        const dateKey = todayKey(now);
        const record = await redis.hGetAll(KEYS.daily(dateKey));
        const movie = record.movieHash ? getMovieByHash(record.movieHash) : undefined;
        if (record.postId && record.postId.startsWith('t3_') && movie && record.clue) {
          const pool = await getHintPool(movie);
          const nextClue = pickHintFromPool(pool, now, movie);
          if (nextClue && nextClue !== record.clue) {
            await redis.hSet(KEYS.daily(dateKey), { clue: nextClue });
            await reddit.mergePostData(record.postId as `t3_${string}`, {
              dailyClue: nextClue,
            });
            console.log(
              `Popped Corn: updated today's daily clue to a rephrased hint for ${movie.name}`
            );
          }
        }
      } catch (error) {
        console.warn(
          'Popped Corn daily clue cache refresh skipped:',
          error instanceof Error ? error.message : error
        );
      }
      await redis.hSet(KEYS.meta, { dailyClueFromCacheV1: '1' });
    }
    return c.json({ status: 'ok' }, 200);
  } catch (error) {
    console.error('Popped Corn onAppUpgrade error:', error);
    return c.json({ status: 'error' }, 500);
  }
});
