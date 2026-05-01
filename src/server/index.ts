import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import { createServer, getServerPort } from '@devvit/web/server';
import { context, redis, reddit } from '@devvit/web/server';
import type { Leader } from '../shared/types.js';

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

app.get('/api/leaderboard', async (c) => {
  try {
    const leaders = await redis.zRange('leaderboard', 0, 9, { by: 'rank', reverse: true });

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
    const post = await reddit.submitCustomPost({
      title: 'Popped Corn - Guess the Movie!',
      subredditName: context.subredditName || 'poppedcorn',
      appName: 'popcorn-game',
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
