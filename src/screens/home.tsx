import { router } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ArrowIcon, CalendarIcon, CrownIcon, FlameIcon, LockIcon, PaletteIcon } from '@/components/icons';
import { Txt } from '@/components/ui';
import { chapterFor } from '@/game/chapters';
import { dateKey } from '@/game/engine';
import { adsDiagnostics, openAdInspector } from '@/monetization';
import { displayStreak, useProgress } from '@/store/progress';
import { colors, fonts, radius } from '@/theme';

const NODE = 64;
const ZIGZAG = [0, 1, 2, 1]; // left, center, right, center…

export function HomeScreen() {
  const { progress } = useProgress();
  const current = progress.unlocked;
  const chapter = chapterFor(current);
  const streak = displayStreak(progress);
  const playedToday = progress.lastDailyDate === dateKey(new Date());
  const countdown = useCountdown();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  const levels = Array.from({ length: chapter.last - chapter.first + 1 }, (_, i) => chapter.first + i);
  const chapterStars = levels.reduce((sum, n) => sum + (progress.stars[n] ?? 0), 0);
  const done = levels.filter((n) => n < current).length;

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.top}>
        <View style={styles.brandRow}>
          {/* Long-press the title for the hidden ad diagnostics (for checking ads on a real phone). */}
          <Pressable style={styles.brand} onLongPress={showAdsDiagnostics} delayLongPress={1500}>
            <View style={styles.logo}>
              <View style={{ transform: [{ rotate: '90deg' }] }}>
                <ArrowIcon size={24} color={colors.ink} />
              </View>
            </View>
            <Txt style={{ fontFamily: fonts.display, fontSize: 30 }}>Fuselock</Txt>
          </Pressable>
          <View style={styles.streak} accessibilityLabel={`${streak} day streak`}>
            <FlameIcon />
            <Txt style={{ fontFamily: fonts.bodySemi }}>{streak} day streak</Txt>
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={playedToday ? 'See today’s Daily Fuse result' : 'Play today’s Daily Fuse'}
          onPress={() => router.push(playedToday ? '/daily-result' : '/daily')}
          style={({ pressed }) => [styles.daily, pressed && { transform: [{ scale: 0.98 }] }]}>
          <View style={styles.dailyIcon}>
            <CalendarIcon color={colors.text} size={28} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt style={[styles.dailyLabel]}>Daily Fuse · {formatDay(new Date())}</Txt>
            <Txt style={{ fontFamily: fonts.displaySemi, fontSize: 19, color: colors.ink }}>
              {playedToday ? 'Solved! See your result' : 'Same board for everyone'}
            </Txt>
            <Txt style={{ fontSize: 13, color: colors.ink }}>New puzzle in {countdown}</Txt>
          </View>
          <View style={styles.dailyPlay}>
            <Txt style={{ fontFamily: fonts.bodySemi }}>{playedToday ? 'View' : 'Play'}</Txt>
          </View>
        </Pressable>

        <View style={styles.chapterRow}>
          <View>
            <Txt variant="label">Chapter {chapter.number}</Txt>
            <Txt variant="title" style={{ fontSize: 24 }}>
              {chapter.name}
            </Txt>
          </View>
          <Txt variant="caption" style={{ fontSize: 14 }}>
            {done} / {levels.length} levels · {chapterStars} ★
          </Txt>
        </View>
        {__DEV__ && <DevLevelJump />}
      </View>

      <ScrollView
        ref={scroll}
        style={{ flex: 1 }}
        contentContainerStyle={styles.path}
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}>
        {/* Bottom of the path is the first level, so render top-down from the last. */}
        {[...levels].reverse().map((n) => {
          const slot = ZIGZAG[(n - chapter.first) % ZIGZAG.length];
          const align = slot === 0 ? 'flex-start' : slot === 2 ? 'flex-end' : 'center';
          return (
            <View key={n} style={[styles.nodeRow, { alignItems: align }]}>
              <LevelNode n={n} current={current} stars={progress.stars[n] ?? 0} />
            </View>
          );
        })}
      </ScrollView>

      <SafeAreaView edges={['bottom']} style={styles.nav}>
        <NavItem label="Play" active onPress={() => router.push(`/level/${current}`)}>
          <ArrowIcon size={22} color={colors.sun} />
        </NavItem>
        <NavItem label="Daily" onPress={() => router.push(playedToday ? '/daily-result' : '/daily')}>
          <CalendarIcon color={colors.muted} />
        </NavItem>
        <NavItem label="Themes" onPress={() => router.push('/themes')}>
          <PaletteIcon color={colors.muted} />
        </NavItem>
        <NavItem label={progress.isPro ? 'Pro ✓' : 'Pro'} onPress={() => router.push('/pro')}>
          <CrownIcon color={colors.muted} />
        </NavItem>
      </SafeAreaView>
    </SafeAreaView>
  );
}

function LevelNode({ n, current, stars }: { n: number; current: number; stars: number }) {
  if (n > current) {
    return (
      <View style={styles.nodeWrap} accessibilityLabel={`Level ${n}, locked`}>
        <View style={[styles.node, { backgroundColor: colors.cell }]}>
          <LockIcon color={colors.locked} />
        </View>
        <Txt variant="caption">{n}</Txt>
      </View>
    );
  }
  if (n === current) {
    return (
      <View style={styles.nodeWrap}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Play level ${n}`}
          onPress={() => router.push(`/level/${n}`)}
          style={({ pressed }) => [styles.node, styles.currentNode, pressed && { transform: [{ scale: 0.95 }] }]}>
          <Txt style={{ fontFamily: fonts.display, fontSize: 34, color: colors.ink }}>{n}</Txt>
        </Pressable>
        <Txt style={{ fontFamily: fonts.bodySemi, fontSize: 14 }}>Up next</Txt>
      </View>
    );
  }
  return (
    <View style={styles.nodeWrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Replay level ${n}, ${stars} stars`}
        onPress={() => router.push(`/level/${n}`)}
        style={({ pressed }) => [
          styles.node,
          { backgroundColor: colors.mint },
          pressed && { transform: [{ scale: 0.95 }] },
        ]}>
        <Txt style={{ fontFamily: fonts.display, fontSize: 24, color: colors.ink }}>{n}</Txt>
      </Pressable>
      <Txt style={{ color: colors.sun, letterSpacing: 2, fontSize: 13 }}>
        {'★'.repeat(stars)}
        <Txt style={{ color: '#4A5487', fontSize: 13 }}>{'★'.repeat(3 - stars)}</Txt>
      </Txt>
    </View>
  );
}

/** Quick buttons for the levels where new challenges start. */
const TEST_LEVELS = [16, 20, 31, 71, 126];

/**
 * Development builds only (never in a store build): open any level in test mode, without
 * playing up to it. Test plays save nothing, so real progress stays where it is.
 */
function DevLevelJump() {
  const [typed, setTyped] = useState('');
  const open = (n: number) => router.push(`/level/${n}?test=1`);
  const typedLevel = parseInt(typed, 10);
  return (
    <View style={styles.dev}>
      <Txt variant="label">Dev only · test any level (progress not saved)</Txt>
      <View style={styles.devRow}>
        {TEST_LEVELS.map((n) => (
          <Pressable
            key={n}
            accessibilityRole="button"
            accessibilityLabel={`Test level ${n}`}
            onPress={() => open(n)}
            style={({ pressed }) => [styles.devChip, pressed && { opacity: 0.7 }]}>
            <Txt style={{ fontFamily: fonts.bodySemi, fontSize: 14 }}>{n}</Txt>
          </Pressable>
        ))}
        <TextInput
          value={typed}
          onChangeText={(t) => setTyped(t.replace(/[^0-9]/g, ''))}
          onSubmitEditing={() => typedLevel > 0 && open(typedLevel)}
          placeholder="#"
          placeholderTextColor={colors.muted}
          keyboardType="number-pad"
          returnKeyType="go"
          maxLength={4}
          accessibilityLabel="Level number to test"
          style={styles.devInput}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open typed level"
          disabled={!(typedLevel > 0)}
          onPress={() => open(typedLevel)}
          style={({ pressed }) => [styles.devChip, styles.devGo, !(typedLevel > 0) && { opacity: 0.4 }, pressed && { opacity: 0.7 }]}>
          <Txt style={{ fontFamily: fonts.bodySemi, fontSize: 14, color: colors.ink }}>Go</Txt>
        </Pressable>
      </View>
    </View>
  );
}

/** The hidden ad diagnostics: each startup step, the advertising ID and Google's load errors. */
async function showAdsDiagnostics() {
  Alert.alert('Ad diagnostics', await adsDiagnostics(), [
    {
      text: 'Ad Inspector',
      onPress: async () => {
        const error = await openAdInspector();
        if (error) Alert.alert('Ad Inspector didn’t open', error);
      },
    },
    { text: 'Close', style: 'cancel' },
  ]);
}

function NavItem({
  label,
  active,
  onPress,
  children,
}: {
  label: string;
  active?: boolean;
  onPress: () => void;
  children: ReactNode;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.navItem}>
      {children}
      <Txt
        style={{
          fontSize: 12,
          fontFamily: active ? fonts.bodySemi : fonts.bodyMedium,
          color: active ? colors.sun : colors.muted,
        }}>
        {label}
      </Txt>
    </Pressable>
  );
}

function formatDay(d: Date) {
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/** Time until local midnight, refreshed every minute. */
export function useCountdown() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  const mins = Math.max(0, Math.floor((midnight.getTime() - now.getTime()) / 60_000));
  return `${Math.floor(mins / 60)}h ${mins % 60}m`;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.ground },
  top: { paddingHorizontal: 20, paddingTop: 8, gap: 18 },
  brandRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logo: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.coral,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 4,
    borderBottomColor: 'rgba(0,0,0,0.18)',
  },
  streak: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surface,
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  daily: {
    backgroundColor: colors.sky,
    borderRadius: radius.lg,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  dailyIcon: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dailyLabel: {
    fontSize: 12,
    fontFamily: fonts.bodySemi,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: colors.ink,
  },
  dailyPlay: {
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chapterRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  dev: {
    gap: 8,
    padding: 10,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.locked,
  },
  devRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' },
  devChip: {
    minWidth: 40,
    height: 34,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  devGo: { backgroundColor: colors.sun },
  devInput: {
    width: 56,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.cell,
    color: colors.text,
    fontFamily: fonts.bodySemi,
    fontSize: 14,
    textAlign: 'center',
  },
  path: { paddingHorizontal: 60, paddingVertical: 24, gap: 18 },
  nodeRow: { width: '100%' },
  nodeWrap: { alignItems: 'center', gap: 6, minWidth: NODE + 32 },
  node: {
    width: NODE,
    height: NODE,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 5,
    borderBottomColor: 'rgba(0,0,0,0.18)',
  },
  currentNode: {
    width: 92,
    height: 92,
    borderRadius: 28,
    backgroundColor: colors.sun,
    shadowColor: colors.sun,
    shadowOpacity: 0.6,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 0 },
    elevation: 10,
  },
  nav: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingTop: 10,
    paddingHorizontal: 8,
  },
  navItem: { flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 4, paddingBottom: 8 },
});
