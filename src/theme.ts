import type { Dir } from '@/game/engine';

/** Fuselock's palette, matching the design canvas. */
export const colors = {
  ground: '#12172E',
  surface: '#1C2342',
  cell: '#232B4F',
  cellDot: '#343E6B',
  text: '#F4F1EA',
  muted: '#A9B0CF',
  locked: '#6E78A8',
  ink: '#141A33',
  coral: '#FF7A5C',
  sun: '#FFC845',
  mint: '#3FD8A6',
  sky: '#69B4FF',
  /** Spinner tiles: their own color, since their direction keeps changing. */
  spin: '#B9A4FF',
  scrim: 'rgba(10, 13, 28, 0.86)',
} as const;

/** One color per direction; the arrow shape also shows direction for colorblind players. */
export const dirColor: Record<Dir, string> = {
  U: colors.coral,
  R: colors.sun,
  D: colors.mint,
  L: colors.sky,
};

export const dirRotation: Record<Dir, string> = {
  U: '0deg',
  R: '90deg',
  D: '180deg',
  L: '270deg',
};

export const dirName: Record<Dir, string> = { U: 'up', R: 'right', D: 'down', L: 'left' };

/** What players call each tile color, e.g. for "Clear 2 more yellow tiles". */
export const dirColorName: Record<Dir, string> = { U: 'orange', R: 'yellow', D: 'green', L: 'blue' };

/** "2 more yellow tiles" */
export function colorTilesLeft(dir: Dir, n: number) {
  return `${n} more ${dirColorName[dir]} ${n === 1 ? 'tile' : 'tiles'}`;
}

export const fonts = {
  display: 'Fredoka_700Bold',
  displaySemi: 'Fredoka_600SemiBold',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemi: 'Inter_600SemiBold',
} as const;

export const radius = { sm: 12, md: 16, lg: 24, xl: 28 } as const;
