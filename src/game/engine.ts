/**
 * Fuselock puzzle engine. Pure TypeScript, no React, so it can be unit tested with `npm test`.
 *
 * A board is a square grid of arrow tiles. Tapping a tile slides it off the board in the
 * direction it points, but only if every cell between it and the edge is empty.
 */

export type Dir = 'U' | 'D' | 'L' | 'R';

export type Tile = {
  id: number;
  row: number;
  col: number;
  dir: Dir;
  /** Chain tiles launch by themselves the moment their path clears. */
  chain?: boolean;
  /** Locked tiles can't be tapped until `count` other tiles of their own color have been cleared. */
  lock?: { dir: Dir; count: number };
  /** Fuse tiles must be cleared by the end of this move, or the level is lost. */
  fuse?: number;
  /** Iced tiles: the first tap cracks the ice (and uses a move); after that it's a normal tile. */
  ice?: boolean;
  /**
   * Spinner tiles turn a quarter turn clockwise after every move (merges are free and don't
   * count). They have their own color: they never merge and don't count toward locks.
   */
  spin?: boolean;
  /**
   * Tiles merged into this one during play. Set only on the in-play copy, never on level
   * data. The block leaves as one, worth more points the bigger it is.
   */
  merged?: Tile[];
};

/** Points for one tile leaving on its own. */
export const POINTS_PER_TILE = 10;

/** How many tiles a (possibly merged) tile stands for. */
export function weightOf(tile: Tile): number {
  return 1 + (tile.merged?.length ?? 0);
}

/** The original tiles inside a (possibly merged) tile, the tile itself first. */
export function membersOf(tile: Tile): Tile[] {
  return [tile, ...(tile.merged ?? [])];
}

/** Points when this tile leaves the board: a merge of N tiles scores N × N × 10. */
export function pointsFor(tile: Tile): number {
  const n = weightOf(tile);
  return n * n * POINTS_PER_TILE;
}

/** The level is lost on this many mistakes (blocked taps). */
export const MAX_MISTAKES = 4;

/** Moves a fuse tile has left before it burns out (only meaningful for fuse tiles). */
export function fuseMovesLeft(tile: Tile, movesMade: number, bonus = 0): number {
  return (tile.fuse ?? Infinity) + bonus - movesMade;
}

/** A fuse tile still on the board whose time is up, if any. */
export function burntFuse(remaining: Tile[], movesMade: number, bonus = 0): Tile | null {
  return remaining.find((t) => t.fuse !== undefined && fuseMovesLeft(t, movesMade, bonus) <= 0) ?? null;
}

/** How many tiles of each color (direction) have left the board so far. */
export type Cleared = Record<Dir, number>;

export function clearedByColor(all: Tile[], remaining: Tile[]): Cleared {
  const cleared: Cleared = { U: 0, D: 0, L: 0, R: 0 };
  // Spinners change direction as they turn, so they have no color to count.
  for (const t of all) if (!t.spin) cleared[t.dir]++;
  // A merged block still holds its tiles, so they only count once the block leaves.
  for (const t of remaining) if (!t.spin) cleared[t.dir] -= weightOf(t);
  return cleared;
}

/** Tiles of the lock's color still to clear before this tile opens (0 when open). */
export function lockRemaining(tile: Tile, cleared: Cleared): number {
  return tile.lock ? Math.max(0, tile.lock.count - cleared[tile.lock.dir]) : 0;
}

export function isLocked(tile: Tile, cleared: Cleared): boolean {
  return lockRemaining(tile, cleared) > 0;
}

export type Level = {
  size: number;
  tiles: Tile[];
  /** A known order of tile ids that clears the board (ignores chains, locks and fuses). */
  solution: number[];
  /** A winning order of taps (merges included) that respects every rule; used for hints. */
  plan: number[];
  /** Most moves allowed. Every tap that clears a tile is a move, even if undone; merges are free. */
  moveLimit: number;
  /** Moves the careful play-through used. Finishing in this many or fewer earns a star. */
  par: number;
  /** Points the careful play-through scored. Reaching this many earns a star. */
  targetScore: number;
};

export const DIRS: Dir[] = ['U', 'D', 'L', 'R'];

const STEP: Record<Dir, [number, number]> = {
  U: [-1, 0],
  D: [1, 0],
  L: [0, -1],
  R: [0, 1],
};

/** The direction a quarter turn clockwise from `dir`. */
export const CLOCKWISE: Record<Dir, Dir> = { U: 'R', R: 'D', D: 'L', L: 'U' };

/** Turns every spinner a quarter turn clockwise, as happens after each move. */
function turnSpinners(tiles: Tile[]): Tile[] {
  return tiles.some((t) => t.spin) ? tiles.map((t) => (t.spin ? { ...t, dir: CLOCKWISE[t.dir] } : t)) : tiles;
}

/** The tile with its ice cracked off. */
function thaw({ ice: _ice, ...tile }: Tile): Tile {
  return tile;
}

/** Small, fast, seedable PRNG (mulberry32). Same seed → same levels on every device. */
export function createRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Stable numeric seed for a calendar day, e.g. "2026-11-28". */
export function dailySeed(date: Date): number {
  const key = dateKey(date);
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function dateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Grid of tile ids (or null) for the tiles still on the board. */
export function occupancy(size: number, tiles: Tile[]): (number | null)[][] {
  const grid: (number | null)[][] = Array.from({ length: size }, () => Array(size).fill(null));
  for (const t of tiles) grid[t.row][t.col] = t.id;
  return grid;
}

/** True when the tile's path to the edge is clear. */
export function canExit(size: number, tiles: Tile[], tile: Tile): boolean {
  const grid = occupancy(size, tiles);
  return pathClear(size, grid, tile.row, tile.col, tile.dir);
}

function pathClear(size: number, grid: (number | null)[][], row: number, col: number, dir: Dir) {
  const [dr, dc] = STEP[dir];
  let r = row + dr;
  let c = col + dc;
  while (r >= 0 && r < size && c >= 0 && c < size) {
    if (grid[r][c] !== null) return false;
    r += dr;
    c += dc;
  }
  return true;
}

/**
 * The tile a blocked tap merges into: the first tile in this tile's path, if it has the same
 * color and direction, isn't a chain tile, a spinner or iced, and isn't locked. Null when
 * there's no such tile (including when the path is clear). Spinners and iced tiles can't
 * merge themselves either.
 *
 * Merging can never get a level stuck. The tapped tile was waiting on the tile ahead anyway:
 * once that one leaves, the cells it passed are clear. So merging is the same as removing
 * the back tile right after the front one, except its cell frees up sooner. That only opens
 * paths, never blocks them.
 */
export function mergeTarget(size: number, tiles: Tile[], tile: Tile, cleared: Cleared): Tile | null {
  if (tile.spin || tile.ice) return null;
  const at = new Map(tiles.map((t) => [t.row * size + t.col, t]));
  const [dr, dc] = STEP[tile.dir];
  let r = tile.row + dr;
  let c = tile.col + dc;
  while (r >= 0 && r < size && c >= 0 && c < size) {
    const ahead = at.get(r * size + c);
    if (ahead) return canJoin(tile, ahead) && !isLocked(ahead, cleared) ? ahead : null;
    r += dr;
    c += dc;
  }
  return null;
}

/** True if `back` could merge into `ahead`, locks aside. */
function canJoin(back: Tile, ahead: Tile) {
  return ahead.dir === back.dir && !ahead.chain && !ahead.spin && !ahead.ice;
}

/** The block formed when `back` merges into `front`. It keeps the earliest fuse deadline. */
export function mergeInto(front: Tile, back: Tile): Tile {
  const strip = ({ merged: _merged, ...t }: Tile): Tile => t;
  const merged = [...(front.merged ?? []), strip(back), ...(back.merged ?? [])];
  const deadlines = [front.fuse, back.fuse].filter((f): f is number => f !== undefined);
  const block: Tile = { ...front, merged };
  if (deadlines.length) block.fuse = Math.min(...deadlines);
  return block;
}

/**
 * What one tap does: a tile leaves (exit), slides into the tile ahead (merge), or has its ice
 * cracked (crack). Exits and cracks are moves, so spinners turn after them; merges are free.
 */
export type TapResult = {
  kind: 'exit' | 'merge' | 'crack';
  /** For a merge: the tile merged into, and the block it became. */
  into?: Tile;
  block?: Tile;
  /** Tiles on the board right after the tap, before any chain reaction. */
  next: Tile[];
  /** Chain tiles set off, wave by wave. */
  waves: Tile[][];
  /** Tiles on the board once everything settles. */
  left: Tile[];
};

/**
 * Plays one tap by the rules, or returns null if it does nothing useful (a chain or locked
 * tile, or a blocked tile with nothing to merge into, which counts as a mistake).
 */
export function applyTap(size: number, all: Tile[], tiles: Tile[], tile: Tile): TapResult | null {
  const cleared = clearedByColor(all, tiles);
  if (tile.chain || isLocked(tile, cleared)) return null;
  if (tile.ice) {
    // Cracking ice removes nothing, so it can't set off a chain.
    const next = turnSpinners(tiles.map((t) => (t.id === tile.id ? thaw(t) : t)));
    return { kind: 'crack', next, waves: [], left: next };
  }
  let next: Tile[];
  let into: Tile | undefined;
  let block: Tile | undefined;
  if (canExit(size, tiles, tile)) {
    // Spinners only turn, never move, so turning them before chains resolve changes nothing.
    next = turnSpinners(tiles.filter((t) => t.id !== tile.id));
  } else {
    into = mergeTarget(size, tiles, tile, cleared) ?? undefined;
    if (!into) return null;
    block = mergeInto(into, tile);
    next = tiles.filter((t) => t.id !== tile.id).map((t) => (t.id === block!.id ? block! : t));
  }
  const waves = resolveChains(size, next);
  const gone = new Set(waves.flat().map((t) => t.id));
  const left = next.filter((t) => !gone.has(t.id));
  return { kind: block ? 'merge' : 'exit', into, block, next, waves, left };
}

/**
 * The fewest moves that could still clear the board. Each tile needs a tap to leave, unless
 * it merges into another (merges are free), and iced tiles need one more to crack. A tile can
 * only ever merge if a tile of its color and direction is somewhere ahead in its line: tiles
 * never move except to leave, so once the last one ahead is gone, that tile's chance to merge
 * is gone for good. (An iced tile ahead still counts, since it can be cracked first.)
 * Spinners never merge.
 */
export function minTapsLeft(size: number, tiles: Tile[]): number {
  const at = new Map(tiles.map((t) => [t.row * size + t.col, t]));
  let taps = 0;
  for (const t of tiles) {
    if (t.chain) continue; // chain tiles leave by themselves
    if (t.ice) taps++;
    let canMerge = false;
    if (!t.spin) {
      const [dr, dc] = STEP[t.dir];
      let r = t.row + dr;
      let c = t.col + dc;
      while (!canMerge && r >= 0 && r < size && c >= 0 && c < size) {
        const ahead = at.get(r * size + c);
        canMerge = !!ahead && ahead.dir === t.dir && !ahead.chain && !ahead.spin;
        r += dr;
        c += dc;
      }
    }
    if (!canMerge) taps++;
  }
  return taps;
}

/**
 * True if any tap would do something. Without spinners there's always one, but spinners
 * can jam: say the last two point at each other. Nothing else can move, so they never turn.
 */
export function hasMove(size: number, all: Tile[], tiles: Tile[]): boolean {
  return tiles.some((t) => applyTap(size, all, tiles, t) !== null);
}

/**
 * Moves available right now (tiles that can leave, and ice that can be cracked), and which
 * of them don't throw away a merge.
 */
function exitChoices(size: number, all: Tile[], tiles: Tile[]) {
  const cleared = clearedByColor(all, tiles);
  const exits = tiles.filter((t) => !t.chain && !isLocked(t, cleared) && (t.ice || canExit(size, tiles, t)));
  const best = minTapsLeft(size, tiles) - 1;
  const keepsMerges = (t: Tile) => minTapsLeft(size, applyTap(size, all, tiles, t)!.left) === best;
  return { exits, keepsMerges };
}

/** A merge available right now, if any. Merging is free and never hurts, so it's always a good move. */
function anyMerge(size: number, all: Tile[], tiles: Tile[]): Tile | null {
  const cleared = clearedByColor(all, tiles);
  return (
    tiles.find(
      (t) => !t.chain && !isLocked(t, cleared) && !canExit(size, tiles, t) && mergeTarget(size, tiles, t, cleared),
    ) ?? null
  );
}

/**
 * A good tap for the Hint button: any merge first (free), then a tile that can leave without
 * wasting a merge, following the level's plan where it can.
 */
export function findHint(level: Level, remaining: Tile[]): Tile | null {
  const merge = anyMerge(level.size, level.tiles, remaining);
  if (merge) return merge;
  const { exits, keepsMerges } = exitChoices(level.size, level.tiles, remaining);
  const ids = new Set(exits.map((t) => t.id));
  const planned = level.plan.filter((id) => ids.has(id)).map((id) => exits.find((t) => t.id === id)!);
  return planned.find(keepsMerges) ?? exits.find(keepsMerges) ?? planned[0] ?? exits[0] ?? null;
}

/**
 * True if some removal order clears the board. Because removing a tile never blocks
 * another, greedily removing any free tile is enough to decide this.
 */
export function isSolvable(size: number, tiles: Tile[]): boolean {
  let left = [...tiles];
  while (left.length) {
    const free = left.find((t) => canExit(size, left, t));
    if (!free) return false;
    left = left.filter((t) => t.id !== free.id);
  }
  return true;
}

export type Difficulty = {
  size: number;
  /** Fraction of cells to fill, 0–1. */
  fill: number;
  /**
   * 0–1. Higher means tiles prefer directions that point across the board,
   * so more tiles block each other and the order matters more.
   */
  tangle: number;
  /** 0–1. Share of the tiles that start blocked which become chain tiles. */
  chain: number;
  /** How many tiles to lock, and the most tiles of one color a lock can ask for. */
  locks: number;
  maxLock: number;
  /** How many fuse tiles, and how many spare moves each fuse allows beyond a winning route. */
  fuses: number;
  fuseSlack: number;
  /** Spare moves beyond what a careful play-through needs. */
  moveAllowance: number;
  /** How many iced tiles, and how many spinners. */
  ice: number;
  spinners: number;
};

/** First level whose intro explains merging (merges can happen on any level). */
export const MERGE_START_LEVEL = 4;

/** First level on the path with chain tiles. */
export const CHAIN_START_LEVEL = 16;

/** First level on the path with locked tiles (start of chapter 2). */
export const LOCK_START_LEVEL = 31;

/** First level on the path with fuse tiles. */
export const FUSE_START_LEVEL = 20;

/** First level on the path with iced tiles. */
export const ICE_START_LEVEL = 71;

/** First level on the path with spinner tiles. */
export const SPIN_START_LEVEL = 126;

/** Difficulty curve for the level path. Tune these numbers with playtest data. */
export function difficultyFor(n: number): Difficulty {
  const noLocks = { locks: 0, maxLock: 0 };
  const noFuses = { fuses: 0, fuseSlack: 0 };
  const none = { ice: 0, spinners: 0 };
  const chain = n >= CHAIN_START_LEVEL;
  const fuse = n >= FUSE_START_LEVEL;
  const lock = n >= LOCK_START_LEVEL;
  if (n <= 3) return { size: 4, fill: 0.6, tangle: 0.2, chain: 0, ...noLocks, ...noFuses, moveAllowance: 3, ...none };
  if (n <= 10) return { size: 5, fill: 0.7, tangle: 0.4, chain: 0, ...noLocks, ...noFuses, moveAllowance: 2, ...none };
  if (n <= 25)
    return {
      size: 6,
      fill: 0.8,
      tangle: 0.55,
      chain: chain ? 0.25 : 0,
      ...noLocks,
      ...(fuse ? { fuses: 1, fuseSlack: 3 } : noFuses), // a gentle first taste of fuses
      moveAllowance: 1,
      ...none,
    };
  if (n <= 60)
    return {
      size: 7,
      fill: 0.85,
      tangle: 0.7,
      chain: 0.3,
      ...(lock ? { locks: 2, maxLock: 4 } : noLocks),
      fuses: 1,
      fuseSlack: 2,
      moveAllowance: 1,
      ...none,
    };
  if (n <= 90)
    return {
      size: 8,
      fill: 0.88,
      tangle: 0.8,
      chain: 0.35,
      locks: 3,
      maxLock: 5,
      fuses: 1,
      fuseSlack: 2,
      moveAllowance: 1,
      ice: n >= ICE_START_LEVEL ? 3 : 0,
      spinners: 0,
    };
  const spin = n >= SPIN_START_LEVEL;
  return {
    size: 8,
    fill: 0.88,
    tangle: 0.8,
    chain: 0.35,
    locks: 3,
    maxLock: 5,
    fuses: 2,
    fuseSlack: 1,
    moveAllowance: 1,
    ice: spin ? 3 : 4,
    spinners: !spin ? 0 : n < 160 ? 2 : 3,
  };
}

export const DAILY_DIFFICULTY: Difficulty = {
  size: 7,
  fill: 0.9,
  tangle: 0.8,
  chain: 0.25,
  locks: 2,
  maxLock: 4,
  fuses: 1,
  fuseSlack: 2,
  moveAllowance: 1,
  // Kept free of ice and spinners, so the Daily never shows a challenge before its level intro.
  ice: 0,
  spinners: 0,
};

/**
 * Builds a level backwards so it is always solvable: start with an empty grid and add
 * tiles one at a time, only where the new tile's exit path is clear at that moment.
 * Removing tiles in the reverse of the order they were added then always works.
 */
export function generateLevel(seed: number, difficulty: Difficulty): Level {
  const { size, fill, tangle, chain, locks, maxLock, fuses, fuseSlack, moveAllowance, ice, spinners } = difficulty;
  const rand = createRng(seed);
  const grid: (number | null)[][] = Array.from({ length: size }, () => Array(size).fill(null));
  const tiles: Tile[] = [];
  const target = Math.max(2, Math.round(size * size * fill));

  // Visit cells in a random order; retry passes let later tiles fill gaps.
  for (let pass = 0; pass < 4 && tiles.length < target; pass++) {
    const cells = shuffle(
      Array.from({ length: size * size }, (_, i) => [Math.floor(i / size), i % size] as const),
      rand,
    );
    for (const [row, col] of cells) {
      if (tiles.length >= target) break;
      if (grid[row][col] !== null) continue;
      const open = DIRS.filter((d) => pathClear(size, grid, row, col, d));
      if (!open.length) continue;
      const dir = pickDir(open, row, col, size, tangle, rand);
      const id = tiles.length;
      tiles.push({ id, row, col, dir });
      grid[row][col] = id;
    }
  }

  // Chain tiles must start blocked, or they would fly off before the first tap.
  // Removing tiles never traps another tile, so chains keep every level solvable.
  if (chain > 0) {
    for (const t of tiles) {
      if (!pathClear(size, grid, t.row, t.col, t.dir) && rand() < chain) t.chain = true;
    }
  }

  // Spinners and ice go on before locks, since locks count the tiles of their color.
  const spinning = spinners > 0 ? shuffle(tiles.filter((t) => !t.chain), rand).slice(0, spinners) : [];
  for (const t of spinning) t.spin = true;
  if (ice > 0) {
    for (const t of shuffle(tiles.filter((t) => !t.chain && !t.spin), rand).slice(0, ice)) t.ice = true;
  }

  if (locks > 0) addLocks(tiles, grid, size, locks, maxLock, rand);

  // Fuses: pick tiles buried under at least two others, play a winning route that goes for
  // them first, and give each fuse the move it fell on in that route plus some slack.
  // The route is a real play-through, so every fuse level can be won.
  const fuseTiles =
    fuses > 0
      ? shuffle(
          tiles.filter(
            (t) =>
              !t.chain && !t.lock && !t.ice && !t.spin && blockersOf(size, tiles, t).filter((b) => !b.chain).length >= 2,
          ),
          rand,
        ).slice(0, fuses)
      : [];
  let route = playRoute(size, tiles, fuseTiles);
  // Spinners can jam the route. Calm them one at a time (each becomes a normal tile, pointing
  // the way it was placed) until the route clears the board. Locks stay safe: a calmed
  // spinner only adds a tile of its color.
  while (!route.cleared && spinning.length) {
    delete spinning.pop()!.spin;
    route = playRoute(size, tiles, fuseTiles);
  }
  // At least 3 moves, so a fuse never feels like a trick. A later deadline only makes it easier.
  for (const t of fuseTiles) t.fuse = Math.max(3, route.removedAt.get(t.id)! + fuseSlack);

  // The move limit is what the careful play-through needed, plus a little spare. That
  // play-through merges a lot, so a player who clears tiles in a careless order (losing
  // merges) runs out of moves.
  const solution = tiles.map((t) => t.id).reverse();
  return {
    size,
    tiles,
    solution,
    plan: route.plan,
    moveLimit: route.moves + moveAllowance,
    par: route.moves,
    targetScore: route.score,
  };
}

/** Every tile that must leave before `tile` can: the ones in its path, then theirs, and so on. */
export function blockersOf(size: number, tiles: Tile[], tile: Tile): Tile[] {
  const at = new Map(tiles.map((t) => [t.row * size + t.col, t]));
  const found = new Map<number, Tile>();
  const stack = [tile];
  while (stack.length) {
    const t = stack.pop()!;
    const [dr, dc] = STEP[t.dir];
    let r = t.row + dr;
    let c = t.col + dc;
    while (r >= 0 && r < size && c >= 0 && c < size) {
      const b = at.get(r * size + c);
      if (b && !found.has(b.id)) {
        found.set(b.id, b);
        stack.push(b);
      }
      r += dr;
      c += dc;
    }
  }
  return [...found.values()];
}

/**
 * Plays the level like a careful player: merge whenever possible (free), work toward each
 * target tile in turn (clearing its blockers, then the tile itself), and otherwise clear
 * tiles (or crack ice) without throwing away a merge. Respects chains, locks, ice and
 * spinners. Returns every tap made (merges included), the moves used (merges are free), the
 * move each tile left on, and whether it cleared the board (spinners can jam it).
 */
export function playRoute(size: number, tiles: Tile[], targets: Tile[]) {
  let left = [...tiles];
  let moves = 0;
  let merges = 0;
  let score = 0;
  const plan: number[] = [];
  const removedAt = new Map<number, number>();
  const pending = [...targets];
  const play = (tile: Tile) => {
    const result = applyTap(size, tiles, left, tile)!;
    plan.push(tile.id);
    // Scored the same way as a real game (use-game.ts): the tile that leaves, plus any chain tiles it launches.
    score += (result.kind === 'exit' ? pointsFor(tile) : 0) + result.waves.flat().reduce((n, t) => n + pointsFor(t), 0);
    if (result.kind === 'exit') {
      moves++;
      for (const m of membersOf(tile)) removedAt.set(m.id, moves);
    } else if (result.kind === 'crack') {
      moves++;
    } else {
      merges++;
    }
    for (const t of result.waves.flat()) removedAt.set(t.id, moves);
    left = result.left;
  };
  while (left.length) {
    const merge = anyMerge(size, tiles, left);
    if (merge) {
      play(merge);
      continue;
    }
    const { exits, keepsMerges } = exitChoices(size, tiles, left);
    if (!exits.length) break; // Only spinners can jam; without them the lock rule guarantees a legal tap.
    while (pending.length && !left.some((t) => t.id === pending[0].id || t.merged?.some((m) => m.id === pending[0].id))) {
      pending.shift();
    }
    let pool = exits;
    if (pending.length) {
      const goal = left.find((t) => membersOf(t).some((m) => m.id === pending[0].id))!;
      const wanted = new Set([goal.id, ...blockersOf(size, left, goal).map((t) => t.id)]);
      const toward = exits.filter((t) => wanted.has(t.id));
      if (toward.length) pool = toward;
    }
    play(pool.find(keepsMerges) ?? pool[0]);
  }
  return { plan, removedAt, moves, merges, score, cleared: left.length === 0 };
}

/**
 * Locks some tiles. A locked tile opens once a set number of other tiles of its own color
 * have been cleared (tapped or launched by a chain), so a blue lock needs blue tiles and a
 * yellow lock needs yellow ones. Locks go on different colors where possible, and half of
 * them on tiles that are free at the start, so the obvious first move has to wait.
 *
 * The safety rule: a lock never asks for more tiles than there are tappable tiles of its
 * color at the start. Those stay tappable until the player clears them, so by the time
 * they're all gone every lock is open, and a level can never get stuck behind locks.
 */
function addLocks(
  tiles: Tile[],
  grid: (number | null)[][],
  size: number,
  locks: number,
  maxLock: number,
  rand: () => number,
) {
  const startsFree = (t: Tile) => pathClear(size, grid, t.row, t.col, t.dir);
  // Spinners have no color, so they neither get locks nor count toward them. Iced tiles count
  // (they can always be cracked and cleared) but don't get locks.
  const candidates = tiles.filter((t) => !t.chain && !t.spin);
  const free = shuffle(candidates.filter(startsFree), rand);
  const blocked = shuffle(
    candidates.filter((t) => !startsFree(t)),
    rand,
  );

  // Prefer a different color for each lock, then fill up with any.
  const used = new Set<Dir>();
  const take = (pool: Tile[], n: number) => {
    const out: Tile[] = [];
    for (const t of pool) {
      if (out.length < n && !used.has(t.dir)) {
        out.push(t);
        used.add(t.dir);
      }
    }
    for (const t of pool) if (out.length < n && !out.includes(t)) out.push(t);
    return out;
  };
  const lockable = (pool: Tile[]) => pool.filter((t) => !t.ice);
  const fromFree = take(lockable(free), Math.min(Math.ceil(locks / 2), Math.max(0, free.length - 2)));
  const picked = [...fromFree, ...take(lockable(blocked), locks - fromFree.length)];

  const openAtStart = free.filter((t) => !fromFree.includes(t));
  for (const t of picked) {
    const sameColor = openAtStart.filter((o) => o.dir === t.dir).length;
    const cap = Math.min(maxLock, sameColor);
    if (cap < 2) continue; // Too few open tiles of this color for a lock to be safe and meaningful.
    t.lock = { dir: t.dir, count: 2 + Math.floor(rand() * (cap - 1)) };
  }
}

/**
 * The chain reaction after a removal: each wave is every chain tile whose path is clear at
 * that moment. Removing a wave can free more chain tiles, which form the next wave.
 */
export function resolveChains(size: number, tiles: Tile[]): Tile[][] {
  const waves: Tile[][] = [];
  let left = tiles;
  for (;;) {
    const wave = left.filter((t) => t.chain && canExit(size, left, t));
    if (!wave.length) return waves;
    waves.push(wave);
    const gone = new Set(wave.map((t) => t.id));
    left = left.filter((t) => !gone.has(t.id));
  }
}

/** Prefer directions with a long way to travel: those cross other tiles' paths later. */
function pickDir(open: Dir[], row: number, col: number, size: number, tangle: number, rand: () => number): Dir {
  const distance = (d: Dir) => (d === 'U' ? row : d === 'D' ? size - 1 - row : d === 'L' ? col : size - 1 - col);
  const weights = open.map((d) => 1 + tangle * 4 * (distance(d) / (size - 1 || 1)));
  const total = weights.reduce((a, b) => a + b, 0);
  let roll = rand() * total;
  for (let i = 0; i < open.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return open[i];
  }
  return open[open.length - 1];
}

function shuffle<T>(items: T[], rand: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export type StarGoals = { noMistakes: boolean; parMoves: boolean; targetScore: boolean };

/**
 * The three goals of a finished level: no mistakes, no more moves than par, and at least the
 * target score. Par and the target come from the careful play-through, which wins with no
 * mistakes, so all three can always be met together.
 */
export function starGoals(level: Level, result: { mistakes: number; moves: number; score: number }): StarGoals {
  return {
    noMistakes: result.mistakes === 0,
    parMoves: result.moves <= level.par,
    targetScore: result.score >= level.targetScore,
  };
}

/** Stars for a finished level: one per goal met, and at least 1 for clearing the board. */
export function starsFor(goals: StarGoals): 1 | 2 | 3 {
  const met = Number(goals.noMistakes) + Number(goals.parMoves) + Number(goals.targetScore);
  return Math.max(1, met) as 1 | 2 | 3;
}

/** Seed for a numbered level on the path. Fixed so every player sees the same level 14. */
export function levelSeed(levelNumber: number): number {
  return (levelNumber * 2654435761) >>> 0;
}

/** The first Daily Fuse in the archive of past days (Pro). */
export const ARCHIVE_START = '2026-11-01';

/** The calendar day of a date key like "2026-11-28", at local midnight. */
export function dateFromKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** The Daily Fuse board for a date key. Everyone gets the same board that day. */
export function dailyLevel(key: string): Level {
  return generateLevel(dailySeed(dateFromKey(key)), DAILY_DIFFICULTY);
}

/** Every past day with a Daily Fuse, newest first: yesterday back to ARCHIVE_START. */
export function pastDailyDates(today: Date): string[] {
  const dates: string[] = [];
  const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  const start = dateFromKey(ARCHIVE_START);
  while (day >= start) {
    dates.push(dateKey(day));
    day.setDate(day.getDate() - 1);
  }
  return dates;
}
