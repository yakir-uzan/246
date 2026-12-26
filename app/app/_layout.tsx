import { useEffect } from 'react';
import { Platform, StyleSheet } from 'react-native';
import { Stack } from 'expo-router';
import { useFonts } from 'expo-font';
import * as ScreenOrientation from 'expo-screen-orientation';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { enforceRtl } from '../src/lib/rtl';
import { startAccount } from '../src/account/google';
import { startAlerts } from '../src/lib/alerts';
import { startAutoUpdate } from '../src/lib/autoUpdate';
import { warm } from '../src/api/useLive';
import { api } from '../src/api/client';
import { dayKey } from '../src/lib/day';
import { loadNews } from '../src/news/news';
import { SignalPill } from '../src/ui/State';
import { C } from '../src/ui/theme';

enforceRtl();
void SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [ready, failed] = useFonts({
    'App-Regular': require('../assets/fonts/App-Regular.ttf'), 'App-Medium': require('../assets/fonts/App-Medium.ttf'),
    'App-SemiBold': require('../assets/fonts/App-SemiBold.ttf'), 'App-Bold': require('../assets/fonts/App-Bold.ttf'),
  });
  useEffect(() => startAutoUpdate(), []);
  useEffect(() => startAlerts(), []);
  useEffect(() => startAccount(), []);
  useEffect(() => {
    // The phone stays upright; only a full-screen video turns it (src/video/size.ts).
    if (Platform.OS !== 'web') void ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
    const today = new Date();
    warm(dayKey(today), () => api.day(today));
    const t = setTimeout(() => warm('news', loadNews), 2500);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => { if (ready || failed) void SplashScreen.hideAsync().catch(() => {}); }, [ready, failed]);
  if (!ready && !failed) return null;
  return (
    // Direction is declared once, here (rtl-ok: the single root declaration). Every screen inherits it.
    <GestureHandlerRootView style={s.root}>
      <SafeAreaProvider>
        <KeyboardProvider>
          <StatusBar style="light" />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg }, animationDuration: 220 }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="web" options={{ presentation: 'modal' }} />
          </Stack>
          <SignalPill />
        </KeyboardProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
const s = StyleSheet.create({ root: { flex: 1, backgroundColor: C.bg, ...(Platform.OS === 'web' ? null : { direction: 'rtl' as const }) } }); // rtl-ok: the one place that declares the direction
