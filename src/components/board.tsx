import { useEffect } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  SlideOutDown,
  SlideOutLeft,
  SlideOutRight,
  SlideOutUp,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
  ZoomOut,
} from 'react-native-reanimated';

import { ArrowIcon, ChainArrowIcon, LockIcon } from '@/components/icons';
import { Txt } from '@/components/ui';
import { clearedByColor, fuseMovesLeft, lockRemaining, type Dir, type Level, type Tile } from '@/game/engine';
import { colors, colorTilesLeft, dirColor, dirName, dirRotation, fonts, radius } from '@/theme';
import { plural } from '@/utils/plural';

const GAP = 6;
const PADDING = 12;
const MAX_WIDTH = 480;

const EXIT_MS = 260;

function exitFor(dir: Dir) {
  if (dir === 'U') return SlideOutUp.duration(EXIT_MS);
  if (dir === 'D') return SlideOutDown.duration(EXIT_MS);
  if (dir === 'L') return SlideOutLeft.duration(EXIT_MS);
  return SlideOutRight.duration(EXIT_MS);
}

type Props = {
  level: Level;
  remaining: Tile[];
  blockedId: number | null;
  hintId: number | null;
  /** Moves made so far, for fuse countdowns. */
  movesMade: number;
  /** Extra fuse moves granted by a continue. */
  fuseBonus: number;
  onTap: (tile: Tile) => void;
};

export function Board({ level, remaining, blockedId, hintId, movesMade, fuseBonus, onTap }: Props) {
  const { width } = useWindowDimensions();
  // Whole-pixel cells in explicit rows: a wrapping grid with fractional widths can push a
  // cell onto the next line on some screen widths, drawing tiles away from their real cell.
  const cell = Math.floor((Math.min(width - 40, MAX_WIDTH) - PADDING * 2 - GAP * (level.size - 1)) / level.size);
  const byCell = new Map(remaining.map((t) => [t.row * level.size + t.col, t]));
  const cleared = clearedByColor(level.tiles, remaining);
  const rows = Array.from({ length: level.size }, (_, r) => r);

  return (
    <View style={styles.board}>
      {rows.map((r) => (
        <View key={r} style={styles.row}>
          {rows.map((c) => {
            const i = r * level.size + c;
            const tile = byCell.get(i);
            return (
              <View key={i} style={[styles.cell, { width: cell, height: cell }]}>
                <View style={styles.dot} />
                {tile && (
                  <TileButton
                    tile={tile}
                    size={cell}
                    blocked={blockedId === tile.id}
                    hinted={hintId === tile.id}
                    locksLeft={lockRemaining(tile, cleared)}
                    fuseLeft={tile.fuse === undefined ? null : fuseMovesLeft(tile, movesMade, fuseBonus)}
                    onPress={() => onTap(tile)}
                  />
                )}
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

function TileButton({
  tile,
  size,
  blocked,
  hinted,
  locksLeft,
  fuseLeft,
  onPress,
}: {
  tile: Tile;
  size: number;
  blocked: boolean;
  hinted: boolean;
  locksLeft: number;
  /** Moves left before this fuse tile burns out; null for other tiles. */
  fuseLeft: number | null;
  onPress: () => void;
}) {
  const shake = useSharedValue(0);

  useEffect(() => {
    if (!blocked) return;
    // Nudge toward the blocker, then settle back.
    const push = tile.dir === 'U' || tile.dir === 'L' ? -6 : 6;
    shake.value = withSequence(
      withTiming(push, { duration: 60 }),
      withTiming(-push / 2, { duration: 80 }),
      withTiming(0, { duration: 80 }),
    );
  }, [blocked, shake, tile.dir]);

  const horizontal = tile.dir === 'L' || tile.dir === 'R';
  const shakeStyle = useAnimatedStyle(() =>
    horizontal ? { transform: [{ translateX: shake.value }] } : { transform: [{ translateY: shake.value }] },
  );

  return (
    <Animated.View exiting={exitFor(tile.dir)} style={[StyleSheet.absoluteFill, shakeStyle]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${tile.chain ? 'Chain arrow' : 'Arrow'} pointing ${dirName[tile.dir]}, row ${tile.row + 1}, column ${tile.col + 1}`}
        accessibilityHint={
          fuseLeft !== null
            ? `Fuse. Clear it within ${plural(fuseLeft, 'move')}`
            : locksLeft > 0
              ? `Locked. Clear ${colorTilesLeft(tile.lock!.dir, locksLeft)} to open it`
              : tile.chain
                ? 'Launches by itself once its path is clear'
                : undefined
        }
        onPress={onPress}
        style={({ pressed }) => [
          styles.tile,
          { backgroundColor: dirColor[tile.dir], opacity: blocked ? 0.55 : 1 },
          hinted && styles.hinted,
          blocked && styles.blocked,
          pressed && { transform: [{ scale: 0.94 }] },
        ]}>
        {tile.chain && <View pointerEvents="none" style={styles.chainRing} />}
        <View style={{ transform: [{ rotate: dirRotation[tile.dir] }] }}>
          {tile.chain ? (
            <ChainArrowIcon size={Math.round(size * 0.52)} color={colors.ink} />
          ) : (
            <ArrowIcon size={Math.round(size * (fuseLeft !== null ? 0.4 : 0.5))} color={colors.ink} />
          )}
        </View>
        {fuseLeft !== null && (
          <>
            <View pointerEvents="none" style={styles.fuseRing} />
            <View
              pointerEvents="none"
              style={[
                styles.fuseBadge,
                {
                  minWidth: Math.round(size * 0.42),
                  height: Math.round(size * 0.42),
                  borderRadius: Math.round(size * 0.21),
                  backgroundColor: fuseLeft <= 2 ? colors.coral : colors.ink,
                },
              ]}>
              <Txt style={[styles.fuseCount, { fontSize: Math.round(size * 0.3) }]}>{Math.max(0, fuseLeft)}</Txt>
            </View>
          </>
        )}
        {locksLeft > 0 && tile.lock && (
          <Animated.View exiting={ZoomOut.duration(220)} pointerEvents="none" style={styles.lockOverlay}>
            <LockIcon size={Math.round(size * 0.26)} color={colors.text} strokeWidth={2.6} />
            <View style={styles.lockNeed}>
              <View
                style={[
                  styles.lockChip,
                  {
                    width: Math.round(size * 0.32),
                    height: Math.round(size * 0.32),
                    backgroundColor: dirColor[tile.lock.dir],
                  },
                ]}>
                <View style={{ transform: [{ rotate: dirRotation[tile.lock.dir] }] }}>
                  <ArrowIcon size={Math.round(size * 0.24)} color={colors.ink} strokeWidth={3.5} />
                </View>
              </View>
              <Txt style={[styles.lockCount, { fontSize: Math.round(size * 0.32) }]}>{locksLeft}</Txt>
            </View>
          </Animated.View>
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  board: {
    alignSelf: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: PADDING,
    gap: GAP,
  },
  row: { flexDirection: 'row', gap: GAP },
  cell: {
    borderRadius: radius.sm,
    backgroundColor: colors.cell,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.cellDot },
  tile: {
    flex: 1,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 4,
    borderBottomColor: 'rgba(0,0,0,0.18)',
  },
  hinted: {
    borderWidth: 3,
    borderColor: colors.text,
    shadowColor: colors.sun,
    shadowOpacity: 0.9,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 0 },
    elevation: 8,
  },
  blocked: { borderWidth: 3, borderColor: colors.text },
  lockOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: radius.sm,
    backgroundColor: 'rgba(20, 26, 51, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
  lockNeed: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  lockChip: { borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  lockCount: { fontFamily: fonts.display, color: colors.text },
  fuseRing: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: radius.sm,
    borderWidth: 3,
    borderColor: colors.ink,
  },
  fuseBadge: {
    position: 'absolute',
    top: 2,
    right: 2,
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fuseCount: { fontFamily: fonts.display, color: colors.text },
  chainRing: {
    position: 'absolute',
    top: 4,
    left: 4,
    right: 4,
    bottom: 4,
    borderRadius: 8,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(20, 26, 51, 0.55)',
  },
});
