import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import gsap from 'gsap';
import type { PowerupCounts, RoundData, SubmitResponse } from '../../shared/api';
import { POWERUP_BONUS_MS } from '../../shared/api';
import { cva } from '../styled-system/css';
import { gameApi } from '../api';
import { PosterGrid } from './PosterGrid';
import type { GridClickOrigin, GridHighlightColor } from './PosterGrid';
import { PowerupPopup } from './PowerupPopup';
import { RoundTimer } from './RoundTimer';
import {
  HStack,
  PixelButton,
  PixelFrame,
  PixelLink,
  PixelPanel,
  PixelParagraph,
  PixelText,
  Screen,
  Spacer,
  VStack,
  palette,
  pixelTextWidth,
} from '../ui';

interface GameScreenProps {
  initialRound: RoundData;
  loggedIn: boolean;
  onFinish: (result: SubmitResponse) => void;
  onSkip: () => void;
  onPowerups: (counts: PowerupCounts) => void;
  onHome: () => void;
  onLeaderboard: () => void;
  onLogin: () => void;
}

interface FlyingBonus {
  id: number;
  amount: number;
  color: string;
  from: GridClickOrigin;
  to: GridClickOrigin;
}

const powerupBtnStyles = cva({
  base: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
    paddingInline: '10px',
    paddingBlock: '5px',
    minHeight: '46px',
    borderWidth: '2px',
    borderStyle: 'solid',
    borderColor: 'rgba(255, 213, 198, 0.55)',
    background: 'rgba(255, 213, 198, 0.14)',
    boxShadow: '0 4px 0 rgba(0, 0, 0, 0.65)',
    cursor: 'pointer',
    transition: 'transform 0.06s ease, background 0.12s ease',
    _hover: { background: 'rgba(255, 213, 198, 0.24)' },
    _active: { transform: 'translateY(2px)', boxShadow: '0 2px 0 rgba(0, 0, 0, 0.65)' },
    _disabled: { opacity: '0.45', cursor: 'not-allowed' },
  },
});

interface HintLayout {
  size: number;
  gap: number;
  lines: string[][];
}

const HINT_SIZES = [4, 3, 2.5, 2, 1, 0.85, 0.7, 0.55];

function hintLineGap(size: number): number {
  if (size >= 4) return 6;
  if (size >= 3) return 4;
  if (size >= 2.5) return 3;
  if (size >= 2) return 3;
  return 2;
}

/** Splits a word that is wider than the line so it can never overflow. */
function splitLongWord(word: string, size: number, maxWidth: number): string[] {
  const pieces: string[] = [];
  let current = '';
  for (const ch of Array.from(word)) {
    const candidate = current + ch;
    if (current && pixelTextWidth(candidate, size) > maxWidth) {
      pieces.push(current);
      current = ch;
    } else {
      current = candidate;
    }
  }
  if (current) pieces.push(current);
  return pieces;
}

function wrapHintWords(text: string, size: number, maxWidth: number): string[][] | null {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const spaceWidth = 7 * size;
  const lines: string[][] = [];
  let current: string[] = [];
  let currentWidth = 0;

  for (const word of words) {
    const wordWidth = pixelTextWidth(word, size);
    const pieces =
      wordWidth > maxWidth ? splitLongWord(word, size, maxWidth) : [word];
    for (const piece of pieces) {
      const pieceWidth = pixelTextWidth(piece, size);
      if (current.length > 0 && currentWidth + spaceWidth + pieceWidth > maxWidth) {
        lines.push(current);
        current = [piece];
        currentWidth = pieceWidth;
      } else {
        currentWidth += (current.length > 0 ? spaceWidth : 0) + pieceWidth;
        current.push(piece);
      }
    }
  }
  if (current.length > 0) lines.push(current);
  return lines;
}

/**
 * Fits a hint inside the frame's measured inner box: picks the largest pixel
 * size whose wrapped lines fit both width and height. Small clues (size 4)
 * are centered; medium/large clues are left-aligned with natural spacing.
 */
function HintClue({ text }: { text: string }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      setBox((prev) =>
        Math.abs(prev.width - rect.width) < 0.5 && Math.abs(prev.height - rect.height) < 0.5
          ? prev
          : { width: rect.width, height: rect.height }
      );
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const layout = useMemo<HintLayout | null>(() => {
    if (box.width <= 8 || box.height <= 8) return null;
    const maxWidth = box.width - 2;
    const maxHeight = box.height - 2;
    for (const size of HINT_SIZES) {
      const gap = hintLineGap(size);
      const lines = wrapHintWords(text, size, maxWidth);
      if (!lines || lines.length === 0) continue;
      const lineHeight = 7 * size;
      const totalHeight = lines.length * lineHeight + (lines.length - 1) * gap;
      if (totalHeight <= maxHeight) return { size, gap, lines };
    }
    const lines = wrapHintWords(text, 0.55, maxWidth);
    if (!lines || lines.length === 0) return null;
    return { size: 0.55, gap: 2, lines };
  }, [box.width, box.height, text]);

  return (
    <div
      ref={boxRef}
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        gap: layout?.gap ?? 0,
        overflow: 'hidden',
      }}
    >
      {layout?.lines.map((line, lineIndex) => (
        <div
          key={lineIndex}
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: layout.size === 4 ? 'center' : 'flex-start',
            columnGap: 7 * layout.size,
            whiteSpace: 'nowrap',
            flexShrink: 0,
          }}
        >
          {line.map((word, wordIndex) => (
            <PixelText key={wordIndex} size={layout.size} color="#3a0a0a">
              {word}
            </PixelText>
          ))}
        </div>
      ))}
    </div>
  );
}

export function GameScreen(props: GameScreenProps) {
  const { initialRound, loggedIn, onFinish, onSkip, onPowerups, onHome, onLeaderboard, onLogin } =
    props;
  const roundId = initialRound.roundId;

  const [round, setRound] = useState<RoundData>(initialRound);
  const [typed, setTyped] = useState('');
  const [usedCells, setUsedCells] = useState<Set<number>>(new Set());
  const [highlights, setHighlights] = useState<Record<number, GridHighlightColor>>({});
  const [clueRevealed, setClueRevealed] = useState(false);
  const [clueText, setClueText] = useState<string | null>(null);
  const [overlay, setOverlay] = useState<{ kind: 'hint' | 'time' } | null>(null);
  const [busy, setBusy] = useState(false);
  const [revealing, setRevealing] = useState(false);
  const [celebrating, setCelebrating] = useState(false);
  const [timerPaused, setTimerPaused] = useState(false);
  const [resuming, setResuming] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [flyingBonuses, setFlyingBonuses] = useState<FlyingBonus[]>([]);
  const [revealRequest, setRevealRequest] = useState<{ index: number; id: number } | null>(
    null
  );

  const timerSecondsRef = useRef<HTMLSpanElement>(null);
  const gridWrapRef = useRef<HTMLDivElement>(null);
  const lastClickOriginRef = useRef<GridClickOrigin | null>(null);

  const busyRef = useRef(false);
  const expiredRef = useRef(false);
  const finishedRef = useRef(false);
  const deliveredRef = useRef(false);
  const revealingRef = useRef(false);
  const resumingRef = useRef(false);
  const timerPausedRef = useRef(timerPaused);
  timerPausedRef.current = timerPaused;
  const pendingResultRef = useRef<SubmitResponse | null>(null);
  const usedCellsRef = useRef(usedCells);
  usedCellsRef.current = usedCells;
  const lettersRef = useRef<string[]>([]);
  const onLettersReady = useCallback((letters: string[]) => {
    lettersRef.current = letters;
  }, []);

  const overlayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const messageTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const notify = useCallback((text: string) => {
    setMessage(text);
    if (messageTimerRef.current) clearTimeout(messageTimerRef.current);
    messageTimerRef.current = setTimeout(() => setMessage(null), 2400);
  }, []);

  const setBusyBoth = useCallback((value: boolean) => {
    busyRef.current = value;
    setBusy(value);
  }, []);

  useEffect(() => {
    return () => {
      if (overlayTimerRef.current) clearTimeout(overlayTimerRef.current);
      if (messageTimerRef.current) clearTimeout(messageTimerRef.current);
    };
  }, []);

  const pulseTimer = useCallback(() => {
    const el = timerSecondsRef.current;
    if (!el) return;
    gsap.fromTo(
      el,
      { scale: 1.35 },
      { scale: 1, duration: 0.32, ease: 'back.out(2.2)', overwrite: true }
    );
  }, []);

  const finishWithResult = useCallback(
    (result: SubmitResponse) => {
      if (deliveredRef.current) return;
      deliveredRef.current = true;
      finishedRef.current = true;
      setTimeout(() => onFinish(result), 300);
    },
    [onFinish]
  );

  const handleRevealStart = useCallback(() => {
    revealingRef.current = true;
    setRevealing(true);
  }, []);

  const startCorrectCelebration = useCallback(
    (pending: SubmitResponse) => {
      // Same kernel→popcorn pop as the hint powerup before the Correct screen.
      setCelebrating(true);
      setOverlay({ kind: 'hint' });
      if (overlayTimerRef.current) clearTimeout(overlayTimerRef.current);
      overlayTimerRef.current = setTimeout(() => {
        setOverlay(null);
        overlayTimerRef.current = null;
        finishWithResult(pending);
      }, 3000);
    },
    [finishWithResult]
  );

  const handleRevealEnd = useCallback(() => {
    revealingRef.current = false;
    setRevealing(false);
    const pending = pendingResultRef.current;
    if (!pending) return;
    pendingResultRef.current = null;
    if (pending.correct) {
      startCorrectCelebration(pending);
    } else {
      finishWithResult(pending);
    }
  }, [finishWithResult, startCorrectCelebration]);

  const handleExpireRef = useRef<() => void>(() => {});

  const handleExpire = useCallback(async () => {
    // While a hint is open the server freezes the round deadline, so a stray
    // client tick must never end the round.
    if (finishedRef.current || timerPausedRef.current) return;
    expiredRef.current = true;
    if (busyRef.current || revealingRef.current) {
      setTimeout(() => handleExpireRef.current(), 180);
      return;
    }
    finishedRef.current = true;
    try {
      const res = await gameApi.giveup(roundId);
      if (deliveredRef.current) return;
      deliveredRef.current = true;
      onFinish(res);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      if (!/already finished|not found/i.test(msg)) {
        finishedRef.current = false;
        deliveredRef.current = false;
        expiredRef.current = false;
        notify(msg || 'Could not end round');
      }
    }
  }, [roundId, onFinish, notify]);
  handleExpireRef.current = () => void handleExpire();

  const handleCellClick = async (index: number) => {
    if (busyRef.current || expiredRef.current || finishedRef.current) return;
    if (revealingRef.current) return;
    if (usedCellsRef.current.has(index)) return;
    const letter = lettersRef.current[index] ?? '';
    if (!letter) return;
    setBusyBoth(true);
    try {
      const res = await gameApi.letter(roundId, letter);
      setRound((prev) => ({
        ...prev,
        deadline: res.deadline,
        serverNow: res.serverNow,
        powerups: res.powerups,
      }));
      onPowerups(res.powerups);

      if (res.correct) {
        setTyped((prev) => prev + letter.toLowerCase());
        setUsedCells((prev) => {
          const next = new Set(prev);
          next.add(index);
          usedCellsRef.current = next;
          return next;
        });
        setHighlights((prev) => ({ ...prev, [index]: 'green' }));
      } else {
        setHighlights((prev) => ({ ...prev, [index]: 'red' }));
        revealingRef.current = true;
        setRevealing(true);
        setRevealRequest({ index, id: Date.now() + Math.random() });
      }

      const bonusMs =
        typeof res.timeDeltaMs === 'number'
          ? res.timeDeltaMs
          : res.correct
            ? 2000
            : 1000;
      const bonusSeconds = Math.round(bonusMs / 1000);
      if (bonusSeconds > 0) {
        const targetEl = timerSecondsRef.current;
        const targetRect = targetEl?.getBoundingClientRect();
        const from = lastClickOriginRef.current ?? {
          x: window.innerWidth / 2,
          y: window.innerHeight / 2,
        };
        const to = targetRect
          ? {
              x: targetRect.left + targetRect.width / 2,
              y: targetRect.top + targetRect.height / 2,
            }
          : { x: window.innerWidth / 2, y: 64 };
        setFlyingBonuses((prev) => [
          ...prev,
          {
            id: Date.now() + Math.random(),
            amount: bonusSeconds,
            color: res.correct ? '#22c55e' : '#ef4444',
            from,
            to,
          },
        ]);
        lastClickOriginRef.current = null;
      }

      if (res.solved && res.result) {
        finishedRef.current = true;
        if (revealingRef.current) {
          pendingResultRef.current = res.result;
        } else if (res.result.correct) {
          startCorrectCelebration(res.result);
        } else {
          finishWithResult(res.result);
        }
      }
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Could not check letter');
    } finally {
      setBusyBoth(false);
    }
  };
  const cellClickRef = useRef(handleCellClick);
  cellClickRef.current = handleCellClick;
  const stableCellClick = useCallback((index: number, origin: GridClickOrigin | null) => {
    lastClickOriginRef.current = origin;
    void cellClickRef.current(index);
  }, []);

  const showOverlay = (kind: 'hint' | 'time') => {
    setOverlay({ kind });
    if (overlayTimerRef.current) clearTimeout(overlayTimerRef.current);
    overlayTimerRef.current = setTimeout(() => setOverlay(null), 3000);
  };

  const handleHint = async () => {
    if (
      busyRef.current ||
      expiredRef.current ||
      revealingRef.current ||
      finishedRef.current ||
      timerPausedRef.current
    ) {
      return;
    }
    if (round.powerups.hint <= 0) return;
    setBusyBoth(true);
    setTimerPaused(true);
    timerPausedRef.current = true;
    try {
      const res = await gameApi.hint(roundId);
      setRound((prev) => ({
        ...prev,
        deadline: res.deadline,
        serverNow: res.serverNow,
        powerups: res.powerups,
      }));
      onPowerups(res.powerups);
      setOverlay({ kind: 'hint' });
      if (overlayTimerRef.current) clearTimeout(overlayTimerRef.current);
      overlayTimerRef.current = setTimeout(() => {
        setOverlay(null);
        overlayTimerRef.current = null;
        setClueText(res.clue);
        setClueRevealed(true);
      }, 3000);
    } catch (err: unknown) {
      setTimerPaused(false);
      timerPausedRef.current = false;
      notify(err instanceof Error ? err.message : 'Could not use hint');
    } finally {
      setBusyBoth(false);
    }
  };

  const handleClueClose = async () => {
    if (resumingRef.current) return;
    resumingRef.current = true;
    setResuming(true);
    try {
      const res = await gameApi.resume(roundId);
      setRound((prev) => ({
        ...prev,
        deadline: res.deadline,
        serverNow: res.serverNow,
      }));
      setClueRevealed(false);
      setTimerPaused(false);
      timerPausedRef.current = false;
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Could not resume timer');
    } finally {
      resumingRef.current = false;
      setResuming(false);
    }
  };

  const handleTime = async () => {
    if (
      busyRef.current ||
      expiredRef.current ||
      revealingRef.current ||
      finishedRef.current ||
      timerPausedRef.current
    ) {
      return;
    }
    if (round.powerups.time <= 0) return;
    setBusyBoth(true);
    try {
      const res = await gameApi.time(roundId);
      expiredRef.current = false;
      setRound((prev) => ({
        ...prev,
        deadline: res.deadline,
        serverNow: res.serverNow,
        powerups: res.powerups,
      }));
      onPowerups(res.powerups);
      showOverlay('time');

      const deltaMs =
        typeof res.timeDeltaMs === 'number' ? res.timeDeltaMs : POWERUP_BONUS_MS;
      const bonusSeconds = Math.round(deltaMs / 1000);
      if (bonusSeconds > 0) {
        const gridRect = gridWrapRef.current?.getBoundingClientRect();
        const targetRect = timerSecondsRef.current?.getBoundingClientRect();
        const from = gridRect
          ? {
              x: gridRect.left + gridRect.width / 2,
              y: gridRect.top + gridRect.height / 2,
            }
          : { x: window.innerWidth / 2, y: window.innerHeight / 2 };
        const to = targetRect
          ? {
              x: targetRect.left + targetRect.width / 2,
              y: targetRect.top + targetRect.height / 2,
            }
          : { x: window.innerWidth / 2, y: 64 };
        setFlyingBonuses((prev) => [
          ...prev,
          {
            id: Date.now() + Math.random(),
            amount: bonusSeconds,
            color: '#22c55e',
            from,
            to,
          },
        ]);
      }
      notify(`+${bonusSeconds} SECONDS ADDED!`);
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Could not use time boost');
    } finally {
      setBusyBoth(false);
    }
  };

  const handleSkip = async () => {
    if (busyRef.current || revealingRef.current || finishedRef.current || timerPausedRef.current) {
      return;
    }
    setBusyBoth(true);
    try {
      await gameApi.giveup(roundId);
      finishedRef.current = true;
      deliveredRef.current = true;
      pendingResultRef.current = null;
      onSkip();
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Could not skip round');
    } finally {
      setBusyBoth(false);
    }
  };

  let letterCursor = 0;
  const words = initialRound.answer
    .split(/\s+/)
    .filter((word) => word.length > 0)
    .map((word, wordIndex) => {
      const chars = Array.from(word).map((char, charIndex) => {
        if (/[a-z]/i.test(char)) {
          const revealed = typed[letterCursor] ?? '';
          letterCursor += 1;
          return (
            <div
              key={`${wordIndex}-${charIndex}`}
              style={{
                width: 20,
                height: 32,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderBottom: `3px solid ${revealed ? palette.gold : 'rgba(255, 213, 198, 0.45)'}`,
              }}
            >
              {revealed ? (
                <PixelText size={2} color={palette.gold}>
                  {revealed.toUpperCase()}
                </PixelText>
              ) : null}
            </div>
          );
        }
        return (
          <PixelText key={`${wordIndex}-${charIndex}`} size={2} color={palette.creamDim}>
            {char}
          </PixelText>
        );
      });
      return (
        <div
          key={wordIndex}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            columnGap: 4,
            flexWrap: 'nowrap',
            flexShrink: 0,
            whiteSpace: 'nowrap',
          }}
        >
          {chars}
        </div>
      );
    });
  const pattern = (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'center',
        columnGap: 8,
        rowGap: 4,
        width: '100%',
      }}
    >
      {words}
    </div>
  );

  const controlsDisabled = busy || revealing || celebrating || timerPaused;

  return (
    <Screen gap="small" padding="small">
      <HStack alignment="center middle" gap="xsmall" width="100%">
        <PixelButton appearance="ghost" size="sm" onPress={onHome}>
          Home
        </PixelButton>
        <Spacer />
        <PixelButton
          appearance="ghost"
          size="sm"
          onPress={() => void handleSkip()}
          disabled={controlsDisabled}
        >
          Skip
        </PixelButton>
        <PixelButton appearance="ghost" size="sm" onPress={onLeaderboard}>
          Leaderboard
        </PixelButton>
      </HStack>

      <RoundTimer
        deadline={round.deadline}
        serverNow={round.serverNow}
        durationMs={round.durationMs}
        onExpire={() => void handleExpireRef.current()}
        secondsRef={timerSecondsRef}
        paused={timerPaused}
      />

      <VStack gap="small" width="100%" alignment="center middle" grow>
        <div
          ref={gridWrapRef}
          style={{ position: 'relative', width: '100%', maxWidth: 560, margin: '0 auto' }}
        >
          <PosterGrid
            poster={round.poster}
            answer={initialRound.answer}
            seed={roundId}
            highlights={highlights}
            usedCells={usedCells}
            blocked={controlsDisabled}
            revealRequest={revealRequest}
            onCellClick={stableCellClick}
            onLettersReady={onLettersReady}
            onRevealStart={handleRevealStart}
            onRevealEnd={handleRevealEnd}
          />

          {clueRevealed && clueText ? (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 5,
              }}
            >
              <div className="pc-hint-frame">
                <PixelFrame
                  animated
                  width="100%"
                  style={{ height: '100%', aspectRatio: 'auto' }}
                  innerStyle={{ padding: 'var(--pc-hint-padding)' }}
                >
                  <VStack width="100%" height="100%" alignment="center middle" style={{ minHeight: 0 }}>
                    <HintClue text={clueText} />
                  </VStack>
                </PixelFrame>
                <button
                  type="button"
                  aria-label="Close hint"
                  disabled={resuming}
                  onClick={() => void handleClueClose()}
                  style={{
                    position: 'absolute',
                    top: 'calc(3% - 12px)',
                    right: 'calc(1.5% - 12px)',
                    width: 30,
                    height: 30,
                    padding: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: palette.maroon,
                    border: `2px solid ${palette.cream}`,
                    boxShadow: '0 2px 0 rgba(0,0,0,0.6)',
                    cursor: resuming ? 'wait' : 'pointer',
                    opacity: resuming ? 0.7 : 1,
                    zIndex: 2,
                  }}
                >
                  <PixelText size={2} color="#ffffff" style={{ pointerEvents: 'none' }}>
                    X
                  </PixelText>
                </button>
              </div>
            </div>
          ) : null}
        </div>

        {pattern}
      </VStack>

      <HStack gap="small" wrap alignment="center middle" justify="center" width="100%">
        <button
          type="button"
          aria-label="Use hint powerup"
          className={powerupBtnStyles()}
          disabled={controlsDisabled || round.powerups.hint <= 0}
          onClick={() => void handleHint()}
        >
          <img
            src="/croppedbulb.gif"
            alt=""
            draggable={false}
            style={{
              height: 36,
              width: 'auto',
              objectFit: 'contain',
              imageRendering: 'pixelated',
              display: 'block',
              flexShrink: 0,
            }}
          />
          <PixelText size={1} color={palette.cream}>
            HINT
          </PixelText>
          <PixelText size={2} color={palette.gold}>
            {`${round.powerups.hint}`}
          </PixelText>
        </button>

        <button
          type="button"
          aria-label="Use time powerup"
          className={powerupBtnStyles()}
          disabled={controlsDisabled || round.powerups.time <= 0}
          onClick={() => void handleTime()}
        >
          <img
            src={round.mascot.kernel}
            alt=""
            draggable={false}
            style={{
              height: 36,
              width: 'auto',
              objectFit: 'contain',
              imageRendering: 'pixelated',
              display: 'block',
              flexShrink: 0,
            }}
          />
          <PixelText size={1} color={palette.cream}>
            TIME
          </PixelText>
          <PixelText size={2} color={palette.gold}>
            {`${round.powerups.time}`}
          </PixelText>
        </button>
      </HStack>

      {!loggedIn ? (
        <HStack justify="center" width="100%">
          <PixelLink onPress={onLogin} size={1} color={palette.gold}>
            SIGN IN TO SAVE YOUR SCORE AND POWERUPS
          </PixelLink>
        </HStack>
      ) : null}

      {flyingBonuses.length > 0
        ? createPortal(
            <div
              aria-hidden="true"
              style={{
                position: 'fixed',
                inset: 0,
                zIndex: 9999,
                pointerEvents: 'none',
              }}
            >
              {flyingBonuses.map((bonus) => (
                <div
                  key={bonus.id}
                  className="pc-flying-bonus"
                  onAnimationEnd={() => {
                    setFlyingBonuses((prev) => prev.filter((item) => item.id !== bonus.id));
                    pulseTimer();
                  }}
                  style={
                    {
                      left: `${bonus.from.x}px`,
                      top: `${bonus.from.y}px`,
                      '--dx': `${bonus.to.x - bonus.from.x}px`,
                      '--dy': `${bonus.to.y - bonus.from.y}px`,
                    } as CSSProperties
                  }
                >
                  <PixelText size={3} color={bonus.color}>
                    {`+${bonus.amount}`}
                  </PixelText>
                </div>
              ))}
            </div>,
            document.body
          )
        : null}

      {overlay ? (
        <PowerupPopup
          kernelUrl={round.mascot.kernel}
          popcornUrl={round.mascot.popcorn}
          kind={overlay.kind}
        />
      ) : null}

      {message ? (
        <div
          className="pc-toast"
          role="status"
          style={{
            position: 'fixed',
            left: '50%',
            bottom: 'calc(18px + env(safe-area-inset-bottom))',
            transform: 'translateX(-50%)',
            zIndex: 70,
            width: 'min(80vw, 560px)',
          }}
        >
          <PixelPanel tone="darker" padding="small" fullWidth>
            <PixelParagraph
              text={message}
              size={1}
              color={palette.cream}
              align="center"
              maxChars={999}
            />
          </PixelPanel>
        </div>
      ) : null}
    </Screen>
  );
}
