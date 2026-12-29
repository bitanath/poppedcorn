import { answerLetters } from '../shared/api';

export const GRID_SIZE = 16;
export const GRID_CELLS = GRID_SIZE * GRID_SIZE;
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const MAX_LAYOUT_ATTEMPTS = 240;
const NEIGHBOR_RADIUS = 2;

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

function conflictsWithLetter(cell: number, letter: string, letters: string[]): boolean {
  const cx = cell % GRID_SIZE;
  const cy = Math.floor(cell / GRID_SIZE);
  for (let dy = -NEIGHBOR_RADIUS; dy <= NEIGHBOR_RADIUS; dy += 1) {
    const ny = cy + dy;
    if (ny < 0 || ny >= GRID_SIZE) continue;
    for (let dx = -NEIGHBOR_RADIUS; dx <= NEIGHBOR_RADIUS; dx += 1) {
      if (dx === 0 && dy === 0) continue;
      const nx = cx + dx;
      if (nx < 0 || nx >= GRID_SIZE) continue;
      if (letters[ny * GRID_SIZE + nx] === letter) return true;
    }
  }
  return false;
}

/** Letters present within Chebyshev distance <= 2 of a cell (blanks ignored). */
function forbiddenLetters(cell: number, letters: string[]): Set<string> {
  const cx = cell % GRID_SIZE;
  const cy = Math.floor(cell / GRID_SIZE);
  const forbidden = new Set<string>();
  for (let dy = -NEIGHBOR_RADIUS; dy <= NEIGHBOR_RADIUS; dy += 1) {
    const ny = cy + dy;
    if (ny < 0 || ny >= GRID_SIZE) continue;
    for (let dx = -NEIGHBOR_RADIUS; dx <= NEIGHBOR_RADIUS; dx += 1) {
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
 * - Title letters always take precedence: each title letter is placed on an
 *   unused pure-black poster cell when possible. Only when a title letter
 *   cannot be placed on any pure-black cell is the fewest needed non-black
 *   fallback cells used (ordered darkest-first by fallbackOrder).
 * - When there are enough pure-black cells to contain the title letters,
 *   every remaining pure-black cell gets a decoy letter.
 * - When there are too few pure-black cells, after placing the title letters
 *   at most as many decoy letters as the title has letters are supplied (on
 *   remaining cells); every other cell stays blank.
 * - Any two letter cells within a 3x3 neighborhood (Chebyshev distance <= 2)
 *   get different letters. Blank cells count as a different letter, so they
 *   never conflict with neighboring letters.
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
  for (let i = 0; i < GRID_CELLS; i += 1) {
    if (letterCellFlags[i]) primary.push(i);
    else secondary.push(i);
  }

  const randomizedSecondary = shuffle([...secondary], rand);
  const fallbackCandidates = (fallbackOrder.length > 0
    ? fallbackOrder
    : randomizedSecondary
  ).filter((index) => index >= 0 && index < GRID_CELLS && !letterCellFlags[index]);
  const seenFallback = new Set(fallbackCandidates);
  for (const cell of randomizedSecondary) {
    if (!seenFallback.has(cell)) {
      seenFallback.add(cell);
      fallbackCandidates.push(cell);
    }
  }

  const required = new Map<string, number>();
  for (const ch of title) {
    if (!ALPHABET.includes(ch)) continue;
    required.set(ch, (required.get(ch) ?? 0) + 1);
  }
  const titleCount = [...required.values()].reduce((sum, count) => sum + count, 0);
  const titleSequence: string[] = [];
  const orderedRequired = [...required.entries()].sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0])
  );
  for (const [letter, count] of orderedRequired) {
    for (let i = 0; i < count; i += 1) titleSequence.push(letter);
  }

  const shortage = primary.length < titleCount;
  const minimumFallback = Math.max(0, titleCount - primary.length);
  let bestLetters: string[] | null = null;
  let bestFallbackCount = Infinity;

  for (let attempt = 0; attempt < MAX_LAYOUT_ATTEMPTS; attempt += 1) {
    const letters = new Array<string>(GRID_CELLS).fill('');
    const used = new Set<number>();
    let fallbackCount = 0;
    let ok = true;

    // 1) Place every required title letter first.
    for (const letter of titleSequence) {
      const primaryChoices: number[] = [];
      for (const cell of primary) {
        if (!used.has(cell) && !conflictsWithLetter(cell, letter, letters)) {
          primaryChoices.push(cell);
        }
      }

      let chosen = -1;
      if (primaryChoices.length > 0) {
        chosen = primaryChoices[Math.floor(rand() * primaryChoices.length)]!;
      } else {
        for (const cell of fallbackCandidates) {
          if (!used.has(cell) && !conflictsWithLetter(cell, letter, letters)) {
            chosen = cell;
            break;
          }
        }
        if (chosen < 0) {
          ok = false;
          break;
        }
        fallbackCount += 1;
      }

      letters[chosen] = letter;
      used.add(chosen);
    }
    if (!ok) continue;

    // 2) Decoys:
    //    - Enough black cells: fill ALL remaining pure-black cells.
    //    - Too few black cells: supply at most as many decoys as title letters
    //      (remaining black cells first, then darkest non-black cells), leave
    //      all other cells blank.
    const remainingPrimary = shuffle(
      primary.filter((cell) => !used.has(cell)),
      rand
    );
    const decoyCells = shortage
      ? [...remainingPrimary, ...fallbackCandidates.filter((cell) => !used.has(cell))]
      : remainingPrimary;
    const decoyTarget = shortage
      ? Math.min(titleCount, decoyCells.length)
      : decoyCells.length;
    for (let i = 0; i < decoyTarget; i += 1) {
      const cell = decoyCells[i]!;
      const forbidden = forbiddenLetters(cell, letters);
      const available: string[] = [];
      for (const letter of ALPHABET) {
        if (!forbidden.has(letter)) available.push(letter);
      }
      if (available.length === 0) {
        ok = false;
        break;
      }
      const pick = available[Math.floor(rand() * available.length)]!;
      letters[cell] = pick;
      used.add(cell);
    }
    if (!ok) continue;

    if (fallbackCount < bestFallbackCount) {
      bestFallbackCount = fallbackCount;
      bestLetters = letters;
      if (bestFallbackCount <= minimumFallback) break;
    }
  }

  if (bestLetters) return { letters: bestLetters };

  // Deterministic guarantee: place every title letter, then decoys. This path
  // should never trigger, but never drops required title letters either way.
  const letters = new Array<string>(GRID_CELLS).fill('');
  const used = new Set<number>();
  const allCells = [...primary, ...fallbackCandidates];
  for (const letter of titleSequence) {
    const cell = allCells.find(
      (candidate) => !used.has(candidate) && !conflictsWithLetter(candidate, letter, letters)
    );
    if (cell === undefined) continue;
    letters[cell] = letter;
    used.add(cell);
  }
  const remainingPrimary = primary.filter((cell) => !used.has(cell));
  const decoyCells = shortage
    ? [
        ...remainingPrimary,
        ...fallbackCandidates.filter((cell) => !used.has(cell)),
      ].slice(0, titleCount)
    : remainingPrimary;
  for (const cell of decoyCells) {
    const forbidden = forbiddenLetters(cell, letters);
    const pick = ALPHABET.split('').find((letter) => !forbidden.has(letter));
    if (pick) letters[cell] = pick;
  }
  return { letters };
}
