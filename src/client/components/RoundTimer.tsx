import { useEffect, useRef, useState } from 'react';
import type { Ref } from 'react';
import { HStack, PixelBar, PixelPanel, PixelText, VStack, palette } from '../ui';

interface RoundTimerProps {
  deadline: number;
  serverNow: number;
  durationMs: number;
  onExpire: () => void;
  secondsRef?: Ref<HTMLSpanElement>;
  /** Freeze the countdown display and prevent expiry while a hint is open. */
  paused?: boolean;
}

/**
 * Isolated countdown timer: owns its 200ms tick state so the parent game
 * screen (and the 32x32 grid) doesn't re-render on every tick.
 */
export function RoundTimer({
  deadline,
  serverNow,
  durationMs,
  onExpire,
  secondsRef,
  paused = false,
}: RoundTimerProps) {
  const [now, setNow] = useState(serverNow);
  const offsetRef = useRef(serverNow - Date.now());
  const firedRef = useRef(false);
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;

  useEffect(() => {
    offsetRef.current = serverNow - Date.now();
    setNow(Date.now() + offsetRef.current);
    if (serverNow < deadline) {
      firedRef.current = false;
    }
  }, [deadline, serverNow]);

  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => {
      const current = Date.now() + offsetRef.current;
      setNow(current);
      if (current >= deadline && !firedRef.current) {
        firedRef.current = true;
        onExpireRef.current();
      }
    }, 200);
    return () => clearInterval(id);
  }, [deadline, paused]);

  const remainingMs = Math.max(0, deadline - now);
  const secondsLeft = remainingMs / 1000;
  const expired = remainingMs <= 0;
  const urgent = secondsLeft <= 15;
  const timerPct = Math.max(0, Math.min(100, (remainingMs / durationMs) * 100));

  return (
    <PixelPanel tone="dark" padding="small" fullWidth>
      <VStack gap="xsmall" width="100%">
        <HStack width="100%" justify="space-between" alignment="center middle">
          <HStack gap="xsmall" alignment="center middle">
            <span
              ref={secondsRef}
              style={{ display: 'inline-block', transformOrigin: '50% 50%' }}
            >
              <PixelText size={4} color={urgent ? palette.danger : palette.cream}>
                {`${Math.ceil(secondsLeft)}`}
              </PixelText>
            </span>
            <PixelText size={1} color={palette.creamDim}>
              TIME LEFT (SECONDS)
            </PixelText>
          </HStack>
          {expired ? (
            <PixelText size={1} color={palette.danger}>
              TIME UP!
            </PixelText>
          ) : null}
        </HStack>
        <PixelBar value={timerPct} color={urgent ? 'danger' : 'gold'} height={12} />
      </VStack>
    </PixelPanel>
  );
}
