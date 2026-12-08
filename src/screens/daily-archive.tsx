import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, SectionList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackIcon, CrownIcon } from '@/components/icons';
import { Button, IconButton, Txt } from '@/components/ui';
import { dateFromKey, pastDailyDates } from '@/game/engine';
import { useProgress } from '@/store/progress';
import { colors, fonts, radius } from '@/theme';
import { formatDayKey } from '@/utils/dates';

/** Every past Daily Fuse, newest first and grouped by month. Pro players can play any of them. */
export function DailyArchiveScreen() {
  const { progress } = useProgress();
  const sections = useMemo(() => {
    const byMonth = new Map<string, string[]>();
    for (const key of pastDailyDates(new Date())) {
      const month = dateFromKey(key).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
      byMonth.set(month, [...(byMonth.get(month) ?? []), key]);
    }
    return [...byMonth].map(([title, data]) => ({ title, data }));
  }, []);

  const played = Object.keys(progress.pastDailies).length;

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <IconButton label="Back" onPress={() => router.back()}>
          <BackIcon color={colors.text} />
        </IconButton>
        <Txt variant="title">Past Daily Fuses</Txt>
        <View style={{ width: 44 }} />
      </View>

      {!progress.isPro ? (
        <View style={styles.locked}>
          <CrownIcon size={40} color={colors.sun} />
          <Txt variant="title" style={{ textAlign: 'center' }}>
            Catch up on any day you missed
          </Txt>
          <Txt variant="caption" style={{ textAlign: 'center', fontSize: 15 }}>
            Every past Daily Fuse comes with Fuselock Pro.
          </Txt>
          <Button style={{ alignSelf: 'stretch', marginTop: 8 }} onPress={() => router.push('/pro')}>
            <Txt style={{ fontFamily: fonts.displaySemi, fontSize: 20, color: colors.ink }}>See Pro</Txt>
          </Button>
        </View>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(key) => key}
          stickySectionHeadersEnabled={false}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            <Txt variant="caption" style={{ textAlign: 'center', marginBottom: 4 }}>
              {played > 0 ? `${played} played · ` : ''}Past days don’t change your streak.
            </Txt>
          }
          ListEmptyComponent={
            <Txt variant="caption" style={{ textAlign: 'center' }}>
              No past days yet. Come back tomorrow.
            </Txt>
          }
          renderSectionHeader={({ section }) => (
            <Txt variant="label" style={styles.month}>
              {section.title}
            </Txt>
          )}
          renderItem={({ item: key }) => {
            const result = progress.pastDailies[key];
            const label = formatDayKey(key);
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={result ? `${label}, played, ${result.score ?? 0} points` : `${label}, play`}
                onPress={() => router.push(result ? `/daily-result?date=${key}` : `/past-daily/${key}`)}
                style={({ pressed }) => [styles.row, pressed && { opacity: 0.8 }]}>
                <Txt style={{ flex: 1, fontFamily: fonts.bodySemi }}>{label}</Txt>
                {result ? (
                  <Txt style={{ fontFamily: fonts.displaySemi, fontSize: 17, color: colors.mint }}>
                    ✓ {(result.score ?? 0).toLocaleString()}
                  </Txt>
                ) : (
                  <View style={styles.play}>
                    <Txt style={{ fontFamily: fonts.displaySemi, fontSize: 15, color: colors.ink }}>Play</Txt>
                  </View>
                )}
              </Pressable>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.ground, paddingHorizontal: 20 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 8 },
  list: { gap: 8, paddingVertical: 16, width: '100%', maxWidth: 480, alignSelf: 'center' },
  month: { marginTop: 12, marginBottom: 2 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: 16,
  },
  play: { backgroundColor: colors.sun, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 6 },
  locked: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 10, paddingHorizontal: 12 },
});
