import type { CSSProperties, ReactNode } from 'react';
import { cva, cx } from '../styled-system/css';

const panelStyles = cva({
  base: {
    borderWidth: '2px',
    borderStyle: 'solid',
    borderColor: 'rgba(255, 213, 198, 0.22)',
    boxShadow: '0 4px 0 rgba(0, 0, 0, 0.65)',
    position: 'relative',
  },
  variants: {
    tone: {
      dark: { background: 'rgba(0, 0, 0, 0.42)' },
      darker: { background: 'rgba(0, 0, 0, 0.62)' },
      light: { background: 'rgba(255, 213, 198, 0.12)' },
      gold: { background: 'rgba(255, 200, 87, 0.13)', borderColor: 'rgba(255, 200, 87, 0.55)' },
    },
    padding: {
      none: { padding: '0' },
      small: { padding: '8px' },
      medium: { padding: '12px' },
      large: { padding: '16px' },
    },
  },
  defaultVariants: {
    tone: 'dark',
    padding: 'medium',
  },
});

export interface PixelPanelProps {
  children?: ReactNode;
  tone?: 'dark' | 'darker' | 'light' | 'gold';
  padding?: 'none' | 'small' | 'medium' | 'large';
  className?: string;
  style?: CSSProperties;
  onClick?: () => void;
  width?: number | string;
  maxWidth?: number | string;
  fullWidth?: boolean;
}

export function PixelPanel(props: PixelPanelProps) {
  return (
    <div
      onClick={props.onClick}
      className={cx(
        panelStyles({ tone: props.tone, padding: props.padding }),
        props.className
      )}
      style={{
        width: props.fullWidth ? '100%' : props.width,
        maxWidth: props.maxWidth,
        ...props.style,
      }}
    >
      {props.children}
    </div>
  );
}
