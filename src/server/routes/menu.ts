import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { context } from '@devvit/web/server';
import { createPost } from '../core/post';
import { postDailyPost } from '../daily';

export const menu = new Hono();

menu.post('/post-create', async (c) => {
  try {
    const post = await createPost();

    return c.json<UiResponse>(
      {
        navigateTo: `https://reddit.com/r/${context.subredditName}/comments/${post.id}`,
      },
      200
    );
  } catch (error) {
    console.error(`Error creating post: ${error}`);
    return c.json<UiResponse>(
      {
        showToast: 'Failed to create Popped Corn post',
      },
      400
    );
  }
});

menu.post('/daily-test', async (c) => {
  try {
    const result = await postDailyPost();
    if (!result.posted) {
      return c.json<UiResponse>(
        { showToast: `Daily post already exists today (${result.postId ?? 'unknown'})` },
        200
      );
    }
    return c.json<UiResponse>(
      {
        showToast: `Daily puzzle posted: ${result.movieName ?? ''}`,
        ...(result.url ? { navigateTo: result.url } : {}),
      },
      200
    );
  } catch (error) {
    console.error('Daily test post error:', error);
    return c.json<UiResponse>({ showToast: 'Failed to post daily puzzle' }, 500);
  }
});
