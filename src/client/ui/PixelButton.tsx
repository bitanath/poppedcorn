import type { CSSProperties, MouseEvent, ReactNode } from 'react';
import { cva } from '../styled-system/css';
import { PixelText } from './PixelText';
import { assetUrls } from './theme';
import type { AssetName } from './theme';

const buttonStyles = cva({
  base: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
    borderWidth: '2px',
    borderStyle: 'solid',
    cursor: 'pointer',
    textDecoration: 'none',
    transition: 'transform 0.06s ease, filter 0.12s ease',
    _active: { transform: 'translateY(2px)' },
    _disabled: { opacity: '0.45', cursor: 'not-allowed' },
    _focusVisible: { outline: '2px solid #FFC857', outlineOffset: '2px' },
  },
  variants: {
    appearance: {
      primary: {
        background: '#FFC857',
        borderColor: '#FFE29A',
        boxShadow: '0 4px 0 #7a4a00',
        _hover: { filter: 'brightness(1.06)' },
        _active: { boxShadow: '0 2px 0 #7a4a00' },
      },
      media: {
        background: 'rgba(255, 213, 198, 0.14)',
        borderColor: 'rgba(255, 213, 198, 0.5)',
        boxShadow: '0 4px 0 rgba(0, 0, 0, 0.65)',
        _hover: { background: 'rgba(255, 213, 198, 0.24)' },
        _active: { boxShadow: '0 2px 0 rgba(0, 0, 0, 0.65)' },
      },
      secondary: {
        background: '#7193FF',
        borderColor: '#B8C9FF',
        boxShadow: '0 4px 0 #33478F',
        _hover: { filter: 'brightness(1.06)' },
        _active: { boxShadow: '0 2px 0 #33478F' },
      },
      destructive: {
        background: '#8B2020',
        borderColor: '#FF8A8A',
        boxShadow: '0 4px 0 #3d0a0a',
        _hover: { filter: 'brightness(1.08)' },
        _active: { boxShadow: '0 2px 0 #3d0a0a' },
      },
      ghost: {
        background: 'transparent',
        borderColor: 'rgba(255, 213, 198, 0.22)',
        _hover: { borderColor: 'rgba(255, 213, 198, 0.5)', background: 'rgba(255, 213, 198, 0.08)' },
      },
    },
    size: {
      sm: { paddingInline: '10px', paddingBlock: '7px', minHeight: '36px' },
      md: { paddingInline: '14px', paddingBlock: '9px', minHeight: '42px' },
      lg: { paddingInline: '18px', paddingBlock: '11px', minHeight: '50px' },
    },
    fullWidth: {
      true: { width: '100%' },
    },
  },
  defaultVariants: {
    appearance: 'primary',
    size: 'md',
  },
});

export type PixelButtonAppearance = 'primary' | 'media' | 'secondary' | 'destructive' | 'ghost';
export type PixelButtonSize = 'sm' | 'md' | 'lg';

const LABEL_COLORS: Record<PixelButtonAppearance, string> = {
  primary: '#2a1500',
  media: '#FFD5C6',
  secondary: '#0b1030',
  destructive: '#ffffff',
  ghost: '#FFD5C6',
};

export interface PixelButtonProps {
  children: string;
  onPress?: (event: MouseEvent<HTMLButtonElement>) => void;
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
  appearance?: PixelButtonAppearance;
  size?: PixelButtonSize;
  icon?: AssetName;
  iconAfter?: AssetName;
  disabled?: boolean;
  fullWidth?: boolean;
  type?: 'button' | 'submit';
  className?: string;
  style?: CSSProperties;
  title?: string | undefined;
  ariaLabel?: string;
  trailing?: ReactNode;
}

export function PixelButton(props: PixelButtonProps) {
  const {
    children,
    onPress,
    onClick,
    appearance = 'primary',
    size = 'md',
    icon,
    iconAfter,
    disabled = false,
    fullWidth = false,
    type = 'button',
  } = props;
  const textSize = size === 'lg' ? 3 : 2;
  const iconSize = size === 'lg' ? 22 : 16;

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (disabled) return;
    (onPress ?? onClick)?.(event);
  };

  const iconEl = (name: AssetName | undefined) =>
    name ? (
      <img
        src={assetUrls[name]}
        alt=""
        draggable={false}
        style={{
          width: iconSize,
          height: iconSize,
          objectFit: 'contain',
          imageRendering: 'pixelated',
          display: 'block',
          flexShrink: 0,
        }}
      />
    ) : null;

  return (
    <button
      type={type}
      title={props.title}
      aria-label={props.ariaLabel ?? children}
      disabled={disabled}
      onClick={handleClick}
      className={buttonStyles({ appearance, size, fullWidth })}
      style={props.style}
    >
      {iconEl(icon)}
      <PixelText size={textSize} color={LABEL_COLORS[appearance]} style={{ pointerEvents: 'none' }}>
        {children}
      </PixelText>
      {iconEl(iconAfter)}
      {props.trailing}
    </button>
  );
}

/** Bare pixel-text button/link (no box) for inline secondary actions. */
export function PixelLink(props: {
  children: string;
  onPress: () => void;
  size?: number;
  color?: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={props.onPress}
      className={props.className}
      style={{
        appearance: 'none',
        background: 'none',
        border: 'none',
        padding: '6px 4px',
        cursor: 'pointer',
        textDecoration: 'underline',
        minHeight: '32px',
      }}
    >
      <PixelText size={props.size ?? 1} color={props.color ?? '#FFC857'}>
        {props.children}
      </PixelText>
    </button>
  );
}
