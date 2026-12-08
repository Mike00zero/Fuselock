import { dateFromKey } from '@/game/engine';

/** "Sun, Dec 7" for a date key like "2026-12-07", in the player's own language. */
export function formatDayKey(key: string) {
  return dateFromKey(key).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}
