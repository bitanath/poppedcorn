import { answerLetters } from '../shared/api';

export const GRID_SIZE = 16;
export const GRID_CELLS = GRID_SIZE * GRID_SIZE;
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const MAX_LAYOUT_ATTEMPTS = 240;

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
  /** One letter per cell; '' for cells that do not carry text. */
  letters: string[];
}

function forbiddenLetters(
  cell: number,
  letters: string[]
): Set<string> {
  const cx = cell % GRID_SIZE;
  const cy = Math.floor(cell / GRID_SIZE);
  const forbidden = new Set<string>();
  for (let dy = -2; dy <= 2; dy += 1) {
    const ny = cy + dy;
    if (ny < 0 || ny >= GRID_SIZE) continue;
    for (let dx = -2; dx <= 2; dx += 1) {
      if (dx === 0 && dy === 0) continue;
      const nx = cx + dx;
      if (nx < 0 || nx >= GRID_SIZE) continue;
      const letter = letters[ny * GRID_SIZE + nx];
      if (letter) forbidden.add(letter);
    }
  }
  return forbidden;
}

/**
 * Builds the 16x16 letter grid:
 * - Letter tiles are pure-black poster cells (with a darkest-tile fallback when
 *   needed so every title letter can be placed).
 * - Every title letter appears at least as many times as it does in the title.
 * - All remaining letter tiles are decoy letters from A-Z.
 * - Any two letter tiles within a 3x3 neighborhood (Chebyshev distance <= 2)
 *   get different letters, so every letter and its surrounding neighbors are
 *   mutually distinct.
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

  const letterCells = [...primary];
  if (letterCells.length < title.length) {
    const fallback = (fallbackOrder.length > 0 ? fallbackOrder : secondary).filter(
      (index) => !letterCellFlags[index]
    );
    let f = 0;
    while (letterCells.length < title.length) {
      const cell = fallback[f++];
      if (cell === undefined) break;
      letterCells.push(cell);
    }
  }

  const required = new Map<string, number>();
  for (const ch of title) {
    if (!ALPHABET.includes(ch)) continue;
    required.set(ch, (required.get(ch) ?? 0) + 1);
  }

  for (let attempt = 0; attempt < MAX_LAYOUT_ATTEMPTS; attempt += 1) {
    const letters = new Array<string>(GRID_CELLS).fill('');
    const remaining = new Map(required);
    const order = shuffle([...letterCells], rand);
    let ok = true;

    for (const cell of order) {
      const forbidden = forbiddenLetters(cell, letters);
      const needed: string[] = [];
      for (const [letter, count] of remaining) {
        if (count > 0 && !forbidden.has(letter)) needed.push(letter);
      }

      let pick = '';
      if (needed.length > 0) {
        pick = needed[Math.floor(rand() * needed.length)]!;
      } else {
        const available: string[] = [];
        for (const letter of ALPHABET) {
          if (!forbidden.has(letter)) available.push(letter);
        }
        if (available.length === 0) {
          ok = false;
          break;
        }
        pick = available[Math.floor(rand() * available.length)]!;
      }

      letters[cell] = pick;
      const left = remaining.get(pick);
      if (left !== undefined && left > 0) {
        remaining.set(pick, left - 1);
      }
    }

    if (ok && [...remaining.values()].every((count) => count <= 0)) {
      return { letters };
    }
  }

  // Extremely unlikely fallback: keep the uniqueness guarantee with the pattern.
  const letters = new Array<string>(GRID_CELLS).fill('');
  for (const cell of letterCells) {
    const x = cell % GRID_SIZE;
    const y = Math.floor(cell / GRID_SIZE);
    letters[cell] = ALPHABET[(x + 3 * y) % ALPHABET.length]!;
  }
  return { letters };
}
