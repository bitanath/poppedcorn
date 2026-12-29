import { defineConfig } from '@pandacss/dev';

export default defineConfig({
  preflight: true,
  jsxFramework: 'react',
  outdir: 'src/client/styled-system',
  include: ['./src/client/**/*.{ts,tsx}'],
  exclude: [],
  presets: ['@pandacss/preset-base', '@pandacss/preset-panda'],
  theme: {
    extend: {
      tokens: {
        colors: {
          maroon: { value: '#570606' },
          maroonDeep: { value: '#2a0303' },
          maroonLight: { value: '#6e0b0b' },
          cream: { value: '#FFD5C6' },
          creamDim: { value: '#e2b3a4' },
          orange: { value: '#ff4500' },
          blue: { value: '#7193FF' },
          gold: { value: '#FFC857' },
          goldDeep: { value: '#E0A020' },
          green: { value: '#4ade80' },
          danger: { value: '#ff5d5d' },
          panel: { value: 'rgba(0, 0, 0, 0.42)' },
          panelLight: { value: 'rgba(0, 0, 0, 0.22)' },
          panelDark: { value: 'rgba(0, 0, 0, 0.55)' },
          rowEven: { value: 'rgba(0, 0, 0, 0.53)' },
          rowOdd: { value: 'rgba(0, 0, 0, 0.13)' },
        },
        spacing: {
          none: { value: '0' },
          xsmall: { value: '4px' },
          small: { value: '8px' },
          medium: { value: '12px' },
          large: { value: '16px' },
          xlarge: { value: '24px' },
          xxlarge: { value: '32px' },
          huge: { value: '48px' },
        },
        radii: {
          none: { value: '0' },
        },
        shadows: {
          pixel: { value: '0 4px 0 rgba(0, 0, 0, 0.65)' },
          pixelSm: { value: '0 2px 0 rgba(0, 0, 0, 0.65)' },
          pixelGold: { value: '0 4px 0 #7a4a00' },
          pixelInset: { value: 'inset 0 0 0 2px rgba(0, 0, 0, 0.35)' },
        },
        borders: {
          pixel: { value: '2px solid rgba(255, 213, 198, 0.22)' },
          pixelDark: { value: '2px solid rgba(0, 0, 0, 0.55)' },
          pixelGold: { value: '2px solid #FFC857' },
        },
        fonts: {
          mono: { value: "ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace" },
        },
      },
      keyframes: {
        shake: {
          '0%, 100%': { transform: 'translateX(0)' },
          '30%': { transform: 'translateX(-4px)' },
          '70%': { transform: 'translateX(4px)' },
        },
        pulse: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.45' },
        },
        bob: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-8px)' },
        },
        toastIn: {
          from: { opacity: '0', transform: 'translate(-50%, 8px)' },
          to: { opacity: '1', transform: 'translate(-50%, 0)' },
        },
      },
    },
  },
  globalCss: {
    'html, body': {
      margin: '0',
      padding: '0',
      minHeight: '100%',
    },
    'html, body, #root': {
      minHeight: '100%',
    },
    body: {
      background: '#2a0303',
      color: '#FFD5C6',
      fontFamily: 'mono',
      WebkitFontSmoothing: 'antialiased',
      WebkitTapHighlightColor: 'transparent',
      overflowX: 'hidden',
    },
    '*, *::before, *::after': {
      boxSizing: 'border-box',
    },
    button: {
      fontFamily: 'inherit',
    },
  },
});
