import { Redirect, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';

import { chapterFor } from '@/game/chapters';
import { difficultyFor, generateLevel, levelSeed } from '@/game/engine';
import { GameScreen } from '@/screens/game';
import { useProgress } from '@/store/progress';

export default function LevelRoute() {
  const { n, test } = useLocalSearchParams<{ n: string; test?: string }>();
  const { progress } = useProgress();
  const levelNumber = Math.max(1, parseInt(n ?? '1', 10) || 1);
  const level = useMemo(() => generateLevel(levelSeed(levelNumber), difficultyFor(levelNumber)), [levelNumber]);
  // Development builds only: `?test=1` opens any level without unlocking it, and saves nothing.
  const testMode = __DEV__ && test === '1';
  const chapter = chapterFor(levelNumber);

  if (levelNumber > progress.unlocked && !testMode) return <Redirect href={`/level/${progress.unlocked}`} />;

  return (
    <GameScreen
      key={levelNumber}
      mode="level"
      levelNumber={levelNumber}
      level={level}
      testMode={testMode}
      chapterName={`${testMode ? 'Test mode · ' : ''}Chapter ${chapter.number} · ${chapter.name}`}
    />
  );
}
