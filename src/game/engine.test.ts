/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  ARCHIVE_START,
  dailyLevel,
  pastDailyDates,
  applyTap,
  blockersOf,
  burntFuse,
  canExit,
  FUSE_START_LEVEL,
  CHAIN_START_LEVEL,
  CLOCKWISE,
  hasMove,
  ICE_START_LEVEL,
  SPIN_START_LEVEL,
  clearedByColor,
  createRng,
  isLocked,
  LOCK_START_LEVEL,
  resolveChains,
  DAILY_DIFFICULTY,
  dailySeed,
  difficultyFor,
  findHint,
  generateLevel,
  isSolvable,
  levelSeed,
  lockRemaining,
  membersOf,
  mergeInto,
  mergeTarget,
  minTapsLeft,
  pointsFor,
  starGoals,
  starsFor,
  weightOf,
  type Tile,
} from './engine.ts';

test('generated levels are always solvable by their stored solution', () => {
  for (let n = 1; n <= 300; n++) {
    const level = generateLevel(levelSeed(n), difficultyFor(n));
    let left = [...level.tiles];
    for (const id of level.solution) {
      const tile = left.find((t) => t.id === id)!;
      assert.ok(canExit(level.size, left, tile), `level ${n}: tile ${id} should be free`);
      left = left.filter((t) => t.id !== id);
    }
    assert.equal(left.length, 0);
  }
});

test('levels are deterministic for the same seed', () => {
  const a = generateLevel(levelSeed(14), difficultyFor(14));
  const b = generateLevel(levelSeed(14), difficultyFor(14));
  assert.deepEqual(a, b);
});

test('daily seed is the same all day and changes the next day', () => {
  const morning = new Date(2026, 10, 28, 7, 0);
  const night = new Date(2026, 10, 28, 23, 59);
  const tomorrow = new Date(2026, 10, 29, 0, 1);
  assert.equal(dailySeed(morning), dailySeed(night));
  assert.notEqual(dailySeed(morning), dailySeed(tomorrow));
  const daily = generateLevel(dailySeed(morning), DAILY_DIFFICULTY);
  assert.ok(daily.tiles.length >= 30, 'daily board should be dense');
});

test('blocked tiles cannot exit and facing tiles deadlock', () => {
  const tiles: Tile[] = [
    { id: 0, row: 0, col: 0, dir: 'R' },
    { id: 1, row: 0, col: 1, dir: 'L' },
  ];
  assert.equal(canExit(2, tiles, tiles[0]), false);
  assert.equal(canExit(2, tiles, tiles[1]), false);
  assert.equal(isSolvable(2, tiles), false);
});

test('hint returns a tile that can actually leave or merge', () => {
  const level = generateLevel(levelSeed(40), difficultyFor(40));
  const hint = findHint(level, level.tiles);
  assert.ok(hint && applyTap(level.size, level.tiles, level.tiles, hint));
});

test('stars: one per goal met, at least 1', () => {
  const level = generateLevel(levelSeed(40), difficultyFor(40));
  const perfect = { mistakes: 0, moves: level.par, score: level.targetScore };
  assert.equal(starsFor(starGoals(level, perfect)), 3);
  assert.equal(starsFor(starGoals(level, { ...perfect, mistakes: 1 })), 2);
  assert.equal(starsFor(starGoals(level, { ...perfect, moves: level.par + 1 })), 2);
  assert.equal(starsFor(starGoals(level, { ...perfect, score: level.targetScore - 10 })), 2);
  assert.equal(starsFor(starGoals(level, { mistakes: 3, moves: level.par + 1, score: 0 })), 1);
});

test('three stars are always possible: following the plan meets par and the target score', () => {
  for (let n = 1; n <= 200; n++) {
    const level = generateLevel(levelSeed(n), difficultyFor(n));
    let left = level.tiles;
    let moves = 0;
    let score = 0;
    for (const id of level.plan) {
      const tile = left.find((t) => t.id === id)!;
      const r = applyTap(level.size, level.tiles, left, tile)!;
      if (r.kind !== 'merge') moves++;
      score += (r.kind === 'exit' ? pointsFor(tile) : 0) + r.waves.flat().reduce((s, t) => s + pointsFor(t), 0);
      left = r.left;
    }
    assert.equal(left.length, 0, `level ${n} plan clears the board`);
    assert.ok(moves <= level.par, `level ${n} plan is within par`);
    assert.ok(score >= level.targetScore, `level ${n} plan reaches the target score`);
  }
});

/** Plays a level the way a player would: tap a free non-chain tile, let chains resolve. */
function playThrough(n: number) {
  const level = generateLevel(levelSeed(n), difficultyFor(n));
  let left = [...level.tiles];
  let taps = 0;
  while (left.length) {
    const free = left.find((t) => !t.chain && canExit(level.size, left, t));
    assert.ok(free, `level ${n}: stuck with ${left.length} tiles left`);
    left = left.filter((t) => t.id !== free!.id);
    taps++;
    for (const wave of resolveChains(level.size, left)) {
      const gone = new Set(wave.map((t) => t.id));
      left = left.filter((t) => !gone.has(t.id));
    }
  }
  return { level, taps };
}

test('chain tiles only appear from their start level, and always start blocked', () => {
  for (let n = 1; n < CHAIN_START_LEVEL; n++) {
    const level = generateLevel(levelSeed(n), difficultyFor(n));
    assert.ok(
      level.tiles.every((t) => !t.chain),
      `level ${n} should have no chain tiles`,
    );
  }
  let chained = 0;
  for (let n = CHAIN_START_LEVEL; n <= 300; n++) {
    const level = generateLevel(levelSeed(n), difficultyFor(n));
    for (const t of level.tiles.filter((x) => x.chain)) {
      chained++;
      assert.equal(canExit(level.size, level.tiles, t), false, `level ${n}: chain tile ${t.id} starts free`);
    }
  }
  assert.ok(chained > 0);
});

test('levels with chain tiles can always be cleared by tapping only normal tiles', () => {
  for (let n = 1; n <= 300; n++) playThrough(n);
});

test('chains fire in waves', () => {
  const tiles: Tile[] = [
    { id: 0, row: 0, col: 2, dir: 'R' },
    { id: 1, row: 0, col: 1, dir: 'R', chain: true },
    { id: 2, row: 0, col: 0, dir: 'R', chain: true },
    { id: 3, row: 2, col: 0, dir: 'U', chain: true }, // waits for tile 2 to clear its column
  ];
  assert.deepEqual(resolveChains(3, tiles), []);
  const waves = resolveChains(3, tiles.slice(1));
  assert.deepEqual(
    waves.map((w) => w.map((t) => t.id)),
    [[1], [2], [3]],
  );
});

test('hints never point at a chain tile', () => {
  for (let n = CHAIN_START_LEVEL; n <= 120; n++) {
    const level = generateLevel(levelSeed(n), difficultyFor(n));
    const hint = findHint(level, level.tiles);
    assert.ok(hint && !hint.chain);
  }
});

/** Random play that respects locks and chains; fails if the player ever has no legal tap. */
function randomPlay(
  n: number | string,
  seed: number,
  level = generateLevel(levelSeed(Number(n)), difficultyFor(Number(n))),
) {
  const rand = createRng(seed);
  let left = [...level.tiles];
  let moves = 0;
  while (left.length) {
    const cleared = clearedByColor(level.tiles, left);
    const tappable = left.filter((t) => !t.chain && !isLocked(t, cleared) && canExit(level.size, left, t));
    assert.ok(tappable.length, `level ${n} (play ${seed}): stuck after ${moves} moves with ${left.length} left`);
    const pick = tappable[Math.floor(rand() * tappable.length)];
    left = left.filter((t) => t.id !== pick.id);
    moves++;
    for (const wave of resolveChains(level.size, left)) {
      const gone = new Set(wave.map((t) => t.id));
      left = left.filter((t) => !gone.has(t.id));
    }
  }
}

test('locks only appear from their start level, never on chain tiles, and follow their tile color', () => {
  for (let n = 1; n < LOCK_START_LEVEL; n++) {
    const level = generateLevel(levelSeed(n), difficultyFor(n));
    assert.ok(
      level.tiles.every((t) => !t.lock),
      `level ${n} should have no locks`,
    );
  }
  let locked = 0;
  for (let n = LOCK_START_LEVEL; n <= 300; n++) {
    const level = generateLevel(levelSeed(n), difficultyFor(n));
    const lockedTiles = level.tiles.filter((t) => t.lock);
    locked += lockedTiles.length;
    const openAtStart = level.tiles.filter((t) => !t.chain && !t.lock && canExit(level.size, level.tiles, t));
    for (const t of lockedTiles) {
      assert.ok(!t.chain);
      assert.equal(t.lock!.dir, t.dir, `level ${n}: a lock must follow its own tile's color`);
      const sameColor = openAtStart.filter((o) => o.dir === t.lock!.dir).length;
      assert.ok(
        t.lock!.count >= 2 && t.lock!.count <= sameColor,
        `level ${n}: lock wants ${t.lock!.count} ${t.lock!.dir}, only ${sameColor} open at start`,
      );
    }
  }
  assert.ok(locked > 200, `expected plenty of locked tiles, got ${locked}`);
  let mixed = 0;
  for (let n = LOCK_START_LEVEL; n <= 300; n++) {
    const colors = new Set(
      generateLevel(levelSeed(n), difficultyFor(n))
        .tiles.filter((t) => t.lock)
        .map((t) => t.dir),
    );
    if (colors.size >= 2) mixed++;
  }
  assert.ok(mixed > 150, `locks should usually be on different colors (${mixed} of 270 levels)`);
});

test('no play order ever gets stuck behind locks', () => {
  for (let n = 1; n <= 300; n++) {
    for (let seed = 1; seed <= 8; seed++) randomPlay(n, seed);
  }
  for (let d = 0; d < 120; d++) {
    const day = new Date(2026, 0, 1 + d);
    const level = generateLevel(dailySeed(day), DAILY_DIFFICULTY);
    for (let seed = 1; seed <= 8; seed++) randomPlay(`daily ${d}`, seed, level);
  }
});

test('hints skip locked tiles until they open', () => {
  for (let n = LOCK_START_LEVEL; n <= 120; n++) {
    const level = generateLevel(levelSeed(n), difficultyFor(n));
    const hint = findHint(level, level.tiles);
    assert.ok(hint && !isLocked(hint, clearedByColor(level.tiles, level.tiles)) && !hint.chain);
  }
});

/** Follows the level's stored plan with every rule on; returns moves used, or throws. */
function followPlan(level: ReturnType<typeof generateLevel>, label: string) {
  let left = [...level.tiles];
  let moves = 0;
  for (const id of level.plan) {
    const tile = left.find((t) => t.id === id);
    assert.ok(tile, `${label}: plan taps tile ${id} that is already gone`);
    const result = applyTap(level.size, level.tiles, left, tile!);
    assert.ok(result, `${label}: plan taps tile ${id}, which does nothing`);
    if (result!.kind !== 'merge') moves++;
    left = result!.left;
    assert.equal(burntFuse(left, moves), null, `${label}: a fuse burned out on move ${moves}`);
    assert.ok(moves + minTapsLeft(level.size, left) <= level.moveLimit, `${label}: plan would be called stuck`);
  }
  assert.equal(left.length, 0, `${label}: plan leaves ${left.length} tiles`);
  assert.ok(moves <= level.moveLimit, `${label}: plan needs ${moves} moves, limit ${level.moveLimit}`);
  return moves;
}

test('every level and Daily Fuse can be won within its move limit and fuse deadlines', () => {
  for (let n = 1; n <= 300; n++) followPlan(generateLevel(levelSeed(n), difficultyFor(n)), `level ${n}`);
  for (let d = 0; d < 120; d++) {
    followPlan(generateLevel(dailySeed(new Date(2026, 0, 1 + d)), DAILY_DIFFICULTY), `daily ${d}`);
  }
});

test('move limit is the careful play-through plus the spare allowance', () => {
  for (const n of [1, 12, 40, 75, 150]) {
    const level = generateLevel(levelSeed(n), difficultyFor(n));
    assert.equal(level.moveLimit, followPlan(level, `level ${n}`) + difficultyFor(n).moveAllowance);
  }
});

test('the stuck check never fires on a board that can still be won in time', () => {
  // minTapsLeft must be a true lower bound: from any position reached in play, the rest of
  // the game always takes at least that many moves.
  for (let n = 1; n <= 200; n++) {
    const level = generateLevel(levelSeed(n), difficultyFor(n));
    for (let seed = 1; seed <= 4; seed++) {
      const rand = createRng(seed);
      let left = [...level.tiles];
      const bounds: number[] = [];
      const movesAt: number[] = [];
      let moves = 0;
      while (left.length) {
        bounds.push(minTapsLeft(level.size, left));
        movesAt.push(moves);
        const options = left.map((t) => applyTap(level.size, level.tiles, left, t)).filter((r) => r !== null);
        if (!options.length) {
          // Only spinners can jam. The game is lost then, so there's no finish to check.
          assert.ok(left.some((t) => t.spin), `level ${n}: no legal tap, and no spinners to blame`);
          break;
        }
        const pick = options[Math.floor(rand() * options.length)]!;
        if (pick.kind !== 'merge') moves++;
        left = pick.left;
      }
      if (left.length) continue;
      bounds.forEach((b, i) => assert.ok(moves - movesAt[i] >= b, `level ${n}: bound ${b} too high`));
    }
  }
});

test('careless play that ignores merges runs out of moves on most levels', () => {
  let short = 0;
  let total = 0;
  for (let n = 11; n <= 210; n++) {
    const level = generateLevel(levelSeed(n), difficultyFor(n));
    // Never merging: every non-chain tile costs a move.
    const taps = level.tiles.filter((t) => !t.chain).length;
    total++;
    if (taps > level.moveLimit) short++;
  }
  assert.ok(short / total > 0.8, `only ${short} of ${total} levels need merges`);
});

test('minTapsLeft counts tiles that can never merge', () => {
  // Row: R R . L  -> the first R can merge into the second; the L can't merge with anything.
  const tiles: Tile[] = [
    { id: 1, row: 0, col: 0, dir: 'R' },
    { id: 2, row: 0, col: 1, dir: 'R' },
    { id: 3, row: 1, col: 3, dir: 'L' },
  ];
  assert.equal(minTapsLeft(4, tiles), 2);
  // Clear the front R first (1 move) and the back one loses its merge: 1 + 2 = 3 moves in all.
  assert.equal(1 + minTapsLeft(4, [tiles[0], tiles[2]]), 3);
});

test('fuse tiles only appear from their start level, buried, never chained or locked', () => {
  for (let n = 1; n < FUSE_START_LEVEL; n++) {
    assert.ok(generateLevel(levelSeed(n), difficultyFor(n)).tiles.every((t) => t.fuse === undefined));
  }
  let fused = 0;
  for (let n = FUSE_START_LEVEL; n <= 300; n++) {
    const level = generateLevel(levelSeed(n), difficultyFor(n));
    for (const t of level.tiles.filter((x) => x.fuse !== undefined)) {
      fused++;
      assert.ok(!t.chain && !t.lock);
      assert.ok(blockersOf(level.size, level.tiles, t).filter((b) => !b.chain).length >= 2);
      assert.ok(t.fuse! >= 3, `level ${n}: fuse ${t.fuse} too short`);
    }
  }
  assert.ok(fused > 250, `expected plenty of fuse tiles, got ${fused}`);
});

test('ignoring a fuse loses the level', () => {
  // Tap everything except what the fuse needs; it should burn out at some point.
  let lost = 0;
  for (let n = FUSE_START_LEVEL; n <= 120; n++) {
    const level = generateLevel(levelSeed(n), difficultyFor(n));
    const fuse = level.tiles.find((t) => t.fuse !== undefined)!;
    const needed = new Set([fuse.id, ...blockersOf(level.size, level.tiles, fuse).map((t) => t.id)]);
    let left = [...level.tiles];
    let moves = 0;
    for (;;) {
      const cleared = clearedByColor(level.tiles, left);
      const tappable = left.filter((t) => !t.chain && !isLocked(t, cleared) && canExit(level.size, left, t));
      const pick = tappable.find((t) => !needed.has(t.id));
      if (!pick) break;
      left = left.filter((t) => t.id !== pick.id);
      moves++;
      for (const wave of resolveChains(level.size, left)) {
        const gone = new Set(wave.map((t) => t.id));
        left = left.filter((t) => !gone.has(t.id));
      }
      if (burntFuse(left, moves)) {
        lost++;
        break;
      }
    }
  }
  assert.ok(lost > 50, `fuses should usually punish ignoring them (lost ${lost} of 75)`);
});

test('a lock opens once enough other tiles of its own color have been cleared', () => {
  const tiles: Tile[] = [
    { id: 0, row: 0, col: 0, dir: 'U', lock: { dir: 'U', count: 2 } },
    { id: 1, row: 1, col: 1, dir: 'U' },
    { id: 2, row: 2, col: 2, dir: 'U' },
    { id: 3, row: 2, col: 0, dir: 'L' },
  ];
  const lock = tiles[0];
  assert.equal(lockRemaining(lock, clearedByColor(tiles, tiles)), 2);
  assert.equal(
    lockRemaining(
      lock,
      clearedByColor(
        tiles,
        tiles.filter((t) => t.id !== 3),
      ),
    ),
    2,
    'wrong color',
  );
  assert.equal(
    lockRemaining(
      lock,
      clearedByColor(
        tiles,
        tiles.filter((t) => t.id !== 1),
      ),
    ),
    1,
  );
  assert.equal(lockRemaining(lock, clearedByColor(tiles, [lock, tiles[3]])), 0);
  assert.equal(isLocked(lock, clearedByColor(tiles, [lock, tiles[3]])), false);
});

test('a blocked tap merges into the tile ahead only if it matches and is free to join', () => {
  const none = { U: 0, D: 0, L: 0, R: 0 };
  const back: Tile = { id: 1, row: 0, col: 3, dir: 'L' };
  const front: Tile = { id: 2, row: 0, col: 1, dir: 'L' };
  const wall: Tile = { id: 3, row: 0, col: 0, dir: 'U' };
  assert.equal(mergeTarget(4, [back, front, wall], back, none)?.id, 2, 'skips empty cells to the matching tile');
  assert.equal(mergeTarget(4, [front, wall], front, none), null, 'different direction ahead: plain block');
  assert.equal(mergeTarget(4, [back], back, none), null, 'clear path: nothing to merge');
  assert.equal(mergeTarget(4, [back, { ...front, chain: true }], back, none), null, 'never into a chain tile');
  const locked = { ...front, lock: { dir: 'L' as const, count: 2 } };
  assert.equal(mergeTarget(4, [back, locked], back, none), null, 'never into a locked tile');
  assert.equal(mergeTarget(4, [back, locked], back, { ...none, L: 2 })?.id, 2, 'an opened lock can be joined');
});

test('merged blocks: weight, members, earliest fuse, points, and lock counting', () => {
  const a: Tile = { id: 1, row: 0, col: 0, dir: 'R', fuse: 9 };
  const b: Tile = { id: 2, row: 0, col: 1, dir: 'R', fuse: 5 };
  const c: Tile = { id: 3, row: 0, col: 2, dir: 'R' };
  const ab = mergeInto(b, a);
  const abc = mergeInto(c, ab);
  assert.equal(weightOf(abc), 3);
  assert.deepEqual(membersOf(abc).map((t) => t.id).sort(), [1, 2, 3]);
  assert.equal(abc.fuse, 5, 'keeps the earliest deadline');
  assert.equal(pointsFor(c), 10);
  assert.equal(pointsFor(ab), 40);
  assert.equal(pointsFor(abc), 90);
  // Tiles inside a block on the board don't count as cleared for locks yet.
  assert.equal(clearedByColor([a, b, c], [abc]).R, 0);
  assert.equal(clearedByColor([a, b, c], []).R, 3);
});

/** Random play that also merges whenever it can; fails if the player ever has no legal tap. */
function randomPlayWithMerges(label: string, seed: number, level: ReturnType<typeof generateLevel>) {
  const rand = createRng(seed);
  let left = [...level.tiles];
  let merges = 0;
  while (left.length) {
    const cleared = clearedByColor(level.tiles, left);
    const open = left.filter((t) => !t.chain && !isLocked(t, cleared));
    const exits = open.filter((t) => canExit(level.size, left, t));
    const joins = open.flatMap((t) => {
      const into = mergeTarget(level.size, left, t, cleared);
      return into ? [{ t, into }] : [];
    });
    assert.ok(exits.length, `${label} (play ${seed}): stuck with ${left.length} tiles and ${merges} merges`);
    if (joins.length && rand() < 0.6) {
      const { t, into } = joins[Math.floor(rand() * joins.length)];
      const block = mergeInto(into, t);
      left = left.filter((x) => x.id !== t.id).map((x) => (x.id === block.id ? block : x));
      merges++;
    } else {
      const pick = exits[Math.floor(rand() * exits.length)];
      left = left.filter((t) => t.id !== pick.id);
    }
    for (const wave of resolveChains(level.size, left)) {
      const gone = new Set(wave.map((t) => t.id));
      left = left.filter((t) => !gone.has(t.id));
    }
  }
  return merges;
}

test('merging never gets a level stuck, even with locks and chains', () => {
  let merges = 0;
  for (let n = 1; n <= 300; n++) {
    const level = generateLevel(levelSeed(n), difficultyFor(n));
    for (let seed = 1; seed <= 6; seed++) merges += randomPlayWithMerges(`level ${n}`, seed, level);
  }
  for (let d = 0; d < 120; d++) {
    const level = generateLevel(dailySeed(new Date(2026, 0, 1 + d)), DAILY_DIFFICULTY);
    for (let seed = 1; seed <= 6; seed++) merges += randomPlayWithMerges(`daily ${d}`, seed, level);
  }
  assert.ok(merges > 1000, `merges should come up often in play (got ${merges})`);
});

test('ice and spinners only appear from their start levels, never on chain or locked tiles', () => {
  for (let n = 1; n < ICE_START_LEVEL; n++) {
    assert.ok(generateLevel(levelSeed(n), difficultyFor(n)).tiles.every((t) => !t.ice && !t.spin), `level ${n}`);
  }
  for (let n = ICE_START_LEVEL; n < SPIN_START_LEVEL; n++) {
    const level = generateLevel(levelSeed(n), difficultyFor(n));
    assert.ok(level.tiles.some((t) => t.ice), `level ${n} should have ice`);
    assert.ok(level.tiles.every((t) => !t.spin), `level ${n} should have no spinners`);
  }
  let spinLevels = 0;
  for (let n = SPIN_START_LEVEL; n <= 300; n++) {
    const level = generateLevel(levelSeed(n), difficultyFor(n));
    if (level.tiles.some((t) => t.spin)) spinLevels++;
    for (const t of level.tiles) {
      if (t.ice || t.spin) assert.ok(!t.chain && !t.lock && t.fuse === undefined, `level ${n}: tile ${t.id}`);
      assert.ok(!(t.ice && t.spin), `level ${n}: tile ${t.id} is both iced and spinning`);
    }
  }
  assert.ok(spinLevels > 160, `spinners should be on nearly every late level (${spinLevels} of 175)`);
  for (let d = 0; d < 60; d++) {
    const daily = generateLevel(dailySeed(new Date(2026, 0, 1 + d)), DAILY_DIFFICULTY);
    assert.ok(daily.tiles.every((t) => !t.ice && !t.spin), 'the Daily stays free of ice and spinners');
  }
});

test('the first tap cracks ice and uses a move, even when the tile is blocked', () => {
  const tiles: Tile[] = [
    { id: 0, row: 0, col: 0, dir: 'R', ice: true },
    { id: 1, row: 0, col: 2, dir: 'U' },
  ];
  const crack = applyTap(3, tiles, tiles, tiles[0])!;
  assert.equal(crack.kind, 'crack');
  assert.equal(crack.left.length, 2, 'cracking removes nothing');
  assert.equal(crack.left[0].ice, undefined);
  assert.equal(applyTap(3, tiles, crack.left, crack.left[0]), null, 'cracked and still blocked: a mistake');
  const free = applyTap(3, tiles, [crack.left[0]], crack.left[0])!;
  assert.equal(free.kind, 'exit');
  assert.equal(minTapsLeft(3, tiles), 3, 'the crack counts toward the moves needed');
});

test('nothing merges into ice, and ice must crack before it can merge', () => {
  const none = { U: 0, D: 0, L: 0, R: 0 };
  const back: Tile = { id: 1, row: 0, col: 3, dir: 'L' };
  const front: Tile = { id: 2, row: 0, col: 1, dir: 'L' };
  assert.equal(mergeTarget(4, [back, { ...front, ice: true }], back, none), null);
  assert.equal(mergeTarget(4, [{ ...back, ice: true }, front], { ...back, ice: true }, none), null);
  // A tile behind an iced one could still merge once the ice cracks.
  assert.equal(minTapsLeft(4, [back, { ...front, ice: true }]), 2);
});

test('spinners turn clockwise after every move but not after merges', () => {
  const tiles: Tile[] = [
    { id: 0, row: 1, col: 1, dir: 'U', spin: true },
    { id: 1, row: 0, col: 1, dir: 'L' },
    { id: 2, row: 3, col: 3, dir: 'D' },
    { id: 3, row: 3, col: 0, dir: 'R' },
    { id: 4, row: 3, col: 1, dir: 'R' },
  ];
  const exit = applyTap(4, tiles, tiles, tiles[2])!;
  assert.equal(exit.left.find((t) => t.id === 0)!.dir, 'R');
  const merge = applyTap(4, tiles, exit.left, exit.left.find((t) => t.id === 3)!)!;
  assert.equal(merge.kind, 'merge');
  assert.equal(merge.left.find((t) => t.id === 0)!.dir, 'R', 'merges are free and don’t turn spinners');
  assert.deepEqual(['U', 'R', 'D', 'L'].map((d) => CLOCKWISE[d as 'U']), ['R', 'D', 'L', 'U']);
});

test('spinners never merge and don’t count toward locks', () => {
  const none = { U: 0, D: 0, L: 0, R: 0 };
  const a: Tile = { id: 1, row: 0, col: 3, dir: 'L' };
  const b: Tile = { id: 2, row: 0, col: 1, dir: 'L', spin: true };
  assert.equal(mergeTarget(4, [a, b], a, none), null, 'nothing merges into a spinner');
  assert.equal(mergeTarget(4, [{ ...b, col: 3 }, { ...a, col: 1 }], { ...b, col: 3 }, none), null, 'a spinner can’t merge');
  assert.equal(clearedByColor([a, b], [a]).L, 0, 'a spinner leaving opens no lock');
});

test('spinners pointing at each other with nothing else to tap are jammed', () => {
  const tiles: Tile[] = [
    { id: 0, row: 0, col: 0, dir: 'R', spin: true },
    { id: 1, row: 0, col: 1, dir: 'L', spin: true },
  ];
  assert.equal(hasMove(2, tiles, tiles), false);
  assert.equal(hasMove(2, tiles, [{ ...tiles[0], dir: 'U' }, tiles[1]]), true);
});

test('every move in a level’s plan is legal, and hints always find a move, on ice and spinner levels', () => {
  for (let n = ICE_START_LEVEL; n <= 300; n += 3) {
    const level = generateLevel(levelSeed(n), difficultyFor(n));
    let left = [...level.tiles];
    for (const id of level.plan) {
      const hint = findHint(level, left);
      assert.ok(hint && applyTap(level.size, level.tiles, left, hint), `level ${n}: hint does nothing`);
      left = applyTap(level.size, level.tiles, left, left.find((t) => t.id === id)!)!.left;
    }
    assert.equal(left.length, 0);
  }
});

test('past Daily Fuses: yesterday back to the first day, newest first, never today', () => {
  const dates = pastDailyDates(new Date(2026, 11, 8)); // Dec 8, 2026
  assert.equal(dates[0], '2026-12-07');
  assert.equal(dates.at(-1), ARCHIVE_START);
  assert.equal(dates.length, 37); // Nov 1 – Dec 7
  assert.ok(!dates.includes('2026-12-08'));
  assert.deepEqual(pastDailyDates(new Date(2026, 10, 1)), []); // nothing before the first day
});

test('a past Daily Fuse is the same board it was on its day', () => {
  const a = dailyLevel('2026-11-15');
  const b = dailyLevel('2026-11-15');
  assert.deepEqual(a.tiles, b.tiles);
  assert.notDeepEqual(a.tiles, dailyLevel('2026-11-16').tiles);
});
