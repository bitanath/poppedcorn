import { useLayoutEffect, useMemo, useRef, useState } from 'react';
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

interface FrameBulbPosition {
  xPct: number;
  yPct: number;
  slot: number;
}

const FRAME_DEFAULT_ASPECT = 840 / 1600;
const FRAME_BORDER_RATIO = 0.045;
const FRAME_BULB_INSET = FRAME_BORDER_RATIO / 2;
const FRAME_BULB_RADIUS = 0.05 - FRAME_BULB_INSET;
const FRAME_BULB_COUNT = 32;
const FRAME_BULB_HALF = FRAME_BULB_COUNT / 2;

/** 32 cabinet-style bulbs centered on the uniform border band. */
function buildFrameBulbs(aspect: number): FrameBulbPosition[] {
  const inset = FRAME_BULB_INSET;
  const radius = FRAME_BULB_RADIUS;
  const width = 1 - inset * 2;
  const height = aspect - inset * 2;
  const topLen = Math.max(0, width - radius * 2);
  const sideLen = Math.max(0, height - radius * 2);
  const arcLen = (Math.PI * radius) / 2;
  const totalLen = topLen * 2 + sideLen * 2 + arcLen * 4;

  const pointAt = (distance: number): { x: number; y: number } => {
    let d = ((distance % totalLen) + totalLen) % totalLen;
    if (d <= topLen) return { x: inset + radius + d, y: inset };
    d -= topLen;
    if (d <= arcLen) {
      const angle = -Math.PI / 2 + (d / arcLen) * (Math.PI / 2);
      return {
        x: 1 - inset - radius + Math.cos(angle) * radius,
        y: inset + radius + Math.sin(angle) * radius,
      };
    }
    d -= arcLen;
    if (d <= sideLen) return { x: 1 - inset, y: inset + radius + d };
    d -= sideLen;
    if (d <= arcLen) {
      const angle = (d / arcLen) * (Math.PI / 2);
      return {
        x: 1 - inset - radius + Math.cos(angle) * radius,
        y: aspect - inset - radius + Math.sin(angle) * radius,
      };
    }
    d -= arcLen;
    if (d <= topLen) return { x: 1 - inset - radius - d, y: aspect - inset };
    d -= topLen;
    if (d <= arcLen) {
      const angle = Math.PI / 2 + (d / arcLen) * (Math.PI / 2);
      return {
        x: inset + radius + Math.cos(angle) * radius,
        y: aspect - inset - radius + Math.sin(angle) * radius,
      };
    }
    d -= arcLen;
    if (d <= sideLen) return { x: inset, y: aspect - inset - radius - d };
    d -= sideLen;
    const angle = Math.PI + (d / arcLen) * (Math.PI / 2);
    return {
      x: inset + radius + Math.cos(angle) * radius,
      y: inset + radius + Math.sin(angle) * radius,
    };
  };

  return Array.from({ length: FRAME_BULB_COUNT }, (_, index) => {
    const point = pointAt(((index + 0.5) / FRAME_BULB_COUNT) * totalLen);
    return {
      xPct: point.x * 100,
      yPct: (point.y / aspect) * 100,
      slot: index % FRAME_BULB_HALF,
    };
  });
}

/**
 * Retro marquee frame drawn entirely in CSS: rounded red frame with a uniform
 * border, white inner screen, and round cabinet bulbs centered on the border.
 */
export function PixelFrame(props: PixelFrameProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [frameSize, setFrameSize] = useState({
    width: 0,
    aspect: FRAME_DEFAULT_ASPECT,
  });

  useLayoutEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const aspect = rect.height / rect.width;
      setFrameSize((prev) =>
        Math.abs(prev.width - rect.width) < 0.5 && Math.abs(prev.aspect - aspect) < 0.001
          ? prev
          : { width: rect.width, aspect }
      );
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const bulbs = useMemo(() => buildFrameBulbs(frameSize.aspect), [frameSize.aspect]);
  const border = frameSize.width > 0 ? frameSize.width * FRAME_BORDER_RATIO : 12;
  const outerRadius = frameSize.width > 0 ? frameSize.width * 0.05 : 15;
  const innerRadius = Math.max(2, outerRadius - border * 0.6);

  return (
    <div
      ref={frameRef}
      className={`pc-pixel-frame${props.className ? ` ${props.className}` : ''}`}
      style={{
        position: 'relative',
        width: props.width ?? '100%',
        maxWidth: props.maxWidth ?? '100%',
        aspectRatio: '1600 / 840',
        borderRadius: outerRadius,
        ...props.style,
      }}
    >
      <div className="pc-pixel-frame-lights" aria-hidden="true">
        {bulbs.map((bulb, index) => (
          <CabinetBulb
            key={index}
            slot={bulb.slot}
            style={{
              position: 'absolute',
              left: `calc(${bulb.xPct}% - 3px)`,
              top: `calc(${bulb.yPct}% - 3px)`,
            }}
          />
        ))}
      </div>
      <div
        style={{
          position: 'absolute',
          top: border,
          bottom: border,
          left: border,
          right: border,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
          padding: '4px 6px',
          background: '#fefefd',
          borderRadius: innerRadius,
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

function CabinetBulb({ slot, style }: { slot: number; style?: CSSProperties }) {
  return (
    <span
      className="pc-cabinet-bulb"
      style={{
        animationDelay: `-${(slot * CABINET_STEP_SECONDS).toFixed(2)}s`,
        animationDuration: `${CABINET_CYCLE_SECONDS.toFixed(2)}s`,
        ...style,
      }}
    />
  );
}

interface CurvedBulbPosition {
  xPct: number;
  yPct: number;
  slot: number;
}

const ROUNDED_FRAME_ASPECT = 0.331;
const ROUNDED_FRAME_RADIUS = 0.42;
const CURVED_BULB_INSET = 0.012;
const CURVED_BULB_COUNT = 32;

function buildCurvedBulbs(): CurvedBulbPosition[] {
  const aspect = ROUNDED_FRAME_ASPECT;
  const inset = CURVED_BULB_INSET;
  const radius = ROUNDED_FRAME_RADIUS * aspect - inset;
  const width = 1 - inset * 2;
  const height = aspect - inset * 2;
  const topLen = Math.max(0, width - radius * 2);
  const sideLen = Math.max(0, height - radius * 2);
  const arcLen = (Math.PI * radius) / 2;
  const totalLen = topLen * 2 + sideLen * 2 + arcLen * 4;
  const half = CURVED_BULB_COUNT / 2;

  const pointAt = (distance: number): { x: number; y: number } => {
    let d = ((distance % totalLen) + totalLen) % totalLen;
    if (d <= topLen) return { x: inset + radius + d, y: inset };
    d -= topLen;
    if (d <= arcLen) {
      const angle = -Math.PI / 2 + (d / arcLen) * (Math.PI / 2);
      return {
        x: 1 - inset - radius + Math.cos(angle) * radius,
        y: inset + radius + Math.sin(angle) * radius,
      };
    }
    d -= arcLen;
    if (d <= sideLen) return { x: 1 - inset, y: inset + radius + d };
    d -= sideLen;
    if (d <= arcLen) {
      const angle = (d / arcLen) * (Math.PI / 2);
      return {
        x: 1 - inset - radius + Math.cos(angle) * radius,
        y: aspect - inset - radius + Math.sin(angle) * radius,
      };
    }
    d -= arcLen;
    if (d <= topLen) return { x: 1 - inset - radius - d, y: aspect - inset };
    d -= topLen;
    if (d <= arcLen) {
      const angle = Math.PI / 2 + (d / arcLen) * (Math.PI / 2);
      return {
        x: inset + radius + Math.cos(angle) * radius,
        y: aspect - inset - radius + Math.sin(angle) * radius,
      };
    }
    d -= arcLen;
    if (d <= sideLen) return { x: inset, y: aspect - inset - radius - d };
    d -= sideLen;
    const angle = Math.PI + (d / arcLen) * (Math.PI / 2);
    return {
      x: inset + radius + Math.cos(angle) * radius,
      y: inset + radius + Math.sin(angle) * radius,
    };
  };

  return Array.from({ length: CURVED_BULB_COUNT }, (_, index) => {
    const point = pointAt(((index + 0.5) / CURVED_BULB_COUNT) * totalLen);
    return {
      xPct: point.x * 100,
      yPct: (point.y / aspect) * 100,
      slot: index % half,
    };
  });
}

const CURVED_BULBS = buildCurvedBulbs();

export interface CabinetFrameProps extends HTMLAttributes<HTMLDivElement> {
  children?: ReactNode;
  curvedLights?: boolean;
}

export function CabinetFrame({
  children,
  className,
  curvedLights = false,
  ...rest
}: CabinetFrameProps) {
  return (
    <div className={`pc-cabinet-frame${className ? ` ${className}` : ''}`} {...rest}>
      {curvedLights ? (
        <div className="pc-cabinet-lights-curved" aria-hidden="true">
          {CURVED_BULBS.map((bulb, index) => (
            <CabinetBulb
              key={index}
              slot={bulb.slot}
              style={{
                left: `calc(${bulb.xPct}% - 3px)`,
                top: `calc(${bulb.yPct}% - 3px)`,
              }}
            />
          ))}
        </div>
      ) : (
        <>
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
        </>
      )}
      {children}
    </div>
  );
}
