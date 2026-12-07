export const LEVELS_PER_CHAPTER = 30;

/**
 * One name per chapter of 30 levels, matched to what each chapter brings in: merges, chains and
 * fuses (1–30), locks (31), ice (71), spinners (126). After the last name the list starts over.
 */
const NAMES = [
  'First Spark', // 1–30
  'Lock & Key', // 31–60
  'Cold Snap', // 61–90
  'Short Fuse', // 91–120
  'Spin Cycle', // 121–150
  'Powder Keg', // 151–180
  'Chain Reaction', // 181–210
  'Meltdown', // 211–240
];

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
