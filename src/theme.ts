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

export const dirRotation: Record<Dir, string> = {
  U: '0deg',
  R: '90deg',
  D: '180deg',
  L: '270deg',
};

export const dirName: Record<Dir, string> = { U: 'up', R: 'right', D: 'down', L: 'left' };

/**
 * A look for the tiles and the board. Each direction has its own color (the arrow shape also
 * shows direction, for colorblind players), and `names` are what players call those colors in
 * tips like "Clear 2 more yellow tiles". Classic is free; the rest come with Pro.
 */
export type TileTheme = {
  id: string;
  name: string;
  pro: boolean;
  tiles: Record<Dir, string>;
  names: Record<Dir, string>;
  /** Spinner tiles: their own color, since their direction keeps changing. */
  spin: string;
  board: string;
  cell: string;
  cellDot: string;
};

export const TILE_THEMES: TileTheme[] = [
  {
    id: 'classic',
    name: 'Classic',
    pro: false,
    tiles: { U: colors.coral, R: colors.sun, D: colors.mint, L: colors.sky },
    names: { U: 'orange', R: 'yellow', D: 'green', L: 'blue' },
    spin: colors.spin,
    board: colors.surface,
    cell: colors.cell,
    cellDot: colors.cellDot,
  },
  {
    id: 'neon',
    name: 'Neon',
    pro: true,
    tiles: { U: '#FF5C9D', R: '#FFE34D', D: '#3DF5A8', L: '#4DD8FF' },
    names: { U: 'pink', R: 'yellow', D: 'green', L: 'cyan' },
    spin: '#C99BFF',
    board: '#170F2E',
    cell: '#241A45',
    cellDot: '#3D306B',
  },
  {
    id: 'pastel',
    name: 'Pastel',
    pro: true,
    tiles: { U: '#FFAE9E', R: '#FFE09A', D: '#A9E8CC', L: '#A8C8FF' },
    names: { U: 'peach', R: 'yellow', D: 'mint', L: 'blue' },
    spin: '#DCC8FF',
    board: '#2B2542',
    cell: '#373052',
    cellDot: '#4E456C',
  },
  {
    id: 'ember',
    name: 'Ember',
    pro: true,
    tiles: { U: '#FF6A45', R: '#FFB23E', D: '#A6D85E', L: '#62C9E0' },
    names: { U: 'red', R: 'amber', D: 'lime', L: 'teal' },
    spin: '#EBA6CF',
    board: '#26160F',
    cell: '#36221A',
    cellDot: '#503429',
  },
  {
    // Okabe–Ito colors, which stay distinct for the common kinds of color blindness.
    id: 'clear',
    name: 'Clear View',
    pro: true,
    tiles: { U: '#E69F00', R: '#F0E442', D: '#2BB58A', L: '#56B4E9' },
    names: { U: 'orange', R: 'yellow', D: 'green', L: 'blue' },
    spin: '#D98BB8',
    board: '#151515',
    cell: '#242424',
    cellDot: '#3F3F3F',
  },
];

export const CLASSIC_THEME = TILE_THEMES[0];

/** The theme with this id, or Classic. Pro themes fall back to Classic without Pro. */
export function themeFor(id: string | undefined, isPro: boolean): TileTheme {
  const theme = TILE_THEMES.find((t) => t.id === id) ?? CLASSIC_THEME;
  return theme.pro && !isPro ? CLASSIC_THEME : theme;
}

/** "2 more yellow tiles", in the theme's own color names. */
export function colorTilesLeft(dir: Dir, n: number, theme: TileTheme = CLASSIC_THEME) {
  return `${n} more ${theme.names[dir]} ${n === 1 ? 'tile' : 'tiles'}`;
}

export const fonts = {
  display: 'Fredoka_700Bold',
  displaySemi: 'Fredoka_600SemiBold',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemi: 'Inter_600SemiBold',
} as const;

export const radius = { sm: 12, md: 16, lg: 24, xl: 28 } as const;
