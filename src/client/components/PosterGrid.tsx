import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import gsap from 'gsap';
import { GRID_CELLS, GRID_SIZE, createGridLayout } from '../grid';
import { PixelText } from '../ui';

export interface GridHighlight {
  cell: number;
  color: 'green' | 'red';
}

export interface GridClickOrigin {
  x: number;
  y: number;
}

// Shared 16x16 tile grid. Contracted tiles show 8x8 pixels (128x128 total);
// expanded tiles show 16x16 pixels (256x256 total) on the exact same tiles.
const TILE_PIXELS_LOW = 8;
const TILE_PIXELS_HIGH = 16;
const LOW_SAMPLE_SIZE = GRID_SIZE * TILE_PIXELS_LOW; // 128
const HIGH_SAMPLE_SIZE = GRID_SIZE * TILE_PIXELS_HIGH; // 256

// Grid gaps always use this dark grey (contracted and expanded).
const GRID_BG = '#2b2b2b';

// "Pure black" text tiles: every subsample channel must be within this tolerance (max 5).
const PURE_BLACK_TOLERANCE = 5;

// Ripple timing: same feel as the 32x32 version, tuned for 16 tiles across.
const CELL_STAGGER = 0.014;
const FOLD_DURATION = 0.28;
const UNFOLD_DURATION = 0.62;
const EXPANDED_HOLD_SECONDS = 0.8;

interface RenderCell {
  pureBlack: boolean;
  light: boolean;
  letter: string;
}

interface AnalyzedTile {
  pureBlack: boolean;
  light: boolean;
  luminance: number;
}

interface GridData {
  cells: RenderCell[];
  lowUrl: string;
  highUrl: string;
}

interface GridCellProps {
  index: number;
  letter: string;
  pureBlack: boolean;
  light: boolean;
  used: boolean;
  highlight: 'green' | 'red' | null;
  onPress: (index: number) => void;
}

const GridCell = memo(function GridCell({
  index,
  letter,
  pureBlack,
  light,
  used,
  highlight,
  onPress,
}: GridCellProps) {
  const blank = letter === '';
  const col = index % GRID_SIZE;
  const row = Math.floor(index / GRID_SIZE);
  const denom = GRID_SIZE - 1;
  const backgroundPosition = `${(col / denom) * 100}% ${(row / denom) * 100}%`;

  let background = '#000000';
  let color = pureBlack ? '#ffffff' : light ? '#000000' : '#ffffff';
  let textShadow = pureBlack
    ? '0 1px 0 rgba(0,0,0,0.7)'
    : light
      ? '0 1px 0 rgba(255,255,255,0.45)'
      : '0 1px 0 rgba(0,0,0,0.7)';

  if (used) {
    background = '#14532d';
    color = '#86efac';
    textShadow = 'none';
  }
  if (highlight) {
    background = highlight === 'green' ? '#16a34a' : '#dc2626';
    color = '#ffffff';
    textShadow = 'none';
  }

  return (
    <button
      type="button"
      className={
        'pc-grid-cell' +
        (pureBlack ? ' pc-grid-cell-pure' : '') +
        (blank ? ' pc-grid-cell-blank' : '') +
        (used ? ' pc-grid-cell-used' : '') +
        (highlight ? ' pc-grid-cell-highlight' : '')
      }
      aria-label={blank ? 'empty' : letter}
      disabled={blank || used}
      onClick={() => onPress(index)}
      style={{ backgroundColor: background, color, textShadow }}
    >
      <span
        className="pc-tile-layer pc-tile-layer-low"
        style={{ backgroundPosition }}
        aria-hidden="true"
      />
      <span
        className="pc-tile-layer pc-tile-layer-high"
        style={{ backgroundPosition }}
        aria-hidden="true"
      />
      <span className="pc-tile-letter">{letter}</span>
    </button>
  );
});

interface PosterGridProps {
  poster: string;
  answer: string;
  seed: string;
  highlight: GridHighlight | null;
  usedCells: Set<number>;
  blocked: boolean;
  onCellClick: (index: number, origin: GridClickOrigin | null) => void;
  onLettersReady: (letters: string[]) => void;
  onRevealStart: () => void;
  onRevealEnd: () => void;
}

function sampleLowTiles(pixels: Uint8ClampedArray): AnalyzedTile[] {
  const tiles: AnalyzedTile[] = [];

  for (let ty = 0; ty < GRID_SIZE; ty++) {
    for (let tx = 0; tx < GRID_SIZE; tx++) {
      let lumSum = 0;
      let maxR = 0;
      let maxG = 0;
      let maxB = 0;

      for (let sy = 0; sy < TILE_PIXELS_LOW; sy++) {
        for (let sx = 0; sx < TILE_PIXELS_LOW; sx++) {
          const px = tx * TILE_PIXELS_LOW + sx;
          const py = ty * TILE_PIXELS_LOW + sy;
          const i = (py * LOW_SAMPLE_SIZE + px) * 4;
          const alpha = pixels[i + 3]!;
          let r = 0;
          let g = 0;
          let b = 0;
          if (alpha > 128) {
            r = pixels[i]!;
            g = pixels[i + 1]!;
            b = pixels[i + 2]!;
          }
          maxR = Math.max(maxR, r);
          maxG = Math.max(maxG, g);
          maxB = Math.max(maxB, b);
          lumSum += 0.299 * r + 0.587 * g + 0.114 * b;
        }
      }

      const avgLum = lumSum / (TILE_PIXELS_LOW * TILE_PIXELS_LOW);
      tiles.push({
        pureBlack:
          maxR <= PURE_BLACK_TOLERANCE &&
          maxG <= PURE_BLACK_TOLERANCE &&
          maxB <= PURE_BLACK_TOLERANCE,
        light: avgLum >= 135,
        luminance: avgLum,
      });
    }
  }
  return tiles;
}

function fallbackTiles(): AnalyzedTile[] {
  return Array.from({ length: GRID_CELLS }, () => ({
    pureBlack: true,
    light: false,
    luminance: 0,
  }));
}

/** Appends one state transition: fold tiles, swap low/high content, unfold. */
function appendStateTransition(
  tl: gsap.core.Timeline,
  gridEl: HTMLDivElement,
  cells: HTMLElement[],
  foldFrom: number | 'center',
  toExpanded: boolean
) {
  tl.set(cells, {
    rotationX: 0,
    scale: 1,
    y: 0,
    transformPerspective: 650,
    transformOrigin: '50% 50%',
  });
  tl.to(cells, {
    rotationX: 78,
    scale: 0.56,
    y: 4,
    duration: FOLD_DURATION,
    ease: 'power2.in',
    stagger: {
      each: CELL_STAGGER,
      grid: [GRID_SIZE, GRID_SIZE],
      from: foldFrom,
      ease: 'none',
    },
  });
  tl.call(() => {
    gridEl.classList.toggle('pc-grid--expanded', toExpanded);
    gsap.set(cells, { rotationX: -88, scale: 0.58, y: 6 });
  });
  tl.to(cells, {
    rotationX: 0,
    scale: 1,
    y: 0,
    duration: UNFOLD_DURATION,
    ease: 'elastic.out(1.25, 0.45)',
    stagger: {
      each: CELL_STAGGER,
      grid: [GRID_SIZE, GRID_SIZE],
      from: 'center',
      ease: 'none',
    },
  });
}

/** One expand → 0.8s hold → contract cycle using the shared ripple. */
function appendExpandContractCycle(
  tl: gsap.core.Timeline,
  gridEl: HTMLDivElement,
  cells: HTMLElement[],
  foldFrom: number | 'center'
) {
  appendStateTransition(tl, gridEl, cells, foldFrom, true);
  tl.to({}, { duration: EXPANDED_HOLD_SECONDS });
  appendStateTransition(tl, gridEl, cells, 'center', false);
}

export const PosterGrid = memo(function PosterGrid({
  poster,
  answer,
  seed,
  highlight,
  usedCells,
  blocked,
  onCellClick,
  onLettersReady,
  onRevealStart,
  onRevealEnd,
}: PosterGridProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const cellElsRef = useRef<HTMLElement[]>([]);
  const revealTlRef = useRef<gsap.core.Timeline | null>(null);
  const introTlRef = useRef<gsap.core.Timeline | null>(null);
  const introDoneRef = useRef(false);
  const animatingRef = useRef(false);
  const blockedRef = useRef(blocked);
  blockedRef.current = blocked;

  const [grid, setGrid] = useState<GridData | null>(null);

  const onLettersReadyRef = useRef(onLettersReady);
  onLettersReadyRef.current = onLettersReady;
  const onCellClickRef = useRef(onCellClick);
  onCellClickRef.current = onCellClick;
  const onRevealStartRef = useRef(onRevealStart);
  onRevealStartRef.current = onRevealStart;
  const onRevealEndRef = useRef(onRevealEnd);
  onRevealEndRef.current = onRevealEnd;

  useEffect(() => {
    let cancelled = false;
    setGrid(null);
    const gridEl = gridRef.current;
    gridEl?.classList.remove('pc-grid--expanded');

    const img = new Image();
    const applyFallback = () => {
      const analyzed = fallbackTiles();
      const layout = createGridLayout(
        answer,
        seed,
        analyzed.map((tile) => tile.pureBlack)
      );
      onLettersReadyRef.current(layout.letters);
      setGrid({
        lowUrl: '',
        highUrl: '',
        cells: analyzed.map((tile, i) => ({
          pureBlack: tile.pureBlack,
          light: tile.light,
          letter: layout.letters[i] ?? '',
        })),
      });
    };

    img.onload = () => {
      if (cancelled) return;
      const lowCanvas = document.createElement('canvas');
      lowCanvas.width = LOW_SAMPLE_SIZE;
      lowCanvas.height = LOW_SAMPLE_SIZE;
      const lowCtx = lowCanvas.getContext('2d', { willReadFrequently: true });
      const highCanvas = document.createElement('canvas');
      highCanvas.width = HIGH_SAMPLE_SIZE;
      highCanvas.height = HIGH_SAMPLE_SIZE;
      const highCtx = highCanvas.getContext('2d');
      if (!lowCtx || !highCtx) {
        applyFallback();
        return;
      }

      lowCtx.imageSmoothingEnabled = true;
      lowCtx.imageSmoothingQuality = 'high';
      lowCtx.drawImage(img, 0, 0, LOW_SAMPLE_SIZE, LOW_SAMPLE_SIZE);

      highCtx.imageSmoothingEnabled = true;
      highCtx.imageSmoothingQuality = 'high';
      highCtx.drawImage(img, 0, 0, HIGH_SAMPLE_SIZE, HIGH_SAMPLE_SIZE);

      const analyzed = sampleLowTiles(
        lowCtx.getImageData(0, 0, LOW_SAMPLE_SIZE, LOW_SAMPLE_SIZE).data
      );
      const fallbackOrder = analyzed
        .map((tile, index) => ({ index, luminance: tile.luminance }))
        .sort((a, b) => a.luminance - b.luminance || a.index - b.index)
        .map((entry) => entry.index);
      const layout = createGridLayout(
        answer,
        seed,
        analyzed.map((tile) => tile.pureBlack),
        fallbackOrder
      );
      onLettersReadyRef.current(layout.letters);
      setGrid({
        lowUrl: lowCanvas.toDataURL('image/png'),
        highUrl: highCanvas.toDataURL('image/png'),
        cells: analyzed.map((tile, i) => ({
          pureBlack: tile.pureBlack,
          light: tile.light,
          letter: layout.letters[i] ?? '',
        })),
      });
    };
    img.onerror = () => {
      if (!cancelled) applyFallback();
    };
    img.src = poster;
    return () => {
      cancelled = true;
    };
  }, [poster, answer, seed]);

  // First paint: contracted → expand (0.8s) → contract → expand (0.8s) → contract.
  useLayoutEffect(() => {
    if (!grid || introDoneRef.current) return;
    const root = rootRef.current;
    const gridEl = gridRef.current;
    if (!root || !gridEl) return;
    const cells = Array.from(gridEl.querySelectorAll<HTMLElement>('.pc-grid-cell'));
    cellElsRef.current = cells;
    if (!cells.length) return;

    introDoneRef.current = true;
    introTlRef.current?.kill();
    gsap.killTweensOf(cells);
    gsap.set(root, { backgroundColor: GRID_BG });
    gridEl.classList.remove('pc-grid--expanded');
    gsap.set(cells, { clearProps: 'transform,opacity,visibility' });

    animatingRef.current = true;
    onRevealStartRef.current();

    const tl = gsap.timeline({
      onComplete: () => {
        gridEl.classList.remove('pc-grid--expanded');
        gsap.set(cells, { clearProps: 'transform,opacity,visibility' });
        animatingRef.current = false;
        introTlRef.current = null;
        onRevealEndRef.current();
      },
    });

    tl.to({}, { duration: 0.12 });
    appendExpandContractCycle(tl, gridEl, cells, 'center');
    appendExpandContractCycle(tl, gridEl, cells, 'center');

    introTlRef.current = tl;
    return () => {
      tl.kill();
      gsap.killTweensOf(cells);
    };
  }, [grid]);

  useEffect(() => {
    return () => {
      introTlRef.current?.kill();
      revealTlRef.current?.kill();
      if (cellElsRef.current.length) {
        gsap.killTweensOf(cellElsRef.current);
      }
    };
  }, []);

  const startReveal = useCallback((index: number) => {
    const root = rootRef.current;
    const gridEl = gridRef.current;
    const cells = cellElsRef.current;
    if (!root || !gridEl || !cells.length) return;

    animatingRef.current = true;
    onRevealStartRef.current();
    revealTlRef.current?.kill();
    gsap.killTweensOf(cells);

    const finish = () => {
      gridEl.classList.remove('pc-grid--expanded');
      gsap.set(cells, { clearProps: 'transform,opacity,visibility' });
      gsap.set(root, { backgroundColor: GRID_BG });
      animatingRef.current = false;
      revealTlRef.current = null;
      onRevealEndRef.current();
    };

    gsap.set(root, { backgroundColor: GRID_BG });
    const tl = gsap.timeline({ onComplete: finish });
    appendExpandContractCycle(tl, gridEl, cells, index);
    revealTlRef.current = tl;
  }, []);

  const handleCellPress = useCallback(
    (index: number) => {
      if (animatingRef.current || blockedRef.current) return;
      const el = cellElsRef.current[index];
      const rect = el?.getBoundingClientRect();
      const origin = rect
        ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
        : null;
      onCellClickRef.current(index, origin);
      startReveal(index);
    },
    [startReveal]
  );

  const rootStyle = {
    position: 'relative',
    width: '100%',
    maxWidth: 560,
    margin: '0 auto',
    backgroundColor: GRID_BG,
    '--pc-low-url': grid?.lowUrl ? `url("${grid.lowUrl}")` : 'none',
    '--pc-high-url': grid?.highUrl ? `url("${grid.highUrl}")` : 'none',
  } as CSSProperties;

  return (
    <div ref={rootRef} style={rootStyle}>
      <div
        ref={gridRef}
        style={{
          position: 'relative',
          display: 'grid',
          gridTemplateColumns: `repeat(${GRID_SIZE}, 1fr)`,
          gridTemplateRows: `repeat(${GRID_SIZE}, 1fr)`,
          gap: '1px',
          width: '100%',
          aspectRatio: '1 / 1',
          border: '2px solid rgba(255, 213, 198, 0.35)',
          boxShadow: '0 4px 0 rgba(0, 0, 0, 0.65)',
          padding: '1px',
          boxSizing: 'border-box',
          fontSize: 'clamp(11px, 4.4vw, 25px)',
          userSelect: 'none',
          overflow: 'hidden',
          zIndex: 2,
        }}
      >
        {grid
          ? grid.cells.map((cell, index) => (
              <GridCell
                key={index}
                index={index}
                letter={cell.letter}
                pureBlack={cell.pureBlack}
                light={cell.light}
                used={usedCells.has(index)}
                highlight={
                  highlight !== null && highlight.cell === index ? highlight.color : null
                }
                onPress={handleCellPress}
              />
            ))
          : null}
      </div>
      {!grid ? (
        <div className="pc-grid-loading" aria-busy="true" aria-label="Loading poster grid">
          <div className="pc-grid-loading-inner">
            <PixelText size={2} color="#FFD5C6" className="pc-loading-text">
              LOADING...
            </PixelText>
            <div className="pc-grid-loading-bar">
              <div className="pc-grid-loading-bar-fill" />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
});
