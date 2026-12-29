import type { CSSProperties } from 'react';
import { assetUrls } from './theme';
import type { AssetName } from './theme';

export interface PixelImageProps {
  asset?: AssetName;
  src?: string;
  alt?: string;
  width?: number | string;
  height?: number | string;
  objectFit?: CSSProperties['objectFit'];
  pixelated?: boolean;
  className?: string;
  style?: CSSProperties;
  onClick?: () => void;
  draggable?: boolean;
}

export function PixelImage(props: PixelImageProps) {
  const { asset, src, alt = '', width, height, objectFit = 'contain', pixelated = true } = props;
  const url = src ?? (asset ? assetUrls[asset] : '');
  return (
    <img
      src={url}
      alt={alt}
      draggable={props.draggable ?? false}
      className={props.className}
      onClick={props.onClick}
      style={{
        width,
        height,
        maxWidth: '100%',
        objectFit,
        imageRendering: pixelated ? 'pixelated' : undefined,
        display: 'block',
        userSelect: 'none',
        ...props.style,
      }}
    />
  );
}

export interface PixelIconProps {
  asset?: AssetName;
  src?: string;
  size?: number;
  alt?: string;
  className?: string;
  style?: CSSProperties;
}

export function PixelIcon({ asset, src, size = 18, alt = '', className, style }: PixelIconProps) {
  return (
    <img
      src={src ?? (asset ? assetUrls[asset] : '')}
      alt={alt}
      draggable={false}
      className={className}
      style={{
        width: size,
        height: size,
        objectFit: 'contain',
        imageRendering: 'pixelated',
        display: 'block',
        flexShrink: 0,
        ...style,
      }}
    />
  );
}
