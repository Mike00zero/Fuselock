import { Redirect } from 'expo-router';
import { useMemo } from 'react';

import { DAILY_DIFFICULTY, dailySeed, dateKey, generateLevel } from '@/game/engine';
import { GameScreen } from '@/screens/game';
import { useProgress } from '@/store/progress';

export default function DailyRoute() {
  const { progress } = useProgress();
  const today = dateKey(new Date());
  const level = useMemo(() => {
    const [y, m, d] = today.split('-').map(Number);
    return generateLevel(dailySeed(new Date(y, m - 1, d)), DAILY_DIFFICULTY);
  }, [today]);

  if (progress.lastDailyDate === today) return <Redirect href="/daily-result" />;

  return <GameScreen key={today} mode="daily" level={level} />;
}
