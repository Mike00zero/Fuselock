import { useEffect, useRef } from "react";
import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, {
  SlideOutDown,
  SlideOutLeft,
  SlideOutRight,
  SlideOutUp,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
  ZoomOut,
} from "react-native-reanimated";

import { FuseCord } from "@/components/fuse-cord";
import { IceOverlay } from "@/components/ice";
import { ArrowIcon, ChainArrowIcon, LockIcon, SpinIcon } from "@/components/icons";
import { Txt } from "@/components/ui";
import {
  clearedByColor,
  fuseMovesLeft,
  lockRemaining,
  weightOf,
  type Dir,
  type Level,
  type Tile,
} from "@/game/engine";
import { MERGE_MS } from "@/game/use-game";
import {
  colors,
  colorTilesLeft,
  dirName,
  dirRotation,
  fonts,
  radius,
  type TileTheme,
} from "@/theme";
import { useProgress } from "@/store/progress";
import { plural } from "@/utils/plural";

const GAP = 6;
const PADDING = 12;
const MAX_WIDTH = 480;

const EXIT_MS = 260;
const TURN_MS = 220;

const DIR_INDEX: Record<Dir, number> = { U: 0, R: 1, D: 2, L: 3 };

function exitFor(dir: Dir) {
  if (dir === "U") return SlideOutUp.duration(EXIT_MS);
  if (dir === "D") return SlideOutDown.duration(EXIT_MS);
  if (dir === "L") return SlideOutLeft.duration(EXIT_MS);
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
  /** A tile sliding into another to merge. */
  merging: { id: number; intoId: number } | null;
  onTap: (tile: Tile) => void;
};

export function Board({
  level,
  remaining,
  blockedId,
  hintId,
  movesMade,
  fuseBonus,
  merging,
  onTap,
}: Props) {
  const { width } = useWindowDimensions();
  const { theme } = useProgress();
  // Whole-pixel cells in explicit rows: a wrapping grid with fractional widths can push a
  // cell onto the next line on some screen widths, drawing tiles away from their real cell.
  const cell = Math.floor(
    (Math.min(width - 40, MAX_WIDTH) - PADDING * 2 - GAP * (level.size - 1)) /
      level.size,
  );
  const byCell = new Map(remaining.map((t) => [t.row * level.size + t.col, t]));
  const cleared = clearedByColor(level.tiles, remaining);
  const rows = Array.from({ length: level.size }, (_, r) => r);
  const slider = merging && remaining.find((t) => t.id === merging.id);
  const into = merging && remaining.find((t) => t.id === merging.intoId);
  const slide =
    slider && into
      ? {
          x: (into.col - slider.col) * (cell + GAP),
          y: (into.row - slider.row) * (cell + GAP),
        }
      : null;

  return (
    <View style={[styles.board, { backgroundColor: theme.board }]}>
      {rows.map((r) => (
        // The sliding tile is drawn above the cells it passes over.
        <View key={r} style={[styles.row, slider?.row === r && styles.above]}>
          {rows.map((c) => {
            const i = r * level.size + c;
            const tile = byCell.get(i);
            return (
              <View
                key={i}
                style={[
                  styles.cell,
                  { width: cell, height: cell, backgroundColor: theme.cell },
                  slider && tile?.id === slider.id && styles.above,
                ]}
              >
                <View style={[styles.dot, { backgroundColor: theme.cellDot }]} />
                {tile && (
                  <TileButton
                    tile={tile}
                    theme={theme}
                    size={cell}
                    blocked={blockedId === tile.id}
                    hinted={hintId === tile.id}
                    locksLeft={lockRemaining(tile, cleared)}
                    fuseLeft={
                      tile.fuse === undefined
                        ? null
                        : fuseMovesLeft(tile, movesMade, fuseBonus)
                    }
                    slide={slider && tile.id === slider.id ? slide : null}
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
  theme,
  size,
  blocked,
  hinted,
  locksLeft,
  fuseLeft,
  slide,
  onPress,
}: {
  tile: Tile;
  theme: TileTheme;
  size: number;
  blocked: boolean;
  hinted: boolean;
  locksLeft: number;
  /** Moves left before this fuse tile burns out; null for other tiles. */
  fuseLeft: number | null;
  /** Where to slide to (in pixels) while merging into another tile. */
  slide: { x: number; y: number } | null;
  onPress: () => void;
}) {
  const shake = useSharedValue(0);
  const slideX = useSharedValue(0);
  const slideY = useSharedValue(0);
  const pop = useSharedValue(1);
  const weight = weightOf(tile);
  const lastWeight = useRef(weight);
  // Arrow angle in degrees, kept running so a spinner always turns the short way (clockwise
  // after a move, back counter-clockwise on Undo) instead of whirling from 270° back to 0°.
  const angle = useSharedValue(DIR_INDEX[tile.dir] * 90);
  const turned = useRef({ dir: tile.dir, degrees: DIR_INDEX[tile.dir] * 90 });

  useEffect(() => {
    const last = turned.current;
    if (tile.dir === last.dir) return;
    const steps = (DIR_INDEX[tile.dir] - DIR_INDEX[last.dir] + 4) % 4;
    turned.current = { dir: tile.dir, degrees: last.degrees + (steps === 3 ? -90 : steps * 90) };
    angle.value = withTiming(turned.current.degrees, { duration: TURN_MS });
  }, [angle, tile.dir]);
  const arrowTurn = useAnimatedStyle(() => ({ transform: [{ rotate: `${angle.value}deg` }] }));

  useEffect(() => {
    if (!slide) return;
    slideX.value = withTiming(slide.x, { duration: MERGE_MS });
    slideY.value = withTiming(slide.y, { duration: MERGE_MS });
  }, [slide, slideX, slideY]);

  // When a tile merges in, the block pops as the tile arrives.
  useEffect(() => {
    if (weight > lastWeight.current) {
      pop.value = withDelay(
        MERGE_MS - 20,
        withSequence(
          withTiming(1.16, { duration: 90 }),
          withTiming(1, { duration: 140 }),
        ),
      );
    }
    lastWeight.current = weight;
  }, [pop, weight]);

  useEffect(() => {
    if (!blocked) return;
    // Nudge toward the blocker, then settle back.
    const push = tile.dir === "U" || tile.dir === "L" ? -6 : 6;
    shake.value = withSequence(
      withTiming(push, { duration: 60 }),
      withTiming(-push / 2, { duration: 80 }),
      withTiming(0, { duration: 80 }),
    );
  }, [blocked, shake, tile.dir]);

  const horizontal = tile.dir === "L" || tile.dir === "R";
  const motion = useAnimatedStyle(() => ({
    transform: [
      { translateX: slideX.value + (horizontal ? shake.value : 0) },
      { translateY: slideY.value + (horizontal ? 0 : shake.value) },
      { scale: pop.value },
    ],
  }));

  return (
    // A merging tile vanishes into its block instead of sliding off the board.
    // The slide-off animation and the merge/shake motion sit on separate views, so neither
    // overrides the other's transform.
    <Animated.View
      exiting={slide ? undefined : exitFor(tile.dir)}
      style={StyleSheet.absoluteFill}
    >
      <Animated.View style={[StyleSheet.absoluteFill, motion]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${tile.chain ? "Chain arrow" : tile.spin ? "Spinner" : weight > 1 ? `Block of ${weight} arrows` : "Arrow"} pointing ${dirName[tile.dir]}, row ${tile.row + 1}, column ${tile.col + 1}`}
          accessibilityHint={
            tile.ice
              ? "Iced. The first tap cracks the ice and uses a move"
              : fuseLeft !== null
                ? `Fuse. Clear it within ${plural(fuseLeft, "move")}`
                : locksLeft > 0
                  ? `Locked. Clear ${colorTilesLeft(tile.lock!.dir, locksLeft, theme)} to open it`
                  : tile.chain
                    ? "Launches by itself once its path is clear"
                    : tile.spin
                      ? "Turns a quarter turn clockwise after every move"
                      : undefined
          }
          onPress={onPress}
          style={({ pressed }) => [
            styles.tile,
            {
              backgroundColor: tile.spin ? theme.spin : theme.tiles[tile.dir],
              opacity: blocked ? 0.55 : 1,
            },
            hinted && styles.hinted,
            blocked && styles.blocked,
            pressed && { transform: [{ scale: 0.94 }] },
          ]}
        >
          {tile.chain && <View pointerEvents="none" style={styles.chainRing} />}
          <Animated.View style={arrowTurn}>
            {tile.chain ? (
              <ChainArrowIcon
                size={Math.round(size * 0.52)}
                color={colors.ink}
              />
            ) : (
              <ArrowIcon
                size={Math.round(size * (fuseLeft !== null ? 0.4 : 0.5))}
                color={colors.ink}
              />
            )}
          </Animated.View>
          {tile.spin && (
            <View pointerEvents="none" style={styles.spinBadge}>
              <SpinIcon size={Math.round(size * 0.26)} color={colors.ink} strokeWidth={2.6} />
            </View>
          )}
          {tile.ice && <IceOverlay size={size} />}
          {weight > 1 && (
            <View
              pointerEvents="none"
              style={[styles.mergeBadge, { height: Math.round(size * 0.36) }]}
            >
              <Txt
                style={[
                  styles.mergeCount,
                  { fontSize: Math.round(size * 0.24) },
                ]}
              >
                ×{weight}
              </Txt>
            </View>
          )}
          {fuseLeft !== null && (
            <>
              <View pointerEvents="none" style={styles.fuseRing} />
              <FuseCord size={size} urgent={fuseLeft <= 2} />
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
                ]}
              >
                <Txt
                  style={[
                    styles.fuseCount,
                    { fontSize: Math.round(size * 0.3) },
                  ]}
                >
                  {Math.max(0, fuseLeft)}
                </Txt>
              </View>
            </>
          )}
          {locksLeft > 0 && tile.lock && (
            <Animated.View
              exiting={ZoomOut.duration(220)}
              pointerEvents="none"
              style={styles.lockOverlay}
            >
              <LockIcon
                size={Math.round(size * 0.26)}
                color={colors.text}
                strokeWidth={2.6}
              />
              <View style={styles.lockNeed}>
                <View
                  style={[
                    styles.lockChip,
                    {
                      width: Math.round(size * 0.32),
                      height: Math.round(size * 0.32),
                      backgroundColor: theme.tiles[tile.lock.dir],
                    },
                  ]}
                >
                  <View
                    style={{
                      transform: [{ rotate: dirRotation[tile.lock.dir] }],
                    }}
                  >
                    <ArrowIcon
                      size={Math.round(size * 0.24)}
                      color={colors.ink}
                      strokeWidth={3.5}
                    />
                  </View>
                </View>
                <Txt
                  style={[
                    styles.lockCount,
                    { fontSize: Math.round(size * 0.32) },
                  ]}
                >
                  {locksLeft}
                </Txt>
              </View>
            </Animated.View>
          )}
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  board: {
    alignSelf: "center",
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: PADDING,
    gap: GAP,
  },
  row: { flexDirection: "row", gap: GAP },
  above: { zIndex: 2, elevation: 2 },
  mergeBadge: {
    position: "absolute",
    bottom: 3,
    left: 3,
    paddingHorizontal: 5,
    borderRadius: 999,
    backgroundColor: colors.text,
    alignItems: "center",
    justifyContent: "center",
  },
  mergeCount: { fontFamily: fonts.display, color: colors.ink },
  cell: {
    borderRadius: radius.sm,
    backgroundColor: colors.cell,
    alignItems: "center",
    justifyContent: "center",
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.cellDot,
  },
  tile: {
    flex: 1,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
    borderBottomWidth: 4,
    borderBottomColor: "rgba(0,0,0,0.18)",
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
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: radius.sm,
    backgroundColor: "rgba(20, 26, 51, 0.72)",
    alignItems: "center",
    justifyContent: "center",
    gap: 1,
  },
  lockNeed: { flexDirection: "row", alignItems: "center", gap: 3 },
  lockChip: { borderRadius: 4, alignItems: "center", justifyContent: "center" },
  lockCount: { fontFamily: fonts.display, color: colors.text },
  fuseRing: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: radius.sm,
    borderWidth: 3,
    borderColor: colors.ink,
  },
  fuseBadge: {
    position: "absolute",
    top: 2,
    right: 2,
    paddingHorizontal: 3,
    alignItems: "center",
    justifyContent: "center",
  },
  fuseCount: { fontFamily: fonts.display, color: colors.text },
  spinBadge: { position: "absolute", top: 3, left: 3, opacity: 0.75 },
  chainRing: {
    position: "absolute",
    top: 4,
    left: 4,
    right: 4,
    bottom: 4,
    borderRadius: 8,
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: "rgba(20, 26, 51, 0.55)",
  },
});
