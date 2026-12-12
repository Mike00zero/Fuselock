import { router } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Board } from '@/components/board';
import { BackIcon, HintIcon, RestartIcon, SoundIcon, StarIcon, UndoIcon } from '@/components/icons';
import { Button, IconButton, Txt } from '@/components/ui';
import {
  CHAIN_START_LEVEL,
  dateKey,
  FUSE_START_LEVEL,
  fuseMovesLeft,
  ICE_START_LEVEL,
  SPIN_START_LEVEL,
  LOCK_START_LEVEL,
  MAX_MISTAKES,
  clearedByColor,
  lockRemaining,
  MERGE_START_LEVEL,
  starGoals,
  starsFor,
  weightOf,
  type Level,
} from '@/game/engine';
import { CONTINUE_BONUS, useGame, type FailReason } from '@/game/use-game';
import { maybeShowInterstitial, showRewardedAd } from '@/monetization';
import { playSound, setSoundEnabled } from '@/sound';
import { useProgress } from '@/store/progress';
import { colors, colorTilesLeft, fonts, radius } from '@/theme';
import { formatDayKey } from '@/utils/dates';
import { plural } from '@/utils/plural';

type Props =
  | {
      mode: 'level';
      levelNumber: number;
      level: Level;
      chapterName: string;
      /** Dev-only test play: nothing is saved (no stars, scores or unlocks) and no ads. */
      testMode?: boolean;
    }
  | {
      mode: 'daily';
      level: Level;
      /** A past day's Daily Fuse from the archive (Pro). Unset for today's. */
      date?: string;
    };

export function GameScreen(props: Props) {
  const { level } = props;
  const game = useGame(level);
  const goals = starGoals(level, game);
  const stars = starsFor(goals);
  const levelGoal = (text: string, met: boolean, a11y: string) =>
    props.mode === 'level' ? { text, met, a11y } : undefined;
  const { progress, theme, completeLevel, completeDaily, completePastDaily, spendFreeHint, freeHintsLeft, setSoundOn } =
    useProgress();
  const introTip = introFor(props.mode === 'level' ? props.levelNumber : null);
  const [tip, setTip] = useState(introTip);
  const [loadingHint, setLoadingHint] = useState(false);
  const recorded = useRef(false);
  const bestSoFar = () => (props.mode === 'level' ? (progress.bestScores[props.levelNumber] ?? 0) : 0);
  /** Best score before this attempt, to call out a new best. */
  const [prevBest, setPrevBest] = useState(bestSoFar);

  const last = game.lastMove;
  const celebration =
    tip !== '' || !last
      ? null
      : last.kind === 'merge'
        ? `Merged ×${last.size}! Free move, and ${last.size}× points when it clears.`
        : last.size > 1
          ? `×${last.size} block cleared! +${last.points}`
          : last.combo >= 2
            ? `Chain combo ×${last.combo}! +${last.points}`
            : null;
  const showCombo = celebration !== null;
  const fuseLeft = Math.min(
    ...game.remaining.filter((t) => t.fuse !== undefined).map((t) => fuseMovesLeft(t, game.movesMade, game.fuseBonus)),
  );
  const fuseWarning = Number.isFinite(fuseLeft) && fuseLeft <= 2;
  const shownTip =
    game.blockedId !== null
      ? 'Blocked! Something is in its way.'
      : showCombo
        ? celebration
        : tip === '' && fuseWarning
          ? fuseLeft === 1
            ? 'Fuse burning! Clear it with your next move.'
            : 'Fuse burning! Clear it within 2 moves.'
          : tip;

  function restart() {
    recorded.current = false;
    setPrevBest(bestSoFar());
    setTip(introTip);
    game.restart();
  }

  // Record the result once when the board is cleared.
  useEffect(() => {
    if (!game.won || recorded.current) return;
    recorded.current = true;
    if (props.mode === 'level') {
      if (props.testMode) return;
      completeLevel(props.levelNumber, stars, game.score);
    } else {
      const result = {
        date: props.date ?? dateKey(new Date()),
        moves: game.moves,
        mistakes: game.mistakes,
        score: game.score,
        seconds: game.seconds,
        clearOrder: game.clearOrder(),
        size: level.size,
      };
      if (props.date) {
        // A past day from the archive: saved on its own, never counted toward the streak.
        completePastDaily(result);
        router.replace(`/daily-result?date=${props.date}`);
      } else {
        completeDaily(result);
        router.replace('/daily-result');
      }
    }
  });

  async function onContinue() {
    if (!progress.isPro) {
      const earned = await showRewardedAd();
      if (!earned) return;
    }
    setTip('');
    game.continueAfterFail();
  }

  async function onHint() {
    if (loadingHint || game.won || game.failed) return;
    if (spendFreeHint()) {
      game.revealHint();
      setTip('Pro hint used. Try the glowing tile.');
      return;
    }
    setLoadingHint(true);
    const earned = await showRewardedAd();
    setLoadingHint(false);
    if (earned) {
      game.revealHint();
      setTip('Try the glowing tile.');
    }
  }

  const title = props.mode === 'level' ? `Level ${props.levelNumber}` : 'Daily Fuse';
  const subtitle =
    props.mode === 'level'
      ? props.chapterName
      : props.date
        ? `Past Fuse · ${formatDayKey(props.date)}`
        : 'Same board for everyone';
  const hintBadge = progress.isPro && freeHintsLeft > 0 ? String(freeHintsLeft) : 'AD';

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <IconButton label="Back" onPress={() => router.back()}>
          <BackIcon color={colors.text} />
        </IconButton>
        <View style={styles.headerTitle}>
          <Txt variant="label">{subtitle}</Txt>
          <Txt style={{ fontFamily: fonts.display, fontSize: 26 }}>{title}</Txt>
        </View>
        <IconButton
          label={progress.soundOn ? 'Turn sound off' : 'Turn sound on'}
          onPress={() => {
            const on = !progress.soundOn;
            setSoundOn(on);
            if (on) {
              setSoundEnabled(true);
              playSound('click'); // so you hear that it's back on
            }
          }}>
          <SoundIcon muted={!progress.soundOn} color={progress.soundOn ? colors.text : colors.muted} />
        </IconButton>
      </View>

      <View style={styles.stats}>
        {/* Levels show their three star goals under the stats; the Daily Fuse has no stars. */}
        <Stat
          label="Score"
          value={game.score.toLocaleString()}
          goal={levelGoal(level.targetScore.toLocaleString(), goals.targetScore, `Target ${level.targetScore} points`)}
        />
        <Stat label="Tiles" value={String(game.remaining.reduce((n, t) => n + weightOf(t), 0))} />
        <Stat
          label="Moves"
          value={`${game.moves}/${game.moveLimit}`}
          warn={game.moveLimit - game.moves <= 2}
          goal={levelGoal(`par ${level.par}`, goals.parMoves, `Par ${level.par} moves`)}
        />
        <Stat
          label="Mistakes"
          value={`${game.mistakes}/${game.mistakeCap}`}
          warn={game.mistakeCap - game.mistakes <= 1}
          goal={levelGoal('none', goals.noMistakes, 'No mistakes')}
        />
      </View>

      <Board
        level={level}
        remaining={game.remaining}
        blockedId={game.blockedId}
        hintId={game.hintId}
        movesMade={game.movesMade}
        fuseBonus={game.fuseBonus}
        merging={game.merging}
        onTap={(t) => {
          const wait = lockRemaining(t, clearedByColor(level.tiles, game.remaining));
          if (wait > 0 && t.lock) {
            setTip(`Locked. Clear ${colorTilesLeft(t.lock.dir, wait, theme)} to open it.`);
            return;
          }
          if (t.chain) {
            setTip('Chain tiles launch by themselves. Clear the way and watch.');
            return;
          }
          setTip('');
          game.tap(t);
        }}
      />

      <Txt
        variant="caption"
        style={[styles.tip, showCombo && styles.combo, !showCombo && fuseWarning && tip === '' && styles.warn]}
        accessibilityLiveRegion="polite">
        {shownTip}
      </Txt>

      <View style={styles.controls}>
        <Control label="Undo" onPress={game.undo} disabled={!game.canUndo}>
          <UndoIcon color={colors.text} />
        </Control>
        <Button
          tone="primary"
          style={styles.control}
          onPress={onHint}
          disabled={loadingHint}
          accessibilityLabel={`Hint, ${hintBadge === 'AD' ? 'watch an ad' : `${hintBadge} free left`}`}>
          <HintIcon color={colors.ink} />
          <Txt style={[styles.controlText, { color: colors.ink, fontFamily: fonts.bodySemi }]}>
            {loadingHint ? 'Loading…' : 'Hint'}
          </Txt>
          <View style={styles.badge}>
            <Txt style={styles.badgeText}>{hintBadge}</Txt>
          </View>
        </Button>
        <Control label="Restart" onPress={restart}>
          <RestartIcon color={colors.text} />
        </Control>
      </View>

      {game.won && props.mode === 'level' && (
        <Animated.View entering={FadeIn.duration(200)} style={styles.scrim}>
          <Animated.View entering={ZoomIn.springify()} style={styles.winCard}>
            <View style={{ flexDirection: 'row', gap: 8 }} accessibilityLabel={`${stars} of 3 stars`}>
              {[0, 1, 2].map((i) => (
                <StarIcon key={i} size={44} fill={i < stars ? colors.sun : 'none'} />
              ))}
            </View>
            <Txt variant="display">Board clear!</Txt>
            <View style={{ alignItems: 'center' }}>
              <Txt style={{ fontFamily: fonts.display, fontSize: 34, color: colors.sun }}>
                {game.score.toLocaleString()}
              </Txt>
              <Txt variant="caption" style={{ fontSize: 13 }}>
                {game.score > prevBest && prevBest > 0
                  ? 'New best score!'
                  : prevBest > 0
                    ? `Best: ${prevBest.toLocaleString()}`
                    : 'points'}
              </Txt>
            </View>
            {/* One star per goal met, so the player can see what a replay needs. */}
            <View style={{ alignSelf: 'stretch', gap: 8, marginBottom: 12 }}>
              <Goal met={goals.noMistakes} label="No mistakes" detail={plural(game.mistakes, 'mistake')} />
              <Goal met={goals.parMoves} label={`Par ${level.par} moves`} detail={plural(game.moves, 'move')} />
              <Goal
                met={goals.targetScore}
                label={`${level.targetScore.toLocaleString()} points`}
                detail={game.score.toLocaleString()}
              />
            </View>
            <Button
              tone="mint"
              style={{ alignSelf: 'stretch' }}
              onPress={async () => {
                // The between-levels ad shows here, once the player has seen their result. Whatever
                // happens with the ad, the player always moves on to the next level.
                try {
                  if (!props.testMode) await maybeShowInterstitial(props.levelNumber, progress.isPro);
                } finally {
                  router.replace(`/level/${props.levelNumber + 1}${props.testMode ? '?test=1' : ''}`);
                }
              }}>
              <Txt style={{ fontFamily: fonts.displaySemi, fontSize: 20, color: colors.ink }}>Next level</Txt>
            </Button>
            {stars < 3 && (
              <Button tone="ghost" style={{ alignSelf: 'stretch', minHeight: 48 }} onPress={restart}>
                <Txt style={{ fontFamily: fonts.bodyMedium }}>Replay for 3 stars</Txt>
              </Button>
            )}
          </Animated.View>
        </Animated.View>
      )}

      {game.failed && (
        <Animated.View entering={FadeIn.duration(200)} style={styles.scrim}>
          <Animated.View entering={ZoomIn.springify()} style={styles.winCard}>
            <Txt variant="display" style={{ textAlign: 'center' }}>
              {FAIL_COPY[game.failed].title}
            </Txt>
            <Txt variant="caption" style={{ fontSize: 15, textAlign: 'center' }}>
              {FAIL_COPY[game.failed].body}
            </Txt>
            {game.canContinue && (
              <Button tone="primary" style={{ alignSelf: 'stretch', gap: 2 }} onPress={onContinue}>
                <Txt style={{ fontFamily: fonts.displaySemi, fontSize: 20, color: colors.ink }}>
                  {FAIL_COPY[game.failed].continue.replace('{n}', String(game.continueMoves))}
                </Txt>
                <Txt style={{ fontFamily: fonts.bodySemi, fontSize: 12, color: colors.ink }}>
                  {progress.isPro ? 'Free with Pro' : 'Watch an ad'}
                </Txt>
              </Button>
            )}
            <Button tone="mint" style={{ alignSelf: 'stretch' }} onPress={restart}>
              <Txt style={{ fontFamily: fonts.displaySemi, fontSize: 20, color: colors.ink }}>Try again</Txt>
            </Button>
          </Animated.View>
        </Animated.View>
      )}
    </SafeAreaView>
  );
}

const FAIL_COPY: Record<FailReason, { title: string; body: string; continue: string }> = {
  mistakes: {
    title: 'Too many mistakes',
    body: `${MAX_MISTAKES} blocked taps and you’re out. Look along each arrow before you tap.`,
    continue: `Keep going (+${CONTINUE_BONUS.mistakes} mistake)`,
  },
  fuse: {
    title: 'Fuse burned out',
    body: 'A fuse tile wasn’t cleared in time. Clear the tiles blocking it first.',
    continue: `Keep going (+${CONTINUE_BONUS.fuseMoves} fuse moves)`,
  },
  moves: {
    title: 'Out of moves',
    body: 'Every clear uses a move, even if you undo it. Merges are free, so merge before you clear.',
    continue: 'Keep going (+{n} moves)',
  },
  stuck: {
    title: 'Stuck!',
    body: 'There’s no way to clear the board in the moves left. A tile you cleared was needed for a merge.',
    continue: 'Keep going (+{n} moves)',
  },
  jammed: {
    title: 'Jammed!',
    body: 'No tile can move: the spinners left are pointing into other tiles, so they’ll never turn again.',
    continue: 'Take back your last move',
  },
};

function introFor(levelNumber: number | null) {
  if (levelNumber === 1) return `Tap an arrow to slide it off. Watch your moves, and ${MAX_MISTAKES} mistakes and you’re out.`;
  if (levelNumber === MERGE_START_LEVEL)
    return 'Merge: tap an arrow stuck behind its own color. Merges are free, and you’ll need them to beat the move limit.';
  if (levelNumber === CHAIN_START_LEVEL)
    return 'New: chain tiles (double arrows) launch by themselves once their path is clear.';
  if (levelNumber === LOCK_START_LEVEL)
    return 'New: a locked tile opens once you clear the number shown of other tiles in its color.';
  if (levelNumber === FUSE_START_LEVEL) return 'New: clear fuse tiles before their countdown reaches 0.';
  if (levelNumber === ICE_START_LEVEL)
    return 'New: iced tiles. Your first tap cracks the ice and uses a move, then it slides like any tile.';
  if (levelNumber === SPIN_START_LEVEL)
    return 'New: purple spinners turn a quarter turn after every move. Tap one when it points at a clear path.';
  return 'Tap an arrow to slide it off the board.';
}

/**
 * A box in the stats row. `goal` is a star goal shown under the value: its star is gold while
 * the player is meeting it (or, for the score, once they've reached it) and grey otherwise.
 */
function Stat({
  label,
  value,
  warn,
  goal,
}: {
  label: string;
  value: string;
  warn?: boolean;
  goal?: { text: string; met: boolean; a11y: string };
}) {
  return (
    <View style={styles.stat}>
      <Txt variant="caption" style={{ fontSize: 12 }}>
        {label}
      </Txt>
      <Txt
        numberOfLines={1}
        adjustsFontSizeToFit
        style={{ fontFamily: fonts.displaySemi, fontSize: 20, color: warn ? colors.coral : colors.text }}>
        {value}
      </Txt>
      {goal && (
        <View style={styles.goal} accessibilityLabel={`${goal.a11y}: ${goal.met ? 'on track' : 'missed'}`}>
          <StarIcon size={11} color={goal.met ? colors.sun : colors.muted} fill={goal.met ? colors.sun : 'none'} />
          <Txt numberOfLines={1} adjustsFontSizeToFit style={[styles.goalText, goal.met && { color: colors.sun }]}>
            {goal.text}
          </Txt>
        </View>
      )}
    </View>
  );
}

/** One star goal on the level-complete card: a small star, the goal, and how the player did. */
function Goal({ met, label, detail }: { met: boolean; label: string; detail: string }) {
  return (
    <View
      style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}
      accessibilityLabel={`${label}: ${met ? 'done' : 'missed'}, ${detail}`}>
      <StarIcon size={18} color={met ? colors.sun : colors.muted} fill={met ? colors.sun : 'none'} />
      <Txt style={{ flex: 1, fontFamily: fonts.bodyMedium, fontSize: 15, color: met ? colors.text : colors.muted }}>
        {label}
      </Txt>
      <Txt variant="caption" style={{ fontSize: 14 }}>
        {detail}
      </Txt>
    </View>
  );
}

function Control({
  label,
  onPress,
  disabled,
  children,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <Button tone="surface" style={styles.control} onPress={onPress} disabled={disabled} accessibilityLabel={label}>
      {children}
      <Txt style={styles.controlText}>{label}</Txt>
    </Button>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.ground, paddingHorizontal: 20, gap: 18 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 8 },
  headerTitle: { alignItems: 'center', gap: 2 },
  stats: { flexDirection: 'row', gap: 8 },
  stat: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingVertical: 10,
    paddingHorizontal: 10,
    gap: 2,
  },
  goal: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  goalText: { flexShrink: 1, fontFamily: fonts.bodySemi, fontSize: 11, color: colors.muted },
  tip: { textAlign: 'center', fontSize: 14, minHeight: 20 },
  combo: { fontFamily: fonts.display, fontSize: 20, color: colors.sun },
  warn: { fontFamily: fonts.bodySemi, color: colors.coral },
  controls: { flexDirection: 'row', gap: 10, marginTop: 'auto', paddingBottom: 12 },
  control: { flex: 1, minHeight: 64, gap: 4 },
  controlText: { fontSize: 13, fontFamily: fonts.bodyMedium },
  badge: {
    position: 'absolute',
    top: -8,
    right: -4,
    backgroundColor: colors.text,
    borderRadius: 10,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  badgeText: { fontSize: 11, fontFamily: fonts.bodySemi, color: colors.ink },
  scrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.scrim,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  winCard: {
    // A set width, not auto side margins: those shrink the card to its content on iOS.
    width: '100%',
    maxWidth: 400,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    paddingVertical: 32,
    paddingHorizontal: 24,
    alignItems: 'center',
    gap: 16,
  },
});
