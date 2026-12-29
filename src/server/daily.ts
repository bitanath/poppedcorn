import { context, reddit, redis } from '@devvit/web/server';
import { dailyMovie, todayKey } from './game';
import { pickHintForDay } from './llm';
import { KEYS } from './store';

export interface DailyPostResult {
  posted: boolean;
  reason?: string;
  postId?: string;
  url?: string;
  movieHash?: string;
  movieName?: string;
  clue?: string;
}

/**
 * Daily cron: create a Devvit custom post (inline entrypoint "daily") that
 * renders ONLY the Gemini-rephrased cryptic hint + emoji + a Play link.
 * The post's own postData carries the exact daily movie hash, so tapping Play
 * expands the game on that exact movie (permanently for that day's post).
 */
export async function postDailyPost(now = Date.now(), force = false): Promise<DailyPostResult> {
  const dateKey = todayKey(now);
  if (!force) {
    const already = await redis.hGet(KEYS.meta, `dailyPost:${dateKey}`);
    if (already) {
      return { posted: false, reason: 'already-posted', postId: already };
    }
  }

  let subredditName = context.subredditName;
  if (!subredditName) {
    try {
      subredditName = (await reddit.getCurrentSubreddit()).name;
    } catch {
      // ignore fallback failure
    }
  }
  if (!subredditName) {
    throw new Error('subredditName missing from context');
  }

  const movie = dailyMovie(dateKey);
  const clue = await pickHintForDay(movie, now);
  const emoji = movie.emoji ?? [];

  const post = await reddit.submitCustomPost({
    subredditName,
    title: '🍿 Popped Corn Daily',
    entry: 'daily',
    postData: {
      dailyPost: true,
      dailyMovieHash: movie.hash,
      dailyDate: dateKey,
      dailyClue: clue,
      dailyEmoji: emoji.join(' '),
    },
  });

  await redis.hSet(KEYS.meta, { [`dailyPost:${dateKey}`]: post.id });
  await redis.hSet(KEYS.daily(dateKey), {
    dateKey,
    movieHash: movie.hash,
    clue,
    emoji: JSON.stringify(emoji),
    postId: post.id,
  });

  return {
    posted: true,
    postId: post.id,
    url: `https://www.reddit.com/r/${subredditName}/comments/${post.id.replace(/^t3_/, '')}/`,
    movieHash: movie.hash,
    movieName: movie.name,
    clue,
  };
}
