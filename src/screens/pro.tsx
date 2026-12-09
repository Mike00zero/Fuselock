import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CalendarIcon, CloseIcon, CrownIcon, HintIcon, NoAdsIcon, PaletteIcon, RestartIcon } from '@/components/icons';
import { Button, IconButton, Txt } from '@/components/ui';
import {
  PRO_PRICE_LABEL,
  getProPrice,
  privacyChoicesRequired,
  purchasePro,
  restorePurchases,
  showPrivacyChoices,
} from '@/monetization';
import { PRO_DAILY_HINTS, useProgress } from '@/store/progress';
import { colors, fonts, radius } from '@/theme';

const BENEFITS = [
  { title: 'No ads, ever', detail: 'Including between levels', color: colors.coral, Icon: NoAdsIcon },
  {
    title: `${PRO_DAILY_HINTS} free hints every day`,
    detail: 'No ad to watch first',
    color: colors.sun,
    Icon: HintIcon,
  },
  { title: 'Free continues', detail: 'Keep going after a fail, no ad', color: colors.mint, Icon: RestartIcon },
  { title: 'Every past Daily Fuse', detail: 'Catch up on any day you missed', color: colors.sky, Icon: CalendarIcon },
  { title: 'All tile and board themes', detail: 'Plus every new one we add', color: colors.coral, Icon: PaletteIcon },
];

export function ProScreen() {
  const { progress, setPro } = useProgress();
  const [busy, setBusy] = useState(false);
  const [price, setPrice] = useState(PRO_PRICE_LABEL);
  // Players where Google requires it (EEA, UK and similar) can reopen the ad consent form here.
  const [privacyChoices, setPrivacyChoices] = useState(false);
  useEffect(() => {
    privacyChoicesRequired().then(setPrivacyChoices);
  }, []);

  // The App Store's price in the player's own currency, once it loads.
  useEffect(() => {
    getProPrice().then((p) => p && setPrice(p));
  }, []);

  async function buy() {
    setBusy(true);
    const result = await purchasePro();
    setBusy(false);
    if (result.ok) {
      setPro(true);
      router.back();
    } else if (!result.cancelled) {
      Alert.alert('Purchase didn’t go through', result.reason);
    }
  }

  async function restore() {
    setBusy(true);
    const result = await restorePurchases();
    setBusy(false);
    if (result.ok) {
      setPro(true);
      Alert.alert('Pro restored', 'Thanks for supporting Fuselock!');
    } else {
      Alert.alert('Nothing to restore', result.reason);
    }
  }

  return (
    <SafeAreaView style={styles.screen}>
      <View style={{ alignItems: 'flex-end', paddingTop: 8 }}>
        <IconButton label="Close" onPress={() => router.back()}>
          <CloseIcon size={20} color={colors.text} />
        </IconButton>
      </View>

      <ScrollView contentContainerStyle={{ gap: 22, paddingBottom: 12 }}>
        <View style={styles.crown}>
          <CrownIcon size={44} color={colors.ink} strokeWidth={2.4} />
        </View>
        <View style={{ alignItems: 'center', gap: 6 }}>
          <Txt variant="display" style={{ fontSize: 36 }}>
            Fuselock{' '}
            <Txt variant="display" style={{ fontSize: 36, color: colors.sun }}>
              Pro
            </Txt>
          </Txt>
          <Txt variant="caption" style={{ fontSize: 15 }}>
            Pay once. Play forever, no ads.
          </Txt>
        </View>

        <View style={{ gap: 10 }}>
          {BENEFITS.map(({ title, detail, color, Icon }) => (
            <View key={title} style={styles.benefit}>
              <View style={[styles.benefitIcon, { backgroundColor: color }]}>
                <Icon size={20} color={colors.ink} strokeWidth={2.4} />
              </View>
              <View style={{ flex: 1 }}>
                <Txt style={{ fontFamily: fonts.bodySemi }}>{title}</Txt>
                <Txt variant="caption">{detail}</Txt>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>

      <View style={{ gap: 6, paddingBottom: 12 }}>
        {progress.isPro ? (
          <>
            <View style={[styles.benefit, { justifyContent: 'center' }]}>
              <Txt style={{ fontFamily: fonts.displaySemi, fontSize: 18 }}>You have Pro. Thank you!</Txt>
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button tone="surface" style={{ flex: 1, minHeight: 52 }} onPress={() => router.replace('/daily-archive')}>
                <Txt style={{ fontFamily: fonts.bodySemi }}>Past Daily Fuses</Txt>
              </Button>
              <Button tone="surface" style={{ flex: 1, minHeight: 52 }} onPress={() => router.replace('/themes')}>
                <Txt style={{ fontFamily: fonts.bodySemi }}>Themes</Txt>
              </Button>
            </View>
          </>
        ) : (
          <Button onPress={buy} disabled={busy} style={{ minHeight: 62, gap: 2 }}>
            <Txt style={{ fontFamily: fonts.display, fontSize: 21, color: colors.ink }}>
              {busy ? 'Working…' : `Unlock Pro · ${price}`}
            </Txt>
            <Txt style={{ fontFamily: fonts.bodySemi, fontSize: 12, color: colors.ink }}>
              One-time purchase · no subscription
            </Txt>
          </Button>
        )}
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 24 }}>
          <Pressable accessibilityRole="button" onPress={restore} disabled={busy} style={styles.link}>
            <Txt variant="caption" style={{ fontSize: 14 }}>
              Restore purchase
            </Txt>
          </Pressable>
          {privacyChoices && (
            <Pressable accessibilityRole="button" onPress={showPrivacyChoices} style={styles.link}>
              <Txt variant="caption" style={{ fontSize: 14 }}>
                Privacy choices
              </Txt>
            </Pressable>
          )}
          <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.link}>
            <Txt variant="caption" style={{ fontSize: 14 }}>
              Maybe later
            </Txt>
          </Pressable>
        </View>
        {__DEV__ && progress.isPro && (
          <Pressable accessibilityRole="button" onPress={() => setPro(false)} style={styles.link}>
            <Txt variant="caption" style={{ textAlign: 'center' }}>
              Dev only: remove Pro
            </Txt>
          </Pressable>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.ground, paddingHorizontal: 20 },
  crown: {
    alignSelf: 'center',
    width: 96,
    height: 96,
    borderRadius: 28,
    backgroundColor: colors.sun,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.sun,
    shadowOpacity: 0.5,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 0 },
  },
  benefit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: 14,
  },
  benefitIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  link: { minHeight: 44, justifyContent: 'center' },
});
