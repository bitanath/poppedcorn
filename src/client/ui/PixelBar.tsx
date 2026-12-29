import { css } from '../styled-system/css';

const trackClass = css({
  position: 'relative',
  width: '100%',
  background: 'rgba(255, 213, 198, 0.14)',
  border: '2px solid rgba(0, 0, 0, 0.45)',
  overflow: 'hidden',
});

const fillClass = css({
  height: '100%',
  transition: 'width 0.2s linear',
});

const segmentsClass = css({
  position: 'absolute',
  inset: '0',
  backgroundImage:
    'repeating-linear-gradient(to right, transparent 0, transparent 8px, rgba(0, 0, 0, 0.35) 8px, rgba(0, 0, 0, 0.35) 10px)',
  pointerEvents: 'none',
});

const COLORS: Record<string, string> = {
  gold: 'linear-gradient(90deg, #FFC857, #ff9d3c)',
  green: '#4ade80',
  danger: 'linear-gradient(90deg, #ff5d5d, #d93900)',
  blue: '#7193FF',
  cream: '#FFD5C6',
};

export interface PixelBarProps {
  value: number;
  color?: keyof typeof COLORS;
  height?: number;
  className?: string;
}

export function PixelBar({ value, color = 'gold', height = 10, className }: PixelBarProps) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div className={`${trackClass} ${className ?? ''}`} style={{ height }}>
      <div
        className={fillClass}
        style={{ width: `${clamped}%`, background: COLORS[color] ?? COLORS.gold }}
      />
      <div className={segmentsClass} />
    </div>
  );
}
