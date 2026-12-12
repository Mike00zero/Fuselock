// Turns a level's winning plan (tile ids) into the board cell to tap at each step, by replaying
// it through the engine. Tiles never move except to leave, so a cell names a tile exactly.
import { applyTap, dailyLevel, difficultyFor, generateLevel, levelSeed, membersOf, type Level } from '../../src/game/engine.ts';

export type Step = {
  row: number;
  col: number;
  kind: 'exit' | 'merge' | 'crack';
  left: number;
  blocks: number;
  /** The sounds the game plays for this tap, as in use-game.ts: the tap's own, then chain waves. */
  sounds: string[];
};

export function stepsFor(level: Level): Step[] {
  let left = level.tiles;
  const steps: Step[] = [];
  for (const id of level.plan) {
    const tile = left.find((t) => membersOf(t).some((m) => m.id === id))!;
    const r = applyTap(level.size, level.tiles, left, tile)!;
    const size = r.block ? 1 + (r.block.merged?.length ?? 0) : 0;
    const sounds = [
      r.kind === 'crack' ? 'crack' : r.kind === 'merge' ? `merge${Math.min(5, size)}` : tile.merged ? 'blockClear' : 'slide',
      ...r.waves.map((_, i) => `chain${Math.min(6, i + 1)}`),
    ];
    left = r.left;
    steps.push({
      row: tile.row,
      col: tile.col,
      kind: r.kind,
      left: left.length,
      blocks: Math.max(0, ...left.map((t) => 1 + (t.merged?.length ?? 0))),
      sounds,
    });
  }
  if (left.length) throw new Error('plan did not clear the board');
  return steps;
}

export const levelFor = (n: number) => generateLevel(levelSeed(n), difficultyFor(n));
export { dailyLevel };
