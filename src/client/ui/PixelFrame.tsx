import type { CSSProperties, ReactNode } from 'react';
import { assetUrls } from './theme';

// Warm the animated frame image as soon as the bundle loads.
if (typeof window !== 'undefined') {
  const preload = new Image();
  preload.src = assetUrls.frameAnim;
}

export interface PixelFrameProps {
  children?: ReactNode;
  animated?: boolean;
  maxWidth?: number | string;
  width?: number | string;
  className?: string;
  style?: CSSProperties;
  innerStyle?: CSSProperties;
}

/**
 * The classic Popped Corn marquee frame (pixelit.png / pixelitanime.gif).
 * Renders children inside the white screen area of the frame.
 */
export function PixelFrame(props: PixelFrameProps) {
  const { children, animated = false } = props;
  const url = animated ? assetUrls.frameAnim : assetUrls.frame;
  return (
    <div
      className={props.className}
      style={{
        position: 'relative',
        width: props.width ?? '100%',
        maxWidth: props.maxWidth ?? '100%',
        aspectRatio: '1600 / 840',
        // GIF on top; simple CSS red frame behind it while the GIF loads.
        backgroundImage: `url(${url}), linear-gradient(180deg, #c81e1e 0%, #7a1010 100%)`,
        backgroundSize: '100% 100%, 91% 91%',
        backgroundPosition: 'center, center',
        backgroundRepeat: 'no-repeat, no-repeat',
        imageRendering: 'pixelated',
        ...props.style,
      }}
    >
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
          ...props.innerStyle,
        }}
      >
        {children}
      </div>
    </div>
  );
}
