import moviesJson from './data/movies.json';
import mascotPairsJson from './data/mascot-pairs.json';
import movieMascotsJson from './data/movie-mascots.json';
import mascotAssetsJson from './data/mascot-assets.json';
import { unpixellatedPath, posterPath } from '../shared/api';

export interface Movie {
  name: string;
  hash: string;
  clues: string[];
  similar: string[];
  funfact: string;
  emoji: string[];
}

export interface MascotUrls {
  kernel: string;
  popcorn: string;
}

export const MOVIES: Movie[] = moviesJson as Movie[];

const mascotPairs = mascotPairsJson as Record<string, string>;
const mascotAssets = mascotAssetsJson as Record<string, string>;
const movieMascotEntries = movieMascotsJson as Array<{
  movie: string;
  hash: string;
  kernel: string;
}>;

const byHash = new Map<string, Movie>();
const byName = new Map<string, Movie>();
const kernelByMovieHash = new Map<string, string>();

for (const movie of MOVIES) {
  byHash.set(movie.hash, movie);
  byName.set(movie.name.toLowerCase(), movie);
}
for (const entry of movieMascotEntries) {
  kernelByMovieHash.set(entry.hash, entry.kernel);
}

const FALLBACK_MASCOT = '/logo_no_face.png';

export function getMovieByHash(hash: string): Movie | undefined {
  return byHash.get(hash);
}

export function getMovieByName(name: string): Movie | undefined {
  return byName.get(name.toLowerCase());
}

export function moviePoster(movie: Movie): string {
  return posterPath(movie.name);
}

export function movieUnpixellated(movie: Movie): string {
  return unpixellatedPath(movie.name);
}

export function movieMascot(movie: Movie): MascotUrls {
  const kernel = kernelByMovieHash.get(movie.hash);
  if (!kernel) return { kernel: FALLBACK_MASCOT, popcorn: FALLBACK_MASCOT };
  const popcorn = mascotPairs[kernel];
  return {
    kernel: mascotAssets[kernel] ?? FALLBACK_MASCOT,
    popcorn: (popcorn && mascotAssets[popcorn]) || FALLBACK_MASCOT,
  };
}

export function allMovies(): Movie[] {
  return MOVIES;
}

export function randomMovie(): Movie {
  const index = Math.floor(Math.random() * MOVIES.length);
  return MOVIES[index]!;
}
