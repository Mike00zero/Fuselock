import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

import {
  burntFuse,
  canExit,
  clearedByColor,
  findHint,
  isLocked,
  MAX_MISTAKES,
  resolveChains,
  type Level,
  type Tile,
} from './engine';

/** Gap between chain waves, so a combo reads as a chain reaction. */
const WAVE_MS = 150;

/** What one continue (after watching an ad, or free with Pro) gives back. */
export const CONTINUE_BONUS = { mistakes: 1, fuseMoves: 3, moves: 5 } as const;

export type FailReason = 'mistakes' | 'fuse' | 'moves';

function haptic(kind: 'tap' | 'chain' | 'blocked' | 'win' | 'fail') {
  if (Platform.OS === 'web') return;
  if (kind === 'tap') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  else if (kind === 'chain') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  else if (kind === 'win') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  else Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
}

type Live = {
  remaining: Tile[];
  /** Taps that removed tiles (Undo takes them back); drives fuses. */
  movesMade: number;
  /** Moves shown to the player and checked against the move limit: taps plus undos. */
  moves: number;
  mistakes: number;
  cascading: boolean;
  over: boolean;
};

/** All state for one play-through of a level. */
export function useGame(level: Level) {
  const [remaining, setRemaining] = useState<Tile[]>(level.tiles);
  /** One entry per move: the tapped tile followed by any chain tiles it set off. */
  const [history, setHistory] = useState<Tile[][]>([]);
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
  /** Tiles launched by the last move (1 = no chain). */
  const [combo, setCombo] = useState(0);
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
    setCombo(0);
  }, [clearTimers, level]);

  // Screens give each level its own `key`, so a new level always mounts a fresh game.
  useEffect(() => clearTimers, [clearTimers]);

  const lose = useCallback((reason: FailReason) => {
    live.current = { ...live.current, over: true };
    setFailed(reason);
    haptic('fail');
  }, []);

  /** After a move settles: win, burnt fuse, or out of moves. */
  const settle = useCallback(
    (state: Live) => {
      if (state.remaining.length === 0) {
        live.current = { ...state, over: true };
        setFinishedAt(Date.now());
        haptic('win');
      } else if (burntFuse(state.remaining, state.movesMade, limits.current.fuseBonus)) {
        lose('fuse');
      } else if (state.moves >= limits.current.moveLimit) {
        lose('moves');
      }
    },
    [lose],
  );

  const tap = useCallback(
    (tile: Tile) => {
      const now = live.current;
      if (now.over || now.cascading || tile.chain || isLocked(tile, clearedByColor(level.tiles, now.remaining))) return;
      if (!now.remaining.some((t) => t.id === tile.id)) return; // already gone
      if (!canExit(level.size, now.remaining, tile)) {
        const count = now.mistakes + 1;
        live.current = { ...now, mistakes: count };
        setMistakes(count);
        setBlockedId(tile.id);
        haptic('blocked');
        later(450, () => setBlockedId(null));
        if (count >= limits.current.mistakeCap) lose('mistakes');
        return;
      }

      const next = now.remaining.filter((t) => t.id !== tile.id);
      const waves = resolveChains(level.size, next);
      const launched = waves.flat();
      const gone = new Set(launched.map((t) => t.id));
      const after: Live = {
        ...now,
        remaining: next.filter((t) => !gone.has(t.id)),
        movesMade: now.movesMade + 1,
        moves: now.moves + 1,
        cascading: waves.length > 0,
      };
      live.current = after;

      setRemaining(next);
      setHistory((h) => [...h, [tile, ...launched]]);
      setMoves(after.moves);
      setHintId(null);
      setCombo(1 + launched.length);
      if (after.remaining.length) haptic('tap');

      if (!waves.length) {
        settle(after);
        return;
      }

      // Play each wave a beat apart; taps wait until the reaction finishes.
      setCascading(true);
      waves.forEach((wave, i) => {
        later(WAVE_MS * (i + 1), () => {
          const waveIds = new Set(wave.map((t) => t.id));
          setRemaining((r) => r.filter((t) => !waveIds.has(t.id)));
          if (i < waves.length - 1) {
            haptic('chain');
            return;
          }
          if (after.remaining.length) haptic('chain');
          live.current = { ...live.current, cascading: false };
          setCascading(false);
          settle(live.current);
        });
      });
    },
    [later, level.size, level.tiles, lose, settle],
  );

  const moveLimit = level.moveLimit + extraMoves;
  // Undo costs a move, so it's off when it would use the last one.
  const canUndo = history.length > 0 && !finishedAt && !failed && !cascading && moves + 1 < moveLimit;

  const undo = useCallback(() => {
    if (!canUndo) return;
    const last = history[history.length - 1];
    const now = live.current;
    live.current = {
      ...now,
      remaining: [...now.remaining, ...last],
      movesMade: now.movesMade - 1,
      moves: now.moves + 1,
    };
    setHistory((h) => h.slice(0, -1));
    setRemaining((r) => [...r, ...last]);
    setMoves(now.moves + 1);
    setHintId(null);
    setCombo(0);
  }, [canUndo, history]);

  /** One second chance per attempt: more mistakes, more fuse time, or more moves. */
  const continueAfterFail = useCallback(() => {
    if (!failed || continued) return;
    if (failed === 'mistakes') {
      limits.current.mistakeCap += CONTINUE_BONUS.mistakes;
      setMistakeCap(limits.current.mistakeCap);
    } else if (failed === 'fuse') {
      limits.current.fuseBonus += CONTINUE_BONUS.fuseMoves;
      setFuseBonus(limits.current.fuseBonus);
    } else {
      limits.current.moveLimit += CONTINUE_BONUS.moves;
      setExtraMoves((x) => x + CONTINUE_BONUS.moves);
    }
    live.current = { ...live.current, over: false };
    setContinued(true);
    setFailed(null);
  }, [continued, failed]);

  /** Highlights a tile that can leave now. Call after the player earned the hint. */
  const revealHint = useCallback(() => {
    const tile = findHint(level, remaining);
    setHintId(tile?.id ?? null);
  }, [level, remaining]);

  /** Order each cell was cleared in, row-major; -1 for cells that never had a tile. */
  const clearOrder = useCallback(() => {
    const order = Array(level.size * level.size).fill(-1);
    history.flat().forEach((t, i) => {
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
    combo,
    /** Moves that count toward burning fuses (Undo takes them back). */
    movesMade: history.length,
    won: finishedAt !== null,
    failed,
    canContinue: failed !== null && !continued,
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
