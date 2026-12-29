import { answerLetters } from '../shared/api';

export const GRID_SIZE = 16;
export const GRID_CELLS = GRID_SIZE * GRID_SIZE;

function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: T[], rand: () => number): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = items[i]!;
    items[i] = items[j]!;
    items[j] = tmp;
  }
  return items;
}

export interface GridLayout {
  /** One letter per cell; '' for cells that do not carry text. Every letter is from the movie title. */
  letters: string[];
}

/**
 * Builds the 16x16 letter grid:
 * - Letters are placed on pure-black poster tiles first, cycling through the
 *   movie title's letters (repeating letters).
 * - If there are fewer pure-black tiles than title letters, the remaining
 *   title letters fall back to the darkest non-black tiles (fallbackOrder).
 */
export function createGridLayout(
  answer: string,
  seed: string,
  letterCellFlags: boolean[],
  fallbackOrder: number[] = []
): GridLayout {
  const rand = mulberry32(hashSeed(seed));
  const title = answerLetters(answer).toUpperCase() || '?';
  const primary: number[] = [];
  const secondary: number[] = [];

  for (let i = 0; i < GRID_CELLS; i++) {
    if (letterCellFlags[i]) primary.push(i);
    else secondary.push(i);
  }

  shuffle(primary, rand);
  if (fallbackOrder.length === 0) {
    shuffle(secondary, rand);
  }

  const letters = new Array<string>(GRID_CELLS).fill('');
  for (let i = 0; i < primary.length; i++) {
    letters[primary[i]!] = title[i % title.length]!;
  }

  if (primary.length < title.length) {
    const fallback = (fallbackOrder.length > 0 ? fallbackOrder : secondary).filter(
      (index) => !letterCellFlags[index]
    );
    let f = 0;
    for (let i = primary.length; i < title.length; i++) {
      const cell = fallback[f++];
      if (cell === undefined) break;
      letters[cell] = title[i]!;
    }
  }

  return { letters };
}
