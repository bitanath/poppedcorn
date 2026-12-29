export const palette = {
  maroon: '#570606',
  maroonDeep: '#2a0303',
  maroonLight: '#6e0b0b',
  cream: '#FFD5C6',
  creamDim: '#e2b3a4',
  orange: '#ff4500',
  blue: '#7193FF',
  gold: '#FFC857',
  goldDeep: '#E0A020',
  green: '#4ade80',
  danger: '#ff5d5d',
  white: '#ffffff',
  black: '#000000',
} as const;

export type PaletteKey = keyof typeof palette;

export const SPACING = {
  none: 0,
  xsmall: 4,
  small: 8,
  medium: 12,
  large: 16,
  xlarge: 24,
  xxlarge: 32,
  huge: 48,
} as const;

export type SpaceToken = keyof typeof SPACING;
export type Space = SpaceToken | number | string;

export function space(value?: Space): number | string | undefined {
  if (value === undefined) return undefined;
  if (typeof value === 'number') return value;
  if (value in SPACING) return SPACING[value as SpaceToken];
  return value;
}

export function colorValue(value?: string): string | undefined {
  if (!value) return undefined;
  if (value in palette) return palette[value as PaletteKey];
  return value;
}

export const assetUrls = {
  logo: '/logo.png',
  logoNoText: '/logo_no_text.png',
  logoNoFace: '/logo_no_face.png',
  starburst: '/starburst.jpg',
  popcorn: '/popcorntime.gif',
  bulb: '/lightbulb.gif',
  croppedBulb: '/croppedbulb.gif',
  mcg: '/mcg.gif',
  goldTrophy: '/gold_trophy.png',
  silverTrophy: '/silver_trophy.png',
  bronzeTrophy: '/bronze_trophy.png',
  frame: '/pixelit.png',
  frameAnim: '/pixelitanime.gif',
  confetti: '/confetti.gif',
} as const;

export type AssetName = keyof typeof assetUrls;
