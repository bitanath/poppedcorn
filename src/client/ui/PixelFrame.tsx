import type { CSSProperties, ReactNode } from 'react';

export interface PixelFrameProps {
  children?: ReactNode;
  animated?: boolean;
  maxWidth?: number | string;
  width?: number | string;
  className?: string;
  style?: CSSProperties;
  innerStyle?: CSSProperties;
}

interface BulbPosition {
  x: number;
  y: number;
  slot: number;
}

const TOP_COUNT = 10;
const SIDE_COUNT = 4;
const HALF_BULBS = TOP_COUNT + SIDE_COUNT;
const BULB_STEP_SECONDS = 0.14;

function buildBulbs(): BulbPosition[] {
  const bulbs: BulbPosition[] = [];

  // Clockwise order around the perimeter; opposite bulbs share a slot so
  // two lights on opposite sides are lit together and rotate around the frame.
  for (let i = 0; i < TOP_COUNT; i += 1) {
    const x = 8 + (84 * i) / (TOP_COUNT - 1);
    bulbs.push({ x, y: 7.2, slot: i });
  }
  for (let i = 0; i < SIDE_COUNT; i += 1) {
    const y = 24 + (52 * i) / (SIDE_COUNT - 1);
    bulbs.push({ x: 94.8, y, slot: TOP_COUNT + i });
  }
  for (let i = 0; i < TOP_COUNT; i += 1) {
    const x = 92 - (84 * i) / (TOP_COUNT - 1);
    bulbs.push({ x, y: 92.8, slot: (TOP_COUNT + SIDE_COUNT + i) % HALF_BULBS });
  }
  for (let i = 0; i < SIDE_COUNT; i += 1) {
    const y = 76 - (52 * i) / (SIDE_COUNT - 1);
    bulbs.push({ x: 5.2, y, slot: (TOP_COUNT * 2 + SIDE_COUNT + i) % HALF_BULBS });
  }

  return bulbs;
}

const BULBS = buildBulbs();
const FRAME_CYCLE_SECONDS = HALF_BULBS * BULB_STEP_SECONDS;

/**
 * Retro marquee frame drawn entirely in CSS: rounded red frame, white inner
 * screen, and pixel lights with two opposite bulbs rotating around the edge.
 */
export function PixelFrame(props: PixelFrameProps) {
  return (
    <div
      className={`pc-pixel-frame${props.className ? ` ${props.className}` : ''}`}
      style={{
        position: 'relative',
        width: props.width ?? '100%',
        maxWidth: props.maxWidth ?? '100%',
        aspectRatio: '1600 / 840',
        ...props.style,
      }}
    >
      <div className="pc-pixel-frame-lights" aria-hidden="true">
        {BULBS.map((bulb, index) => (
          <span
            key={index}
            className="pc-pixel-frame-bulb"
            style={{
              left: `${bulb.x}%`,
              top: `${bulb.y}%`,
              animationDelay: `-${(bulb.slot * BULB_STEP_SECONDS).toFixed(2)}s`,
              animationDuration: `${FRAME_CYCLE_SECONDS.toFixed(2)}s`,
            }}
          />
        ))}
      </div>
      <div
        style={{
          position: 'absolute',
          top: '15%',
          bottom: '15%',
          left: '10.5%',
          right: '10.5%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
          padding: '4px 6px',
          background: '#fefefd',
          borderRadius: '3% / 5%',
          ...props.innerStyle,
        }}
      >
        {props.children}
      </div>
    </div>
  );
}
