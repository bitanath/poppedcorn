import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';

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

  // Clockwise order around the thin frame; opposite bulbs share a slot so
  // two lights on opposite sides are lit together and rotate around the frame.
  for (let i = 0; i < TOP_COUNT; i += 1) {
    const x = 8 + (84 * i) / (TOP_COUNT - 1);
    bulbs.push({ x, y: 4, slot: i });
  }
  for (let i = 0; i < SIDE_COUNT; i += 1) {
    const y = 18 + (64 * i) / (SIDE_COUNT - 1);
    bulbs.push({ x: 97.75, y, slot: TOP_COUNT + i });
  }
  for (let i = 0; i < TOP_COUNT; i += 1) {
    const x = 92 - (84 * i) / (TOP_COUNT - 1);
    bulbs.push({ x, y: 96, slot: (TOP_COUNT + SIDE_COUNT + i) % HALF_BULBS });
  }
  for (let i = 0; i < SIDE_COUNT; i += 1) {
    const y = 82 - (64 * i) / (SIDE_COUNT - 1);
    bulbs.push({ x: 2.25, y, slot: (TOP_COUNT * 2 + SIDE_COUNT + i) % HALF_BULBS });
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
          top: '8%',
          bottom: '8%',
          left: '4.5%',
          right: '4.5%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
          padding: '4px 6px',
          background: '#fefefd',
          borderRadius: '2.5% / 4%',
          ...props.innerStyle,
        }}
      >
        {props.children}
      </div>
    </div>
  );
}

const CABINET_TOP_BULBS = 12;
const CABINET_SIDE_BULBS = 4;
const CABINET_HALF_BULBS = CABINET_TOP_BULBS + CABINET_SIDE_BULBS;
const CABINET_STEP_SECONDS = 0.12;
const CABINET_CYCLE_SECONDS = CABINET_HALF_BULBS * CABINET_STEP_SECONDS;

function CabinetBulb({ slot }: { slot: number }) {
  return (
    <span
      className="pc-cabinet-bulb"
      style={{
        animationDelay: `-${(slot * CABINET_STEP_SECONDS).toFixed(2)}s`,
        animationDuration: `${CABINET_CYCLE_SECONDS.toFixed(2)}s`,
      }}
    />
  );
}

export interface CabinetFrameProps extends HTMLAttributes<HTMLDivElement> {
  children?: ReactNode;
}

/**
 * Shared dark-red cabinet frame with 12 top/bottom and 4 left/right round
 * bulbs. Opposite pairs light together and rotate around the perimeter.
 */
export function CabinetFrame({ children, className, ...rest }: CabinetFrameProps) {
  return (
    <div className={`pc-cabinet-frame${className ? ` ${className}` : ''}`} {...rest}>
      <div className="pc-cabinet-lights pc-cabinet-lights-top" aria-hidden="true">
        {Array.from({ length: CABINET_TOP_BULBS }, (_, index) => (
          <CabinetBulb key={`t${index}`} slot={index} />
        ))}
      </div>
      <div className="pc-cabinet-lights pc-cabinet-lights-right" aria-hidden="true">
        {Array.from({ length: CABINET_SIDE_BULBS }, (_, index) => (
          <CabinetBulb key={`r${index}`} slot={CABINET_TOP_BULBS + index} />
        ))}
      </div>
      <div className="pc-cabinet-lights pc-cabinet-lights-bottom" aria-hidden="true">
        {Array.from({ length: CABINET_TOP_BULBS }, (_, index) => (
          <CabinetBulb key={`b${index}`} slot={CABINET_TOP_BULBS - 1 - index} />
        ))}
      </div>
      <div className="pc-cabinet-lights pc-cabinet-lights-left" aria-hidden="true">
        {Array.from({ length: CABINET_SIDE_BULBS }, (_, index) => (
          <CabinetBulb
            key={`l${index}`}
            slot={CABINET_TOP_BULBS + (CABINET_SIDE_BULBS - 1 - index)}
          />
        ))}
      </div>
      {children}
    </div>
  );
}
