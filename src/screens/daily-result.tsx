import type { ReactNode } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, Share, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ClockIcon, CloseIcon, FlameIcon, ShareIcon } from '@/components/icons';
import { Button, IconButton, Txt } from '@/components/ui';
import { useCountdown } from '@/screens/home';
import { displayStreak, useProgress, type DailyResult } from '@/store/progress';
import { colors, fonts, radius } from '@/theme';
import { formatDayKey } from '@/utils/dates';
import { plural } from '@/utils/plural';

/** Light → dark by when a cell was cleared; grey for cells that were empty. */
const SHADES = ['#FFE3A1', '#FFC845', '#FF9C5C', '#E5533D', '#9E2E3F'];
const EMOJI = ['🟨', '🟨', '🟧', '🟥', '🟫'];

function bucket(order: number, total: number) {
  return Math.min(SHADES.length - 1, Math.floor((order / Math.max(1, total)) * SHADES.length));
}

/** `streak` is left out for past days, which don't count toward it. */
function shareText(r: DailyResult, streak: number | null) {
  const total = r.clearOrder.filter((o) => o >= 0).length;
  const rows: string[] = [];
  for (let row = 0; row < r.size; row++) {
    let line = '';
    for (let col = 0; col < r.size; col++) {
      const o = r.clearOrder[row * r.size + col];
      line += o < 0 ? '⬜' : EMOJI[bucket(o, total)];
    }
    rows.push(line);
  }
  return [
    `Fuselock Daily · ${r.date}`,
    `${r.score !== undefined ? `${r.score.toLocaleString()} pts · ` : ''}${formatTime(r.seconds)} · ${r.moves} moves · ${plural(r.mistakes, 'mistake')}${streak === null ? '' : ` · ${streak} day streak`}`,
    ...rows,
  ].join('\n');
}

function formatTime(s: number) {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function DailyResultScreen() {
  const { progress } = useProgress();
  const countdown = useCountdown();
  // With a date, this is a past day from the archive (Pro) instead of today's Fuse.
  const { date } = useLocalSearchParams<{ date?: string }>();
  const past = !!date;
  const result = past ? (progress.pastDailies[date] ?? null) : progress.daily;
  const streak = displayStreak(progress);

  if (!result) {
    return (
      <SafeAreaView style={[styles.screen, { justifyContent: 'center', alignItems: 'center', paddingHorizontal: 20 }]}>
        <Txt variant="title">{past ? 'Not played yet' : 'No Daily Fuse played yet'}</Txt>
        <Button
          style={{ marginTop: 20, alignSelf: 'stretch' }}
          onPress={() => router.replace(past ? `/past-daily/${date}` : '/daily')}>
          <Txt style={styles.primaryText}>{past ? 'Play this day' : 'Play today’s Daily Fuse'}</Txt>
        </Button>
      </SafeAreaView>
    );
  }

  const total = result.clearOrder.filter((o) => o >= 0).length;
  const cellPct = `${100 / result.size}%` as const;

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <IconButton label="Close" onPress={() => router.dismissTo(past ? '/daily-archive' : '/')}>
            <CloseIcon size={20} color={colors.text} />
          </IconButton>
          <Txt variant="label">{past ? `Past Fuse · ${formatDayKey(result.date)}` : `Daily Fuse · ${result.date}`}</Txt>
          <View style={{ width: 44 }} />
        </View>

        <View style={{ alignItems: 'center', gap: 6 }}>
          <Txt variant="display" style={{ fontSize: 38 }}>
            Defused!
          </Txt>
          {/* TODO: show a real percentile once results are sent to a backend. */}
          <Txt variant="caption" style={{ fontSize: 15 }}>
            {past ? 'Past days don’t change your streak.' : 'Come back tomorrow to keep your streak.'}
          </Txt>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Txt style={{ fontFamily: fonts.display, fontSize: 22, color: colors.ink }}>Fuselock Daily</Txt>
            <Txt style={{ fontFamily: fonts.bodySemi, fontSize: 13, color: colors.ink }}>{result.date}</Txt>
          </View>
          <View
            style={styles.grid}
            accessibilityRole="image"
            accessibilityLabel="Result grid showing the order tiles were cleared, light for early and dark for late">
            {result.clearOrder.map((o, i) => (
              <View key={i} style={{ width: cellPct, padding: 2.5 }}>
                <View style={[styles.gridCell, { backgroundColor: o < 0 ? '#DDD8CC' : SHADES[bucket(o, total)] }]} />
              </View>
            ))}
          </View>
          <View style={{ flexDirection: 'row' }}>
            {result.score !== undefined && <CardStat value={result.score.toLocaleString()} label="Score" />}
            <CardStat value={formatTime(result.seconds)} label="Time" />
            <CardStat value={String(result.moves)} label="Moves" />
            <CardStat value={String(result.mistakes)} label="Mistakes" />
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <MiniStat icon={<FlameIcon size={28} />} value={`${streak} days`} label="Streak" />
          <MiniStat icon={<ClockIcon size={28} color={colors.sky} />} value={countdown} label="Until next Fuse" />
        </View>

        <View style={{ marginTop: 'auto', gap: 10, paddingBottom: 12 }}>
          <Button
            onPress={() => Share.share({ message: shareText(result, past ? null : streak) })}
            style={{ flexDirection: 'row', gap: 10 }}>
            <ShareIcon color={colors.ink} />
            <Txt style={styles.primaryText}>Share result</Txt>
          </Button>
          {past && progress.isPro && (
            <Button tone="surface" style={{ minHeight: 52 }} onPress={() => router.replace(`/past-daily/${result.date}`)}>
              <Txt style={{ fontFamily: fonts.bodyMedium }}>Play this day again</Txt>
            </Button>
          )}
          <Button
            tone="surface"
            style={{ minHeight: 52 }}
            onPress={() => (past ? router.dismissTo('/daily-archive') : router.push(progress.isPro ? '/daily-archive' : '/pro'))}>
            <Txt style={{ fontFamily: fonts.bodyMedium }}>
              {progress.isPro ? 'Past Daily Fuses' : 'Play past Daily Fuses with Pro'}
            </Txt>
          </Button>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function CardStat({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 2 }}>
      <Txt style={{ fontFamily: fonts.displaySemi, fontSize: 24, color: colors.ink }}>{value}</Txt>
      <Txt style={{ fontSize: 12, color: '#4A4F66' }}>{label}</Txt>
    </View>
  );
}

function MiniStat({ icon, value, label }: { icon: ReactNode; value: string; label: string }) {
  return (
    <View style={styles.mini}>
      {icon}
      <View>
        <Txt style={{ fontFamily: fonts.displaySemi, fontSize: 20 }}>{value}</Txt>
        <Txt variant="caption" style={{ fontSize: 12 }}>
          {label}
        </Txt>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.ground },
  content: { flexGrow: 1, paddingHorizontal: 20, gap: 20 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 8 },
  card: {
    backgroundColor: colors.text,
    borderRadius: radius.xl,
    padding: 22,
    gap: 16,
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -2.5 },
  gridCell: { aspectRatio: 1, borderRadius: 6 },
  mini: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: 18,
    padding: 14,
  },
  primaryText: { fontFamily: fonts.displaySemi, fontSize: 20, color: colors.ink },
});
