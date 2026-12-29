import type { CSSProperties, ReactNode } from 'react';
import { Sunburst } from './Sunburst';
import { assetUrls, space } from './theme';
import type { Space } from './theme';

export interface ScreenProps {
  children: ReactNode;
  celebrate?: boolean;
  gap?: Space;
  padding?: Space;
  contentStyle?: CSSProperties;
  className?: string;
}

/** Full-bleed retro screen: starburst backdrop, optional celebration FX, centered column. */
export function Screen({
  children,
  celebrate = false,
  gap = 'medium',
  padding = 'medium',
  contentStyle,
  className,
}: ScreenProps) {
  const rawPad = space(padding);
  const basePad = typeof rawPad === 'number' ? rawPad : 12;
  const pad = `clamp(${basePad}px, 3vw, ${basePad + 4}px)`;
  return (
    <div
      className={className}
      style={{
        position: 'relative',
        minHeight: '100dvh',
        width: '100%',
        background: '#2a0303',
        overflow: 'hidden',
        display: 'flex',
        justifyContent: 'center',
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
          opacity: celebrate ? 0.5 : 0.55,
          pointerEvents: 'none',
        }}
      />
      {celebrate ? (
        <>
          <Sunburst size="190%" duration={24} opacity={0.8} />
          <img
            src={assetUrls.confetti}
            alt=""
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              opacity: 0.5,
              imageRendering: 'pixelated',
              pointerEvents: 'none',
            }}
          />
        </>
      ) : null}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          background: 'linear-gradient(180deg, rgba(42,3,3,0.18), rgba(42,3,3,0.72))',
          pointerEvents: 'none',
        }}
      />
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage:
            'repeating-linear-gradient(0deg, rgba(0,0,0,0.16) 0, rgba(0,0,0,0.16) 1px, transparent 1px, transparent 3px)',
          pointerEvents: 'none',
          opacity: 0.45,
        }}
      />
      <div
        style={{
          position: 'relative',
          zIndex: 1,
          width: '100%',
          maxWidth: '560px',
          padding: `${pad} ${pad} calc(20px + env(safe-area-inset-bottom))`,
          display: 'flex',
          flexDirection: 'column',
          gap: space(gap),
          minHeight: '100dvh',
          ...contentStyle,
        }}
      >
        {children}
      </div>
    </div>
  );
}
