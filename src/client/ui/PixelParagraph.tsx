import { useEffect, useMemo, useRef, useState } from 'react';
import { PixelText } from './PixelText';
import { colorValue } from './theme';

export function breakIntoLines(text: string, maxChars = 36): string[] {
  const words = text.split(' ').filter((word) => word.length > 0);
  const lines: string[] = [];
  let currentLine = '';

  for (let i = 0; i < words.length; i++) {
    const word = words[i]!;
    const nextWord = words[i + 1];
    const wouldExceed = (currentLine + (currentLine ? ' ' : '') + word).length > maxChars;
    const hasPunctuationPair = /[.,!?]$/.test(word) && Boolean(nextWord && /^[.,!?]/.test(nextWord));

    if (!wouldExceed && !hasPunctuationPair) {
      currentLine = currentLine ? `${currentLine} ${word}` : word;
    } else {
      if (currentLine) lines.push(currentLine);
      if (word.length > maxChars) {
        // Hard-split very long words.
        let rest = word;
        while (rest.length > maxChars) {
          lines.push(rest.slice(0, maxChars));
          rest = rest.slice(maxChars);
        }
        currentLine = rest;
      } else {
        currentLine = word;
      }
    }
  }

  if (currentLine) lines.push(currentLine);
  return lines;
}

export interface PixelParagraphProps {
  text: string;
  size?: number;
  color?: string;
  align?: 'left' | 'center' | 'right';
  maxChars?: number;
  lineGap?: number;
  className?: string;
}

/**
 * Auto-wrapping pixel text block. Measures its container with ResizeObserver
 * and wraps text to the available width for the chosen glyph size, keeping
 * copy readable on narrow mobile webviews.
 */
export function PixelParagraph(props: PixelParagraphProps) {
  const { text, size = 2, color = 'white', align = 'left', maxChars, className } = props;
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const w = el.getBoundingClientRect().width;
      if (w > 0) setWidth(w);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const charsPerLine = useMemo(() => {
    if (maxChars) return maxChars;
    const available = width > 0 ? width : 300;
    const charWidth = 7 * size;
    return Math.max(6, Math.floor(available / charWidth));
  }, [maxChars, size, width]);

  const lines = useMemo(
    () => breakIntoLines(text, charsPerLine),
    [text, charsPerLine]
  );

  const gap = props.lineGap ?? (size <= 1 ? 3 : size === 2 ? 5 : 7);
  const justifyContent = align === 'center' ? 'center' : align === 'right' ? 'flex-end' : 'flex-start';

  return (
    <div
      ref={ref}
      className={className}
      style={{
        width: '100%',
        minWidth: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: justifyContent,
        gap,
      }}
    >
      {lines.map((line, i) => (
        <PixelText key={`${i}-${line}`} size={size} color={colorValue(color) ?? 'white'}>
          {line}
        </PixelText>
      ))}
    </div>
  );
}
