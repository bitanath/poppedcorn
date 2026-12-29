import type { CSSProperties, ReactNode } from 'react';
import { colorValue, space } from './theme';
import type { Space } from './theme';

type AlignToken = string;

function horizontal(token: string | undefined): CSSProperties['justifyContent'] | undefined {
  switch (token) {
    case 'left':
    case 'start':
      return 'flex-start';
    case 'center':
      return 'center';
    case 'right':
    case 'end':
      return 'flex-end';
    case 'stretch':
      return 'stretch';
    default:
      return undefined;
  }
}

function vertical(token: string | undefined): CSSProperties['alignItems'] | undefined {
  switch (token) {
    case 'top':
    case 'start':
      return 'flex-start';
    case 'center':
    case 'middle':
      return 'center';
    case 'bottom':
    case 'end':
      return 'flex-end';
    case 'stretch':
      return 'stretch';
    default:
      return undefined;
  }
}

function parseAlignment(
  direction: 'row' | 'column',
  alignment: AlignToken | undefined
): Pick<CSSProperties, 'justifyContent' | 'alignItems'> {
  if (!alignment) return {};
  const parts = alignment.trim().split(/\s+/);
  const first = parts[0];
  const second = parts[1] ?? parts[0];
  const h = horizontal(first);
  const v = vertical(second) ?? horizontal(second);
  // Blocks convention: first token is horizontal, second is vertical.
  if (direction === 'row') {
    return {
      justifyContent: h ?? 'flex-start',
      alignItems: v ?? 'center',
    };
  }
  return {
    justifyContent: v ?? 'flex-start',
    alignItems: h ?? 'center',
  };
}

export interface StackProps {
  children?: ReactNode;
  gap?: Space;
  padding?: Space;
  paddingX?: Space;
  paddingY?: Space;
  paddingTop?: Space;
  paddingBottom?: Space;
  paddingLeft?: Space;
  paddingRight?: Space;
  alignment?: AlignToken;
  align?: CSSProperties['alignItems'];
  justify?: CSSProperties['justifyContent'];
  wrap?: boolean;
  width?: number | string;
  height?: number | string;
  minWidth?: number | string;
  maxWidth?: number | string;
  minHeight?: number | string;
  maxHeight?: number | string;
  flex?: number | string;
  flexGrow?: number;
  flexShrink?: number;
  backgroundColor?: string;
  color?: string;
  border?: string;
  borderBottom?: string;
  borderTop?: string;
  cornerRadius?: number | string;
  overflow?: CSSProperties['overflow'];
  position?: CSSProperties['position'];
  className?: string;
  style?: CSSProperties;
  onClick?: () => void;
  grow?: boolean;
  fullWidth?: boolean;
  id?: string;
}

interface InternalStackProps extends StackProps {
  direction: 'row' | 'column';
}

function StackBase({ direction, ...props }: InternalStackProps) {
  const alignmentStyles = parseAlignment(direction, props.alignment);
  const resolvedGap = space(props.gap);

  const style: CSSProperties = {
    display: 'flex',
    flexDirection: direction,
    gap: resolvedGap,
    ...alignmentStyles,
    alignItems: props.align ?? alignmentStyles.alignItems,
    justifyContent: props.justify ?? alignmentStyles.justifyContent,
    flexWrap: props.wrap ? 'wrap' : undefined,
    padding: space(props.padding),
    paddingLeft: space(props.paddingLeft ?? props.paddingX),
    paddingRight: space(props.paddingRight ?? props.paddingX),
    paddingTop: space(props.paddingTop ?? props.paddingY),
    paddingBottom: space(props.paddingBottom ?? props.paddingY),
    width: props.fullWidth ? '100%' : props.width,
    height: props.height,
    minWidth: props.minWidth,
    maxWidth: props.maxWidth,
    minHeight: props.minHeight,
    maxHeight: props.maxHeight,
    flex: props.grow ? 1 : props.flex,
    flexGrow: props.flexGrow,
    flexShrink: props.flexShrink,
    backgroundColor: colorValue(props.backgroundColor),
    color: colorValue(props.color),
    border: props.border,
    borderBottom: props.borderBottom,
    borderTop: props.borderTop,
    borderRadius: props.cornerRadius,
    overflow: props.overflow,
    position: props.position,
    ...props.style,
  };

  return (
    <div id={props.id} className={props.className} style={style} onClick={props.onClick}>
      {props.children}
    </div>
  );
}

export function VStack(props: StackProps) {
  return <StackBase direction="column" {...props} />;
}

export function HStack(props: StackProps) {
  return <StackBase direction="row" {...props} />;
}

export interface ZStackProps {
  children?: ReactNode;
  alignment?: AlignToken;
  width?: number | string;
  height?: number | string;
  minHeight?: number | string;
  maxWidth?: number | string;
  padding?: Space;
  backgroundColor?: string;
  border?: string;
  className?: string;
  style?: CSSProperties;
  onClick?: () => void;
}

export function ZStack(props: ZStackProps) {
  const parts = (props.alignment ?? 'center middle').trim().split(/\s+/);
  const hToken = horizontal(parts[0]) ?? 'center';
  const vToken = vertical(parts[1] ?? parts[0]) ?? 'center';
  const style: CSSProperties = {
    display: 'grid',
    gridTemplateColumns: '1fr',
    gridTemplateRows: '1fr',
    justifyItems: hToken === 'stretch' ? 'stretch' : hToken,
    alignItems: vToken === 'stretch' ? 'stretch' : vToken,
    width: props.width,
    height: props.height,
    minHeight: props.minHeight,
    maxWidth: props.maxWidth,
    padding: space(props.padding),
    backgroundColor: colorValue(props.backgroundColor),
    border: props.border,
    overflow: 'hidden',
    position: 'relative',
    ...props.style,
  };

  return (
    <div className={props.className} style={style} onClick={props.onClick}>
      {Array.isArray(props.children)
        ? props.children.map((child, i) => (
            <div
              key={i}
              style={{
                gridArea: '1 / 1',
                minWidth: 0,
                minHeight: 0,
                display: 'flex',
                alignItems: 'inherit',
                justifyContent: 'inherit',
                width: '100%',
                height: '100%',
              }}
            >
              <div
                style={{
                  margin: 'auto',
                  display: 'flex',
                  alignItems: vToken === 'stretch' ? 'stretch' : 'center',
                  justifyContent: hToken === 'stretch' ? 'stretch' : 'center',
                  width: hToken === 'stretch' ? '100%' : undefined,
                  height: vToken === 'stretch' ? '100%' : undefined,
                }}
              >
                {child}
              </div>
            </div>
          ))
        : props.children}
    </div>
  );
}

export interface SpacerProps {
  size?: Space;
  width?: number | string;
  height?: number | string;
  flex?: number;
}

export function Spacer({ size, width, height, flex }: SpacerProps) {
  const fixedWidth = width ?? (size !== undefined ? space(size) : undefined);
  const fixedHeight = height ?? (size !== undefined ? space(size) : undefined);
  const fixed = fixedWidth !== undefined || fixedHeight !== undefined;
  return (
    <div
      style={{
        flex: fixed ? '0 0 auto' : (flex ?? 1),
        width: fixedWidth,
        height: fixedHeight,
        flexShrink: fixed ? 0 : 1,
        minWidth: fixed ? undefined : 0,
        minHeight: fixed ? undefined : 0,
      }}
    />
  );
}
