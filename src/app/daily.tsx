import { Redirect } from 'expo-router';
import { useMemo } from 'react';

import { dailyLevel, dateKey } from '@/game/engine';
import { GameScreen } from '@/screens/game';
import { useProgress } from '@/store/progress';

export default function DailyRoute() {
  const { progress } = useProgress();
  const today = dateKey(new Date());
  const level = useMemo(() => dailyLevel(today), [today]);

  if (progress.lastDailyDate === today) return <Redirect href="/daily-result" />;

  return <GameScreen key={today} mode="daily" level={level} />;
}
