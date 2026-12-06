import { StyleSheet } from "react-native";
import Animated, { withTiming } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";

import { radius } from "@/theme";

const SHATTER_MS = 220;

/** The ice bursts outward and fades when it cracks. */
function shatter() {
  "worklet";
  return {
    initialValues: { opacity: 1, transform: [{ scale: 1 }] },
    animations: {
      opacity: withTiming(0, { duration: SHATTER_MS }),
      transform: [{ scale: withTiming(1.25, { duration: SHATTER_MS }) }],
    },
  };
}

/** Frosted ice over an iced tile: the arrow shows through, dimmed, until the first tap cracks it. */
export function IceOverlay({ size }: { size: number }) {
  return (
    <Animated.View pointerEvents="none" exiting={shatter} style={styles.ice}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        {/* Glints: two long streaks and a short one, like light on ice. */}
        <Path d="M14 40 L40 14" stroke="#fff" strokeOpacity={0.85} strokeWidth={6} strokeLinecap="round" />
        <Path d="M16 58 L58 16" stroke="#fff" strokeOpacity={0.5} strokeWidth={3.5} strokeLinecap="round" />
        <Path d="M66 86 L86 66" stroke="#fff" strokeOpacity={0.6} strokeWidth={4} strokeLinecap="round" />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  ice: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: radius.sm,
    backgroundColor: "rgba(214, 236, 255, 0.58)",
    borderWidth: 2,
    borderColor: "rgba(255, 255, 255, 0.85)",
  },
});
