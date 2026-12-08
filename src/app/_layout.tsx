import { Fredoka_600SemiBold, Fredoka_700Bold } from '@expo-google-fonts/fredoka';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';

import { checkProOwned, startMonetization } from '@/monetization';
import { preloadSounds, setSoundEnabled } from '@/sound';
import { ProgressProvider, useProgress } from '@/store/progress';
import { colors } from '@/theme';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <ProgressProvider>
      <AppStack />
    </ProgressProvider>
  );
}

function AppStack() {
  const [fontsLoaded] = useFonts({
    Fredoka_600SemiBold,
    Fredoka_700Bold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
  });
  const { ready, progress, setPro } = useProgress();
  const loaded = fontsLoaded && ready;

  useEffect(() => {
    if (loaded) SplashScreen.hideAsync();
  }, [loaded]);

  // Sounds load on the device only (never during web server rendering).
  useEffect(() => preloadSounds(), []);
  useEffect(() => setSoundEnabled(progress.soundOn), [progress.soundOn]);

  // Once saved progress is loaded: start ads (consent and tracking prompts come first), and ask
  // the App Store whether this account owns Pro, so a reinstall or new phone gets it back.
  const started = useRef(false);
  useEffect(() => {
    if (!ready || started.current) return;
    started.current = true;
    startMonetization();
    checkProOwned().then((owned) => {
      if (owned !== null) setPro(owned);
    });
  }, [ready, setPro]);

  if (!loaded) return null;

  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.ground } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="level/[n]" />
        <Stack.Screen name="daily" />
        <Stack.Screen name="daily-result" />
        <Stack.Screen name="pro" options={{ presentation: 'modal' }} />
        <Stack.Screen name="themes" options={{ presentation: 'modal' }} />
        <Stack.Screen name="daily-archive" />
        <Stack.Screen name="past-daily/[date]" />
      </Stack>
    </>
  );
}
