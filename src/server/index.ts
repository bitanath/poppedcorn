import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import { createServer, getServerPort } from '@devvit/web/server';
import { context, redis, reddit } from '@devvit/web/server';
import type { Leader } from '../shared/types.js';

// Import server logic
import { getMovie } from './function.js';
import { predict_next_letter } from './model.js';
import untyped_movies from "./movies_all.json" with { type: "json" };

const app = new Hono();
const internal = new Hono();

// API Routes
app.get('/api/user', async (c) => {
  try {
    const user = await reddit.getCurrentUser();
    return c.json({
      username: user?.username || 'Guest',
      userId: user?.id || null,
    });
  } catch (error) {
    return c.json({ error: String(error) }, 500);
  }
});

app.get('/api/movie', async (c) => {
  try {
    const user = await reddit.getCurrentUser();
    const userId = user?.id;
    
    let moviesSeen: string[] = [];
    let selected: any;
    let similar: string[] = [];
    let rank: number | undefined = undefined;
    let score: number | undefined = undefined;
    let emoji: string[] = [];

    if (!user || !user.id) {
      const returnedMovie = await getMovie(moviesSeen);
      selected = returnedMovie.selected;
      similar = returnedMovie.similar;
    } else {
      moviesSeen = await redis.hKeys(user.id);
      const returnedMovie = await getMovie(moviesSeen);
      selected = returnedMovie.selected;
      similar = returnedMovie.similar;
      await redis.hSet(user.id, { [selected.hash]: '0' });
      await redis.hSet(selected.hash, { [user.id]: '0' });
    }

    const movieMap = await redis.hGetAll(selected.hash);
    let total = 1, solved = 1;
    Object.entries(movieMap).forEach(([_, value]) => { total++; solved += parseInt(value as string); });
    
    const difficulty = Math.round((solved / total) * 100 / 10) * 10;
    score = score ? score : 0;
    rank = rank ? rank : 0;
    emoji = selected.emoji;

    return c.json({
      username: user?.username || 'Guest',
      selected,
      similar,
      emoji,
      difficulty,
      score,
      rank,
    });
  } catch (error) {
    console.error('API Movie Error:', error);
    return c.json({ error: String(error) }, 500);
  }
});

app.post('/api/next-letter', async (c) => {
  try {
    const body = await c.req.json<{ currentLetters: string }>();
    const [letter, word] = predict_next_letter(body.currentLetters || '');
    return c.json({ letter, word });
  } catch (error) {
    console.error('API Next Letter Error:', error);
    return c.json({ error: String(error) }, 500);
  }
});

app.post('/api/celebrate', async (c) => {
  try {
    const user = await reddit.getCurrentUser();
    if (!user || !user.id) {
      return c.json({ error: 'User not found' }, 400);
    }

    const body = await c.req.json<{ movieHash: string; difficulty: number }>();
    const { movieHash, difficulty } = body;

    await redis.hSet(user.id, { [movieHash]: '1' });
    await redis.hSet(movieHash, { [user.id]: '1' });

    const increment = difficulty < 31 ? 3 : difficulty < 60 ? 2 : 1;
    let score = await redis.zScore('leaderboard', user.id);
    if (!score) {
      await redis.zAdd('leaderboard', { member: user.id, score: increment });
      score = increment;
    } else {
      await redis.zIncrBy('leaderboard', user.id, increment);
      score += increment;
    }

    const rank = await redis.zRank('leaderboard', user.id);
    return c.json({ score, rank });
  } catch (error) {
    console.error('API Celebrate Error:', error);
    return c.json({ error: String(error) }, 500);
  }
});

app.get('/api/leaderboard', async (c) => {
  try {
    const user = await reddit.getCurrentUser();
    const leaders = await redis.zRange('leaderboard', 0, 9, { by: 'rank', reverse: true });
    const total = await redis.zCard('leaderboard');

    let leaderboard: Leader[] = [];
    let rank = 1;

    for (const entry of leaders.sort((a, b) => b.score - a.score)) {
      try {
        const memberUser = await reddit.getUserById(entry.member as any);
        if (!memberUser) continue;
        const avatar = await memberUser.getSnoovatarUrl() || "https://www.redditstatic.com/avatars/avatar_default_02_FF4500.png";
        leaderboard.push({
          name: memberUser.username,
          id: memberUser.id,
          url: memberUser.url,
          score: entry.score,
          rank: rank,
          avatar: avatar,
        });
        rank++;
      } catch (e) {
        console.log(e);
      }
    }

    return c.json({ leaderboard });
  } catch (error) {
    console.error('API Leaderboard Error:', error);
    return c.json({ error: String(error) }, 500);
  }
});

// Internal Menu Routes
internal.post('/menu/add-to-subreddit', async (c) => {
  try {
    const post = await reddit.submitPost({
      title: 'Guess the movie from the cryptic description!!',
      subredditName: context.subredditName || 'poppedcorn',
      kind: 'self' as any,
    });
    return c.json({
        showToast: {
          text: 'Created post!',
          appearance: 'success',
        },
      });
  } catch (error) {
    console.error('Menu Add Post Error:', error);
    return c.json({ error: String(error) }, 500);
  }
});

app.route('/internal', internal);

serve({
  fetch: app.fetch,
  createServer,
  port: getServerPort(),
});
