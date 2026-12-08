import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ArrowIcon, CloseIcon, CrownIcon } from '@/components/icons';
import { IconButton, Txt } from '@/components/ui';
import type { Dir } from '@/game/engine';
import { useProgress } from '@/store/progress';
import { TILE_THEMES, colors, dirRotation, fonts, radius, type TileTheme } from '@/theme';

const PREVIEW: Dir[] = ['U', 'R', 'L', 'D'];

/** Pick how tiles and the board look. Classic is free; the others come with Pro. */
export function ThemesScreen() {
  const { progress, theme: current, setTileTheme } = useProgress();

  function choose(t: TileTheme) {
    if (t.pro && !progress.isPro) {
      router.push('/pro');
      return;
    }
    setTileTheme(t.id);
  }

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <View style={{ width: 44 }} />
        <Txt variant="title">Themes</Txt>
        <IconButton label="Close" onPress={() => router.back()}>
          <CloseIcon size={20} color={colors.text} />
        </IconButton>
      </View>

      <ScrollView contentContainerStyle={styles.list}>
        {TILE_THEMES.map((t) => {
          const selected = t.id === current.id;
          const locked = t.pro && !progress.isPro;
          return (
            <Pressable
              key={t.id}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={`${t.name} theme${locked ? ', needs Pro' : ''}${selected ? ', in use' : ''}`}
              onPress={() => choose(t)}
              style={({ pressed }) => [styles.card, selected && styles.selected, pressed && { opacity: 0.85 }]}>
              <View style={[styles.preview, { backgroundColor: t.board }]}>
                {PREVIEW.map((dir) => (
                  <View key={dir} style={[styles.swatch, { backgroundColor: t.tiles[dir] }]}>
                    <View style={{ transform: [{ rotate: dirRotation[dir] }] }}>
                      <ArrowIcon size={18} color={colors.ink} strokeWidth={3} />
                    </View>
                  </View>
                ))}
                <View style={[styles.swatch, { backgroundColor: t.cell }]}>
                  <View style={[styles.dot, { backgroundColor: t.cellDot }]} />
                </View>
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Txt style={{ fontFamily: fonts.displaySemi, fontSize: 20 }}>{t.name}</Txt>
                <Txt variant="caption">{selected ? 'In use' : locked ? 'Pro' : t.pro ? 'Included with Pro' : 'Free'}</Txt>
              </View>
              {locked && <CrownIcon size={22} color={colors.sun} />}
            </Pressable>
          );
        })}
        {!progress.isPro && (
          <Txt variant="caption" style={{ textAlign: 'center', marginTop: 4 }}>
            Tap a Pro theme to unlock every theme with Fuselock Pro.
          </Txt>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.ground, paddingHorizontal: 20 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 8 },
  list: { gap: 12, paddingVertical: 16, width: '100%', maxWidth: 480, alignSelf: 'center' },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: 12,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  selected: { borderColor: colors.sun },
  preview: { flexDirection: 'row', gap: 4, padding: 6, borderRadius: radius.sm },
  swatch: { width: 30, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 5, height: 5, borderRadius: 3 },
});
