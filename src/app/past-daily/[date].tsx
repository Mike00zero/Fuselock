import { Redirect, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';

import { dailyLevel, dateKey, pastDailyDates } from '@/game/engine';
import { GameScreen } from '@/screens/game';
import { useProgress } from '@/store/progress';

/** A past day's Daily Fuse, played from the archive (Pro). It doesn't change the streak. */
export default function PastDailyRoute() {
  const { date } = useLocalSearchParams<{ date: string }>();
  const { progress } = useProgress();
  const valid = useMemo(() => pastDailyDates(new Date()).includes(date), [date]);
  const level = useMemo(() => (valid ? dailyLevel(date) : null), [date, valid]);

  if (!progress.isPro) return <Redirect href="/pro" />;
  if (!level) return <Redirect href={date === dateKey(new Date()) ? '/daily' : '/daily-archive'} />;

  return <GameScreen key={date} mode="daily" level={level} date={date} />;
}
