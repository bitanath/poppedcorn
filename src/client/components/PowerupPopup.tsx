import type { CSSProperties } from 'react';
import { Sunburst } from '../ui';

interface PowerupPopupProps {
  kernelUrl: string;
  popcornUrl: string;
  kind: 'hint' | 'time';
}

const PARTICLE_ANGLES = [0, 40, 80, 120, 160, 200, 240, 280, 320];

export function PowerupPopup({ kernelUrl, popcornUrl, kind }: PowerupPopupProps) {
  return (
    <div className="pc-powerup-overlay" aria-hidden="true">
      <div style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
        <Sunburst size="190%" duration={kind === 'hint' ? 14 : 9} opacity={0.95} />
      </div>
      <div className="pc-powerup-vignette" />
      <div className="pc-powerup-stage">
        <img src={kernelUrl} alt="" className="pc-pop-kernel" draggable={false} />
        <img src={popcornUrl} alt="" className="pc-pop-corn" draggable={false} />
        {PARTICLE_ANGLES.map((angle, i) => {
          const rad = (angle * Math.PI) / 180;
          const dist = 90 + (i % 3) * 34;
          const vars = {
            '--dx': `${Math.cos(rad) * dist}px`,
            '--dy': `${Math.sin(rad) * dist}px`,
            '--rot': `${angle}deg`,
          } as CSSProperties;
          return (
            <img
              key={angle}
              src={popcornUrl}
              alt=""
              className="pc-pop-particle"
              draggable={false}
              style={{ ...vars, animationDelay: `${0.32 + (i % 4) * 0.04}s` }}
            />
          );
        })}
      </div>
    </div>
  );
}
