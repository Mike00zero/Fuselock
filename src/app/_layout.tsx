import { Fredoka_600SemiBold, Fredoka_700Bold } from '@expo-google-fonts/fredoka';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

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
  const { ready, progress } = useProgress();
  const loaded = fontsLoaded && ready;

  useEffect(() => {
    if (loaded) SplashScreen.hideAsync();
  }, [loaded]);

  // Sounds load on the device only (never during web server rendering).
  useEffect(() => preloadSounds(), []);
  useEffect(() => setSoundEnabled(progress.soundOn), [progress.soundOn]);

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
      </Stack>
    </>
  );
}
