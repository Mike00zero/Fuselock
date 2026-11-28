import type { ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  type PressableProps,
  type StyleProp,
  type TextProps,
  type ViewStyle,
} from 'react-native';

import { colors, fonts, radius } from '@/theme';

type Variant = 'display' | 'title' | 'body' | 'label' | 'caption';

const textStyles = StyleSheet.create({
  display: { fontFamily: fonts.display, fontSize: 34, color: colors.text },
  title: { fontFamily: fonts.displaySemi, fontSize: 22, color: colors.text },
  body: { fontFamily: fonts.body, fontSize: 15, color: colors.text },
  label: {
    fontFamily: fonts.bodySemi,
    fontSize: 13,
    color: colors.muted,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  caption: { fontFamily: fonts.body, fontSize: 13, color: colors.muted },
});

export function Txt({ variant = 'body', style, ...rest }: TextProps & { variant?: Variant }) {
  return <Text {...rest} style={[textStyles[variant], style]} />;
}

type ButtonProps = Omit<PressableProps, 'style' | 'children'> & {
  children: ReactNode;
  tone?: 'primary' | 'surface' | 'mint' | 'ghost';
  style?: StyleProp<ViewStyle>;
};

const toneBg = { primary: colors.sun, surface: colors.surface, mint: colors.mint, ghost: 'transparent' } as const;

/** Big rounded button with a press-down scale. */
export function Button({ children, tone = 'primary', style, ...rest }: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      {...rest}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: toneBg[tone], opacity: rest.disabled ? 0.5 : 1 },
        pressed && { transform: [{ scale: 0.97 }] },
        style,
      ]}>
      {children}
    </Pressable>
  );
}

/** Square icon button used in headers. */
export function IconButton({ children, label, onPress }: { children: ReactNode; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      onPress={onPress}
      style={({ pressed }) => [styles.iconButton, pressed && { opacity: 0.7 }]}>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export const card = {
  backgroundColor: colors.surface,
  borderRadius: radius.md,
} as const;
