import { reddit, redis } from '@devvit/web/server';
import { KEYS } from '../store';

export const createPost = async () => {
  const post = await reddit.submitCustomPost({
    title: '🍿 Popped Corn — Guess the movie before time runs out!',
    entry: 'default',
  });
  await redis.hSet(KEYS.meta, { gamePostId: post.id });
  return post;
};
