import { Redirect, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';

import { chapterFor } from '@/game/chapters';
import { difficultyFor, generateLevel, levelSeed } from '@/game/engine';
import { GameScreen } from '@/screens/game';
import { useProgress } from '@/store/progress';

export default function LevelRoute() {
  const { n } = useLocalSearchParams<{ n: string }>();
  const { progress } = useProgress();
  const levelNumber = Math.max(1, parseInt(n ?? '1', 10) || 1);
  const level = useMemo(() => generateLevel(levelSeed(levelNumber), difficultyFor(levelNumber)), [levelNumber]);

  if (levelNumber > progress.unlocked) return <Redirect href={`/level/${progress.unlocked}`} />;

  return (
    <GameScreen
      key={levelNumber}
      mode="level"
      levelNumber={levelNumber}
      level={level}
      chapterName={`Chapter ${chapterFor(levelNumber).number} · ${chapterFor(levelNumber).name}`}
    />
  );
}
