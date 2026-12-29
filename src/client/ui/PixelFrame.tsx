import type { CSSProperties, ReactNode } from 'react';
import { assetUrls } from './theme';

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
        backgroundImage: `url(${url})`,
        backgroundSize: '100% 100%',
        backgroundRepeat: 'no-repeat',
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
          ...props.innerStyle,
        }}
      >
        {children}
      </div>
    </div>
  );
}
