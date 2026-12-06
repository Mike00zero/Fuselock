import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

import {
  applyTap,
  burntFuse,
  clearedByColor,
  findHint,
  fuseMovesLeft,
  hasMove,
  isLocked,
  MAX_MISTAKES,
  membersOf,
  minTapsLeft,
  pointsFor,
  type Level,
  type Tile,
} from './engine';
import { chainSound, mergeSound, playSound } from '@/sound';

/** Gap between chain waves, so a combo reads as a chain reaction. */
const WAVE_MS = 150;

/** How long a tile takes to slide into the tile it merges with. */
export const MERGE_MS = 170;

/** One move, so Undo can put it back exactly. */
type Move = {
  /** The board before the move (spinner directions and ice included). */
  before: Tile[];
  /** Tiles that left the board (or, for a merge, the tile that slid in), plus chain tiles. */
  removed: Tile[];
  /** True for a merge: the first removed tile slid into a block rather than leaving. */
  merged: boolean;
  points: number;
  /** Moves this tap used: 1 to clear a tile or crack ice, 0 to merge. */
  cost: 0 | 1;
};

/** What the last move did, for the message under the board. */
export type LastMove = { kind: 'merge'; size: number } | { kind: 'clear'; size: number; points: number; combo: number };

/** What one continue (after watching an ad, or free with Pro) gives back. */
export const CONTINUE_BONUS = { mistakes: 1, fuseMoves: 3, moves: 5 } as const;

/**
 * `stuck`: the board can no longer be cleared in the moves left (usually a merge was lost).
 * `jammed`: no tile can move at all (spinners pointing into each other).
 */
export type FailReason = 'mistakes' | 'fuse' | 'moves' | 'stuck' | 'jammed';

function haptic(kind: 'tap' | 'chain' | 'blocked' | 'win' | 'fail') {
  if (Platform.OS === 'web') return;
  if (kind === 'tap') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  else if (kind === 'chain') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  else if (kind === 'win') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  else Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
}

type Live = {
  remaining: Tile[];
  /** Moves not undone; drives fuses. */
  movesMade: number;
  /** Moves shown to the player and checked against the move limit. Undo doesn't give them back. */
  moves: number;
  mistakes: number;
  score: number;
  cascading: boolean;
  over: boolean;
};

/** All state for one play-through of a level. */
export function useGame(level: Level) {
  const [remaining, setRemaining] = useState<Tile[]>(level.tiles);
  const [history, setHistory] = useState<Move[]>([]);
  const [moves, setMoves] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [blockedId, setBlockedId] = useState<number | null>(null);
  const [hintId, setHintId] = useState<number | null>(null);
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [finishedAt, setFinishedAt] = useState<number | null>(null);
  const [failed, setFailed] = useState<FailReason | null>(null);
  const [continued, setContinued] = useState(false);
  const [mistakeCap, setMistakeCap] = useState(MAX_MISTAKES);
  const [extraMoves, setExtraMoves] = useState(0);
  const [fuseBonus, setFuseBonus] = useState(0);
  const [cascading, setCascading] = useState(false);
  const [score, setScore] = useState(0);
  const [lastMove, setLastMove] = useState<LastMove | null>(null);
  /** The tile sliding into another right now, and the tile it's joining. */
  const [merging, setMerging] = useState<{ id: number; intoId: number } | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  /**
   * The game as of the latest change, including ones not rendered yet. Two quick taps can
   * land before React re-renders; checking the second against stale state wrongly says
   * "Blocked" for a tile whose path the first tap just cleared.
   */
  const live = useRef<Live>({
    remaining: level.tiles,
    movesMade: 0,
    moves: 0,
    mistakes: 0,
    score: 0,
    cascading: false,
    over: false,
  });
  const limits = useRef({ mistakeCap: MAX_MISTAKES, moveLimit: level.moveLimit, fuseBonus: 0 });

  const clearTimers = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }, []);

  const later = useCallback((ms: number, fn: () => void) => {
    timers.current.push(setTimeout(fn, ms));
  }, []);

  const restart = useCallback(() => {
    clearTimers();
    live.current = {
      remaining: level.tiles,
      movesMade: 0,
      moves: 0,
      mistakes: 0,
      score: 0,
      cascading: false,
      over: false,
    };
    limits.current = { mistakeCap: MAX_MISTAKES, moveLimit: level.moveLimit, fuseBonus: 0 };
    setRemaining(level.tiles);
    setHistory([]);
    setMoves(0);
    setMistakes(0);
    setBlockedId(null);
    setHintId(null);
    setStartedAt(Date.now());
    setFinishedAt(null);
    setFailed(null);
    setContinued(false);
    setMistakeCap(MAX_MISTAKES);
    setExtraMoves(0);
    setFuseBonus(0);
    setCascading(false);
    setScore(0);
    setLastMove(null);
    setMerging(null);
  }, [clearTimers, level]);

  // Screens give each level its own `key`, so a new level always mounts a fresh game.
  useEffect(() => clearTimers, [clearTimers]);

  const lose = useCallback((reason: FailReason) => {
    live.current = { ...live.current, over: true };
    setFailed(reason);
    haptic('fail');
    playSound('fail');
  }, []);

  /** After a move settles: win, burnt fuse, out of moves, or no longer winnable in time. */
  const settle = useCallback(
    (state: Live) => {
      if (state.remaining.length === 0) {
        live.current = { ...state, over: true };
        setFinishedAt(Date.now());
        haptic('win');
        playSound('win');
      } else if (burntFuse(state.remaining, state.movesMade, limits.current.fuseBonus)) {
        lose('fuse');
      } else if (state.moves >= limits.current.moveLimit) {
        lose('moves');
      } else if (!hasMove(level.size, level.tiles, state.remaining)) {
        lose('jammed');
      } else if (state.moves + minTapsLeft(level.size, state.remaining) > limits.current.moveLimit) {
        lose('stuck');
      } else if (
        state.remaining.some((t) => t.fuse !== undefined && fuseMovesLeft(t, state.movesMade, limits.current.fuseBonus) <= 2)
      ) {
        playSound('tick'); // a fuse is about to burn
      }
    },
    [level.size, level.tiles, lose],
  );

  const tap = useCallback(
    (tile: Tile) => {
      const now = live.current;
      const cleared = clearedByColor(level.tiles, now.remaining);
      if (now.over || now.cascading || tile.chain || isLocked(tile, cleared)) return;
      const current = now.remaining.find((t) => t.id === tile.id);
      if (!current) return; // already gone

      const result = applyTap(level.size, level.tiles, now.remaining, current);
      if (!result) {
        const count = now.mistakes + 1;
        live.current = { ...now, mistakes: count };
        setMistakes(count);
        setBlockedId(tile.id);
        haptic('blocked');
        playSound('blocked');
        later(450, () => setBlockedId(null));
        if (count >= limits.current.mistakeCap) lose('mistakes');
        return;
      }

      // A clear takes the tile off the board and uses a move. A merge slides it into the
      // tile ahead, which becomes one bigger block, for free. Either can free a chain tile.
      // Cracking ice also uses a move but removes nothing. Every move turns the spinners.
      const { block, next, waves } = result;
      const cracked = result.kind === 'crack';
      const launched = waves.flat();
      const cost = block ? 0 : 1;
      const points =
        (block || cracked ? 0 : pointsFor(current)) + launched.reduce((sum, t) => sum + pointsFor(t), 0);
      const delay = block ? MERGE_MS : 0;
      const after: Live = {
        ...now,
        remaining: result.left,
        movesMade: now.movesMade + cost,
        moves: now.moves + cost,
        score: now.score + points,
        cascading: delay > 0 || waves.length > 0,
      };
      live.current = after;
      const lockedIn = (tiles: Tile[]) => {
        const c = clearedByColor(level.tiles, tiles);
        return tiles.filter((t) => isLocked(t, c)).length;
      };
      const opened = lockedIn(result.left) < lockedIn(now.remaining);
      const finish = (state: Live) => {
        if (opened && state.remaining.length) playSound('unlock');
        settle(state);
      };

      // While merging, the sliding tile stays drawn until it reaches the block.
      setRemaining(block ? [...next, current] : next);
      setHistory((h) => [
        ...h,
        { before: now.remaining, removed: cracked ? [] : [current, ...launched], merged: !!block, points, cost },
      ]);
      setMoves(after.moves);
      setScore(after.score);
      setHintId(null);
      setLastMove(
        cracked
          ? null
          : block
            ? { kind: 'merge', size: block.merged!.length + 1 }
            : { kind: 'clear', size: current.merged ? current.merged.length + 1 : 1, points, combo: 1 + launched.length },
      );
      if (after.remaining.length) haptic(block ? 'chain' : 'tap');
      playSound(
        cracked ? 'crack' : block ? mergeSound(block.merged!.length + 1) : current.merged ? 'blockClear' : 'slide',
      );
      if (cost && next.some((t) => t.spin)) playSound('spin');

      if (!after.cascading) {
        finish(after);
        return;
      }

      setCascading(true);
      if (block) {
        setMerging({ id: current.id, intoId: block.id });
        later(MERGE_MS, () => {
          setRemaining((r) => r.filter((t) => t.id !== current.id));
          setMerging(null);
        });
      }
      // Play each chain wave a beat apart; taps wait until the reaction finishes.
      waves.forEach((wave, i) => {
        later(delay + WAVE_MS * (i + 1), () => {
          const waveIds = new Set(wave.map((t) => t.id));
          setRemaining((r) => r.filter((t) => !waveIds.has(t.id)));
          if (i < waves.length - 1 || after.remaining.length) haptic('chain');
          playSound(chainSound(i + 1));
        });
      });
      later(delay + WAVE_MS * waves.length, () => {
        live.current = { ...live.current, cascading: false };
        setCascading(false);
        finish(live.current);
      });
    },
    [later, level.size, level.tiles, lose, settle],
  );

  const moveLimit = level.moveLimit + extraMoves;
  // Undo puts the board back but not the move it used, so undoing doesn't beat the move limit.
  const canUndo = history.length > 0 && !finishedAt && !failed && !cascading;
  /** Moves a continue adds: the usual bonus, or enough to make the board winnable again. */
  const continueMoves = Math.max(CONTINUE_BONUS.moves, moves + minTapsLeft(level.size, remaining) - moveLimit + 2);

  /** Puts the board back to before the last move. The move count stays: undoing isn't free. */
  const takeBack = useCallback(() => {
    const last = history[history.length - 1];
    const now = live.current;
    live.current = {
      ...now,
      remaining: last.before,
      movesMade: now.movesMade - last.cost,
      score: now.score - last.points,
    };
    setHistory((h) => h.slice(0, -1));
    setRemaining(last.before);
    playSound('click');
    setScore(live.current.score);
    setHintId(null);
    setLastMove(null);
  }, [history]);

  const undo = useCallback(() => {
    if (canUndo) takeBack();
  }, [canUndo, takeBack]);

  /** One second chance per attempt: more mistakes, more fuse time, or more moves. */
  const continueAfterFail = useCallback(() => {
    if (!failed || continued) return;
    if (failed === 'mistakes') {
      limits.current.mistakeCap += CONTINUE_BONUS.mistakes;
      setMistakeCap(limits.current.mistakeCap);
    } else if (failed === 'fuse') {
      limits.current.fuseBonus += CONTINUE_BONUS.fuseMoves;
      setFuseBonus(limits.current.fuseBonus);
    } else if (failed === 'jammed') {
      // More moves can't help a jam, so the continue takes back the move that caused it.
      if (history.length) takeBack();
    } else {
      limits.current.moveLimit += continueMoves;
      setExtraMoves((x) => x + continueMoves);
    }
    live.current = { ...live.current, over: false };
    setContinued(true);
    setFailed(null);
  }, [continued, continueMoves, failed, history.length, takeBack]);

  /** Highlights a tile that can leave now. Call after the player earned the hint. */
  const revealHint = useCallback(() => {
    const tile = findHint(level, remaining);
    setHintId(tile?.id ?? null);
  }, [level, remaining]);

  /** Order each cell was cleared in, row-major; -1 for cells that never had a tile. */
  const clearOrder = useCallback(() => {
    const order = Array(level.size * level.size).fill(-1);
    // Only tiles that left the board; a merged tile is placed when its block leaves.
    history
      .flatMap((m) => (m.merged ? m.removed.slice(1) : m.removed))
      .flatMap(membersOf)
      .forEach((t, i) => {
        order[t.row * level.size + t.col] = i;
      });
    return order;
  }, [history, level.size]);

  return {
    remaining,
    moves,
    moveLimit,
    mistakes,
    mistakeCap,
    fuseBonus,
    blockedId,
    hintId,
    score,
    lastMove,
    merging,
    /** Moves that count toward burning fuses (Undo takes them back). */
    movesMade: history.reduce((n, m) => n + m.cost, 0),
    won: finishedAt !== null,
    failed,
    canContinue: failed !== null && !continued,
    continueMoves,
    seconds: finishedAt ? Math.round((finishedAt - startedAt) / 1000) : 0,
    canUndo,
    tap,
    undo,
    restart,
    continueAfterFail,
    revealHint,
    clearOrder,
  };
}
