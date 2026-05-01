export type Movie = {
  name: string;
  hash: string;
  description: string;
  embedding: string;
  funfact: string;
  similar: string[];
  emoji: string[];
};

export type Leader = {
  name: string;
  id: string;
  url: string;
  score: number;
  rank: number;
  avatar: string;
};

export type NavigationPages = 'cover' | 'game' | 'leaderboard' | 'preferences' | 'emoji' | 'howto';

export type ApiMovieResponse = {
  username: string;
  selected: Movie;
  similar: string[];
  emoji: string[];
  difficulty: number;
  score: number;
  rank: number;
};

export type ApiLeaderboardResponse = {
  leaderboard: Leader[];
};

export type ApiNextLetterResponse = {
  letter: string;
  word: string;
};

export type ApiCelebrateRequest = {
  movieHash: string;
  difficulty: number;
};

export type ApiCelebrateResponse = {
  score: number;
  rank: number;
};
