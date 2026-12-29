import { useEffect, useRef } from 'react';
import type { CSSProperties } from 'react';
import gsap from 'gsap';
import type { SubmitResponse } from '../../shared/api';
import {
  CabinetFrame,
  HStack,
  PixelButton,
  PixelLink,
  PixelPanel,
  PixelParagraph,
  PixelText,
  Screen,
  VStack,
  palette,
} from '../ui';

const BANNER_COLS = 48;
const BANNER_ROWS = 16;
const BANNER_TILES = BANNER_COLS * BANNER_ROWS;

function BannerGrid({ src }: { src: string }) {
  const gridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const tiles = Array.from(grid.querySelectorAll<HTMLElement>('.pc-banner-tile'));
    if (tiles.length === 0) return;

    gsap.set(tiles, {
      scale: 1,
      rotationX: 0,
      y: 0,
      transformPerspective: 650,
      transformOrigin: '50% 50%',
    });

    const midRow = Math.floor(BANNER_ROWS / 2);
    const midCol = Math.floor(BANNER_COLS / 2);
    const origins = [
      midRow * BANNER_COLS, // left -> right
      midCol, // top -> bottom
      midRow * BANNER_COLS + (BANNER_COLS - 1), // right -> left
      (BANNER_ROWS - 1) * BANNER_COLS + midCol, // bottom -> top
    ];
    // Same fold / snap / unfold ripple vocabulary as PosterGrid, tuned so one
    // wave takes about 1s followed by 1s rest, looping across 4 directions.
    const FOLD_DURATION = 0.18;
    const UNFOLD_DURATION = 0.32;
    const STAGGER_EACH = 0.006;

    const tl = gsap.timeline({ repeat: -1 });
    for (const origin of origins) {
      tl.set(tiles, { rotationX: 0, scale: 1, y: 0 });
      tl.to(tiles, {
        rotationX: 78,
        scale: 0.56,
        y: 4,
        duration: FOLD_DURATION,
        ease: 'power2.in',
        stagger: {
          each: STAGGER_EACH,
          grid: [BANNER_ROWS, BANNER_COLS],
          from: origin,
          ease: 'none',
        },
      });
      tl.set(tiles, { rotationX: -88, scale: 0.58, y: 6 });
      tl.to(tiles, {
        rotationX: 0,
        scale: 1,
        y: 0,
        duration: UNFOLD_DURATION,
        ease: 'elastic.out(1.25, 0.45)',
        stagger: {
          each: STAGGER_EACH,
          grid: [BANNER_ROWS, BANNER_COLS],
          from: 'center',
          ease: 'none',
        },
      });
      tl.to({}, { duration: 1 });
    }

    return () => {
      tl.kill();
      gsap.killTweensOf(tiles);
    };
  }, [src]);

  const style = {
    '--pc-banner-url': `url("${src}")`,
  } as CSSProperties;

  return (
    <div ref={gridRef} className="pc-banner-grid" style={style} aria-hidden="true">
      {Array.from({ length: BANNER_TILES }, (_, index) => {
        const col = index % BANNER_COLS;
        const row = Math.floor(index / BANNER_COLS);
        return (
          <span
            key={index}
            className="pc-banner-tile"
            style={{
              backgroundPosition: `${(col / (BANNER_COLS - 1)) * 100}% ${
                (row / (BANNER_ROWS - 1)) * 100
              }%`,
            }}
          />
        );
      })}
    </div>
  );
}

interface ResultScreenProps {
  result: SubmitResponse;
  loggedIn: boolean;
  onNext: () => void;
  onLeaderboard: () => void;
  onLogin: () => void;
}

export function ResultScreen(props: ResultScreenProps) {
  const { result, loggedIn, onNext, onLeaderboard, onLogin } = props;
  const { correct, points, solution, levelUp, message } = result;

  return (
    <Screen celebrate={correct} gap="medium">
      <PixelPanel tone={correct ? 'gold' : 'darker'} padding="medium" fullWidth>
        <VStack gap="small" alignment="center middle" width="100%">
          <PixelText
            size={4}
            color={correct ? palette.gold : result.expired ? palette.danger : palette.cream}
          >
            {correct ? 'CORRECT!' : result.expired ? "TIME'S UP!" : 'NOT QUITE!'}
          </PixelText>
          {correct && points > 0 ? (
            <PixelText size={3} color={palette.green}>
              {`+${points} POINTS`}
            </PixelText>
          ) : null}
          {levelUp ? (
            <PixelText size={2} color={palette.gold}>
              LEVEL UP! +1 TIME BOOST
            </PixelText>
          ) : null}
          {message ? (
            <PixelParagraph text={message} size={1} color={palette.creamDim} align="center" />
          ) : null}
          {!loggedIn ? (
            <PixelLink onPress={onLogin} size={1} color={palette.gold}>
              SIGN IN TO SAVE YOUR PROGRESS
            </PixelLink>
          ) : null}
        </VStack>
      </PixelPanel>

      {correct && solution ? (
        <PixelPanel tone="dark" padding="medium" fullWidth>
          <VStack gap="small" alignment="center middle" width="100%">
            <CabinetFrame className="pc-result-frame" curvedLights>
              <div className="pc-result-window" role="img" aria-label={solution.name}>
                <BannerGrid src={solution.unpixellated} />
              </div>
            </CabinetFrame>
            <PixelParagraph text={solution.name} size={3} color={palette.cream} align="center" />
            <PixelParagraph
              text={`"${solution.clue.toUpperCase()}"`}
              size={1}
              color={palette.creamDim}
              align="center"
            />
            {solution.funfact ? (
              <VStack gap="xsmall" width="100%" alignment="center middle">
                <PixelText size={1} color={palette.gold}>
                  FUN FACT
                </PixelText>
                <PixelParagraph
                  text={solution.funfact}
                  size={2}
                  color={palette.cream}
                  align="left"
                />
              </VStack>
            ) : null}
          </VStack>
        </PixelPanel>
      ) : (
        <PixelPanel tone="dark" padding="medium" fullWidth>
          <PixelParagraph
            text="NO SPOILERS! THE MOVIE WILL REMAIN A MYSTERY FOR NOW - TRY THE NEXT ONE!"
            size={1}
            color={palette.creamDim}
            align="center"
          />
        </PixelPanel>
      )}

      <HStack gap="small" alignment="center middle" justify="space-between" width="100%">
        <PixelButton appearance="media" size="sm" icon="mcg" onPress={onLeaderboard}>
          Leaderboard
        </PixelButton>
        <PixelButton appearance="primary" size="sm" icon="popcorn" onPress={onNext}>
          Next Movie
        </PixelButton>
      </HStack>
    </Screen>
  );
}
