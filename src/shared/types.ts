export type Leader = {
  name: string;
  id: string;
  url: string;
  score: number;
  rank: number;
  avatar: string;
};

export type NavigationPages = 'cover' | 'leaderboard';

export type ApiLeaderboardResponse = {
  leaderboard: Leader[];
};
