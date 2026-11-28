export const LEVELS_PER_CHAPTER = 30;

/** Placeholder chapter names; rename freely. */
const NAMES = ['First Moves', 'Rush Hour', 'Gridlock', 'Night Shift', 'Overpass', 'Downtown'];

export function chapterFor(levelNumber: number) {
  const index = Math.floor((levelNumber - 1) / LEVELS_PER_CHAPTER);
  const first = index * LEVELS_PER_CHAPTER + 1;
  return {
    number: index + 1,
    name: NAMES[index % NAMES.length],
    first,
    last: first + LEVELS_PER_CHAPTER - 1,
  };
}
