import type {
  HintResponse,
  InitResponse,
  LeaderboardResponse,
  LetterResponse,
  ResumeResponse,
  RoundData,
  SubmitResponse,
  TimeResponse,
} from '../shared/api';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  const data = (await response.json().catch(() => null)) as unknown;
  if (!response.ok) {
    const message =
      data && typeof data === 'object' && 'message' in data && typeof data.message === 'string'
        ? data.message
        : `Request failed (${response.status})`;
    throw new Error(message);
  }
  return data as T;
}

export const gameApi = {
  init: () => request<InitResponse>('/api/init'),
  startRound: (movieHash?: string, dailyDate?: string) =>
    request<RoundData>('/api/round', {
      method: 'POST',
      body: JSON.stringify({
        ...(movieHash ? { movieHash } : {}),
        ...(dailyDate ? { dailyDate } : {}),
      }),
    }),
  letter: (roundId: string, letter: string) =>
    request<LetterResponse>('/api/round/letter', {
      method: 'POST',
      body: JSON.stringify({ roundId, letter }),
    }),
  giveup: (roundId: string) =>
    request<SubmitResponse>('/api/round/giveup', {
      method: 'POST',
      body: JSON.stringify({ roundId }),
    }),
  hint: (roundId: string) =>
    request<HintResponse>('/api/round/hint', {
      method: 'POST',
      body: JSON.stringify({ roundId }),
    }),
  time: (roundId: string) =>
    request<TimeResponse>('/api/round/time', {
      method: 'POST',
      body: JSON.stringify({ roundId }),
    }),
  resume: (roundId: string) =>
    request<ResumeResponse>('/api/round/resume', {
      method: 'POST',
      body: JSON.stringify({ roundId }),
    }),
  leaderboard: () => request<LeaderboardResponse>('/api/leaderboard'),
};
