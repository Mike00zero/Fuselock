import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from "react-native-svg";

import { colors } from "@/theme";

// Drawn in units of 1/100 of the tile's width. The cord grows out of the left side of the
// countdown chip (top-right corner) and curls along the top edge, above the arrow, so it stays
// inside the tile and never covers a neighbor.
const BOX = { left: 0, top: 0, width: 1, height: 0.45 };
const CORD = "M60 22 C48 23 44 11 30 13";
const SPARK = { x: 26, y: 14 };
const SPARK_SIZE = 0.36;

/** A little lit fuse on a fuse tile. The spark flickers, and faster once the countdown is urgent. */
export function FuseCord({ size, urgent }: { size: number; urgent: boolean }) {
  const reduceMotion = useReducedMotion();
  const flicker = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion) return;
    const ms = urgent ? 110 : 220;
    flicker.value = withRepeat(
      withSequence(
        withTiming(0.72, { duration: ms, easing: Easing.inOut(Easing.quad) }),
        withTiming(1.08, { duration: ms * 0.8, easing: Easing.inOut(Easing.quad) }),
        withTiming(0.88, { duration: ms * 0.6 }),
        withTiming(1, { duration: ms * 0.7 }),
      ),
      -1,
    );
    return () => cancelAnimation(flicker);
  }, [flicker, reduceMotion, urgent]);

  const sparkStyle = useAnimatedStyle(() => ({
    opacity: 0.75 + 0.25 * flicker.value,
    transform: [{ scale: flicker.value }, { rotate: `${(flicker.value - 1) * 60}deg` }],
  }));

  const w = size * BOX.width;
  const h = size * BOX.height;
  const unit = size / 100;
  const spark = size * SPARK_SIZE * (urgent ? 1.2 : 1);

  return (
    <View
      pointerEvents="none"
      style={[styles.box, { left: size * BOX.left, top: size * BOX.top, width: w, height: h }]}
    >
      <Svg width={w} height={h} viewBox={`0 0 ${BOX.width * 100} ${BOX.height * 100}`}>
        <Path d={CORD} stroke="#3A2C1E" strokeWidth={5.5} strokeLinecap="round" fill="none" />
        <Path d={CORD} stroke="#EADBB6" strokeWidth={3.6} strokeLinecap="round" fill="none" />
        <Path d={CORD} stroke="#B4955F" strokeWidth={3.6} strokeDasharray="1.3 2.6" fill="none" />
      </Svg>
      <Animated.View
        style={[
          styles.spark,
          {
            left: SPARK.x * unit - spark / 2,
            top: SPARK.y * unit - spark / 2,
            width: spark,
            height: spark,
          },
          sparkStyle,
        ]}
      >
        <Svg width={spark} height={spark} viewBox="-50 -50 100 100">
          <Defs>
            <RadialGradient id="fuse-glow">
              <Stop offset="0" stopColor="#FFF4C8" />
              <Stop offset="0.35" stopColor={colors.sun} stopOpacity={0.8} />
              <Stop offset="0.7" stopColor={colors.coral} stopOpacity={0.2} />
              <Stop offset="1" stopColor={colors.coral} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle r={50} fill="url(#fuse-glow)" />
          <Path
            fill="#FFFDF5"
            stroke={colors.ink}
            strokeWidth={5}
            strokeLinejoin="round"
            d="M0 -42 Q8 -8 42 0 Q8 8 0 42 Q-8 8 -42 0 Q-8 -8 0 -42Z"
          />
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { position: "absolute" },
  spark: { position: "absolute" },
});
