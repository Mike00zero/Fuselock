import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { dateKey } from '@/game/engine';
import { themeFor, type TileTheme } from '@/theme';

// Kept from the app's earlier name so saved progress isn't lost.
const STORAGE_KEY = 'unjam.progress.v1';

export const PRO_DAILY_HINTS = 3;

export type DailyResult = {
  date: string;
  moves: number;
  mistakes: number;
  /** Missing on results saved before scores existed. */
  score?: number;
  seconds: number;
  /** Order each cell was cleared in (row-major, -1 for empty), for the share grid. */
  clearOrder: number[];
  size: number;
};

export type Progress = {
  /** Highest level the player may play. */
  unlocked: number;
  /** Best stars per level number. */
  stars: Record<number, number>;
  /** Best score per level number. */
  bestScores: Record<number, number>;
  streak: number;
  lastDailyDate: string | null;
  daily: DailyResult | null;
  /** Results of past Daily Fuses played later (Pro), by date. They never change the streak. */
  pastDailies: Record<string, DailyResult>;
  isPro: boolean;
  /** Chosen tile and board theme (see TILE_THEMES). */
  tileTheme: string;
  /** Sound effects on or off. */
  soundOn: boolean;
  /** Pro's free hints left today, and the day they were counted for. */
  freeHints: number;
  freeHintsDate: string | null;
};

const initial: Progress = {
  unlocked: 1,
  stars: {},
  bestScores: {},
  streak: 0,
  lastDailyDate: null,
  daily: null,
  pastDailies: {},
  isPro: false,
  tileTheme: 'classic',
  soundOn: true,
  freeHints: PRO_DAILY_HINTS,
  freeHintsDate: null,
};

type ProgressApi = {
  progress: Progress;
  ready: boolean;
  completeLevel: (level: number, stars: number, score: number) => void;
  completeDaily: (result: DailyResult) => void;
  /** Saves a past Daily Fuse result, keeping the best score if it was played before. */
  completePastDaily: (result: DailyResult) => void;
  setTileTheme: (id: string) => void;
  /** The theme to draw with: the chosen one, or Classic if it needs Pro and Pro is gone. */
  theme: TileTheme;
  setPro: (isPro: boolean) => void;
  setSoundOn: (on: boolean) => void;
  /** Uses one of Pro's free hints. Returns false when none are left. */
  spendFreeHint: () => boolean;
  freeHintsLeft: number;
  resetProgress: () => void;
};

const ProgressContext = createContext<ProgressApi | null>(null);

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [progress, setProgress] = useState<Progress>(initial);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (raw) setProgress({ ...initial, ...JSON.parse(raw) });
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  const update = useCallback((fn: (p: Progress) => Progress) => {
    setProgress((prev) => {
      const next = fn(prev);
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const today = dateKey(new Date());
  const freeHintsLeft = progress.freeHintsDate === today ? progress.freeHints : PRO_DAILY_HINTS;

  const api = useMemo<ProgressApi>(
    () => ({
      progress,
      ready,
      freeHintsLeft,
      completeLevel: (level, stars, score) =>
        update((p) => ({
          ...p,
          unlocked: Math.max(p.unlocked, level + 1),
          stars: { ...p.stars, [level]: Math.max(p.stars[level] ?? 0, stars) },
          bestScores: { ...p.bestScores, [level]: Math.max(p.bestScores[level] ?? 0, score) },
        })),
      completeDaily: (result) =>
        update((p) => {
          if (p.lastDailyDate === result.date) return p;
          const yesterday = new Date();
          yesterday.setDate(yesterday.getDate() - 1);
          const continues = p.lastDailyDate === dateKey(yesterday);
          return { ...p, daily: result, lastDailyDate: result.date, streak: continues ? p.streak + 1 : 1 };
        }),
      completePastDaily: (result) =>
        update((p) => {
          const before = p.pastDailies[result.date];
          if (before && (before.score ?? 0) >= (result.score ?? 0)) return p;
          return { ...p, pastDailies: { ...p.pastDailies, [result.date]: result } };
        }),
      setTileTheme: (tileTheme) => update((p) => ({ ...p, tileTheme })),
      theme: themeFor(progress.tileTheme, progress.isPro),
      setPro: (isPro) => update((p) => ({ ...p, isPro })),
      setSoundOn: (soundOn) => update((p) => ({ ...p, soundOn })),
      spendFreeHint: () => {
        if (!progress.isPro || freeHintsLeft <= 0) return false;
        update((p) => ({ ...p, freeHints: freeHintsLeft - 1, freeHintsDate: today }));
        return true;
      },
      resetProgress: () => update(() => initial),
    }),
    [progress, ready, freeHintsLeft, today, update],
  );

  return <ProgressContext.Provider value={api}>{children}</ProgressContext.Provider>;
}

export function useProgress() {
  const ctx = useContext(ProgressContext);
  if (!ctx) throw new Error('useProgress must be used inside ProgressProvider');
  return ctx;
}

/** Streak as the player sees it: it lapses if they missed yesterday's Daily Fuse. */
export function displayStreak(p: Progress): number {
  if (!p.lastDailyDate) return 0;
  const today = dateKey(new Date());
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (p.lastDailyDate === today || p.lastDailyDate === dateKey(yesterday)) return p.streak;
  return 0;
}
