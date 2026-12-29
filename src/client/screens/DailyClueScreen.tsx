import { useEffect, useRef } from 'react';
import { context, requestExpandedMode } from '@devvit/web/client';
import type { MouseEvent } from 'react';
import gsap from 'gsap';
import { PixelButton, PixelParagraph, VStack, assetUrls } from '../ui';

interface DailyPostData {
  dailyPost?: boolean | undefined;
  dailyClue?: string | undefined;
  dailyEmoji?: string | string[] | undefined;
  dailyMovieHash?: string | undefined;
  dailyDate?: string | undefined;
}

const REEL_ITEM_HEIGHT = 59;
const REEL_COPIES = 3;
const SPIN_LOOPS = 2;
const BULB_COUNT = 8;
const SIDE_BULB_COUNT = 4;
const HALF_BULBS = BULB_COUNT + SIDE_BULB_COUNT;
const BULB_STEP_SECONDS = 0.16;
const BULB_CYCLE_SECONDS = HALF_BULBS * BULB_STEP_SECONDS;

function readDailyPostData(): DailyPostData {
  const raw = context.postData as Record<string, unknown> | undefined;
  if (!raw) return {};
  const emoji = raw.dailyEmoji;
  return {
    dailyPost: raw.dailyPost === true,
    dailyClue: typeof raw.dailyClue === 'string' ? raw.dailyClue : undefined,
    dailyEmoji:
      typeof emoji === 'string' || Array.isArray(emoji)
        ? (emoji as string | string[])
        : undefined,
    dailyMovieHash: typeof raw.dailyMovieHash === 'string' ? raw.dailyMovieHash : undefined,
    dailyDate: typeof raw.dailyDate === 'string' ? raw.dailyDate : undefined,
  };
}

function parseEmojiReels(raw: string | string[] | undefined): string[] {
  let list: string[] = [];
  if (Array.isArray(raw)) {
    list = raw.filter((item): item is string => typeof item === 'string' && item.length > 0);
  } else if (typeof raw === 'string') {
    list = raw.trim().split(/\s+/).filter(Boolean);
  }
  if (list.length === 0) return [];
  return Array.from({ length: 4 }, (_, index) => list[index % list.length]!);
}

function SlotMachine({ emojis }: { emojis: string[] }) {
  const stripsRef = useRef<Array<HTMLDivElement | null>>([]);

  useEffect(() => {
    const strips = stripsRef.current.filter((strip): strip is HTMLDivElement => Boolean(strip));
    if (strips.length === 0 || emojis.length === 0) return;

    const count = emojis.length;
    const currentIndexes = strips.map(() => 0);
    let cycle = 0;
    let cancelled = false;
    let spinTimeline: gsap.core.Timeline | null = null;
    let restCall: gsap.core.Tween | null = null;

    const spin = () => {
      if (cancelled) return;
      const offset = cycle % count;
      spinTimeline = gsap.timeline({
        onComplete: () => {
          if (cancelled) return;
          strips.forEach((strip, reelIndex) => {
            const finalIndex = (reelIndex + offset) % count;
            currentIndexes[reelIndex] = finalIndex;
            gsap.set(strip, { y: -finalIndex * REEL_ITEM_HEIGHT });
          });
          cycle += 1;
          restCall = gsap.delayedCall(3, spin);
        },
      });

      strips.forEach((strip, reelIndex) => {
        const finalIndex = (reelIndex + offset) % count;
        const startY = -(currentIndexes[reelIndex] ?? 0) * REEL_ITEM_HEIGHT;
        const targetY = -(SPIN_LOOPS * count + finalIndex) * REEL_ITEM_HEIGHT;
        gsap.set(strip, { y: startY });
        spinTimeline!.to(
          strip,
          {
            y: targetY,
            duration: 1.4 + reelIndex * 0.16,
            delay: 0.12 + reelIndex * 0.08,
            ease: 'power3.out',
            force3D: true,
          },
          0
        );
      });
    };

    spin();

    return () => {
      cancelled = true;
      spinTimeline?.kill();
      restCall?.kill();
      gsap.killTweensOf(strips);
    };
  }, [emojis]);

  if (emojis.length === 0) return null;

  const renderBulb = (key: string, slot: number) => (
    <span
      key={key}
      className="pc-slot-bulb"
      style={{
        animationDelay: `-${(slot * BULB_STEP_SECONDS).toFixed(2)}s`,
        animationDuration: `${BULB_CYCLE_SECONDS.toFixed(2)}s`,
      }}
    />
  );

  return (
    <div
      className="pc-slot-machine"
      role="img"
      aria-label={`Emoji hints: ${emojis.join(' ')}`}
    >
      <div className="pc-slot-lights pc-slot-lights-top" aria-hidden="true">
        {Array.from({ length: BULB_COUNT }, (_, index) => renderBulb(`t${index}`, index))}
      </div>
      <div className="pc-slot-lights pc-slot-lights-right" aria-hidden="true">
        {Array.from({ length: SIDE_BULB_COUNT }, (_, index) =>
          renderBulb(`r${index}`, BULB_COUNT + index)
        )}
      </div>
      <div className="pc-slot-reels" aria-hidden="true">
        {emojis.map((_, reelIndex) => (
          <div key={reelIndex} className="pc-slot-reel">
            <div
              ref={(el) => {
                stripsRef.current[reelIndex] = el;
              }}
              className="pc-slot-strip"
            >
              {Array.from({ length: REEL_COPIES * emojis.length }, (_, itemIndex) => (
                <span key={itemIndex} className="pc-slot-emoji">
                  {emojis[itemIndex % emojis.length]}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="pc-slot-lights pc-slot-lights-bottom" aria-hidden="true">
        {Array.from({ length: BULB_COUNT }, (_, index) =>
          renderBulb(`b${index}`, BULB_COUNT - 1 - index)
        )}
      </div>
      <div className="pc-slot-lights pc-slot-lights-left" aria-hidden="true">
        {Array.from({ length: SIDE_BULB_COUNT }, (_, index) =>
          renderBulb(`l${index}`, BULB_COUNT + (SIDE_BULB_COUNT - 1 - index))
        )}
      </div>
    </div>
  );
}

export function DailyClueScreen() {
  const data = readDailyPostData();
  const clue = data.dailyClue ?? 'GUESS TODAY\'S MOVIE!';
  const emojis = parseEmojiReels(data.dailyEmoji);

  const launch = (event: MouseEvent<HTMLButtonElement>) => {
    requestExpandedMode(event.nativeEvent, 'game');
  };

  return (
    <div
      style={{
        position: 'relative',
        minHeight: '100%',
        width: '100%',
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(180deg, #3d0a0a 0%, #2a0303 100%)',
      }}
    >
      <img
        src={assetUrls.starburst}
        alt=""
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          opacity: 0.7,
          pointerEvents: 'none',
        }}
      />
      <div
        style={{
          position: 'relative',
          zIndex: 1,
          width: '100%',
          maxWidth: 460,
          margin: '0 auto',
          padding: '20px 16px',
        }}
      >
        <VStack gap="medium" alignment="center middle" width="100%">
          {emojis.length > 0 ? <SlotMachine emojis={emojis} /> : null}
          <PixelParagraph
            text={clue}
            size={2}
            color="#ffffff"
            align="center"
            maxChars={30}
          />
          <PixelButton appearance="primary" size="md" icon="popcorn" onPress={launch}>
            Play In Popped Corn
          </PixelButton>
        </VStack>
      </div>
    </div>
  );
}
