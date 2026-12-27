import { useEffect } from 'react';
import { BackHandler, Platform, StyleSheet } from 'react-native';
import { router, Stack } from 'expo-router';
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
import { restarted, startAutoUpdate } from '../src/lib/autoUpdate';
import { stay } from '../src/lib/exit';
import { startFill } from '../src/api/fill';
import { Opening } from '../src/ui/Opening';
import { Pill } from '../src/ui/State';
import { MS } from '../src/ui/motion';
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
  useEffect(() => startFill(), []);
  useEffect(() => {
    // Where back has nowhere to go, the first press only says so. A screen or a full-screen video that can go back does that first.
    const b = BackHandler.addEventListener('hardwareBackPress', () => !router.canGoBack() && stay(Date.now()));
    return () => b.remove();
  }, []);
  useEffect(() => {
    // The phone stays upright; only a full-screen video turns it (src/video/size.ts).
    if (Platform.OS !== 'web') void ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
  }, []);
  useEffect(() => { if (restarted && (ready || failed)) void SplashScreen.hideAsync().catch(() => {}); }, [ready, failed]);
  if (!ready && !failed) return null;
  return (
    // Direction is declared once, here (rtl-ok: the single root declaration). Every screen inherits it.
    <GestureHandlerRootView style={s.root}>
      <SafeAreaProvider>
        <KeyboardProvider>
          <StatusBar style="light" />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg }, animation: 'fade_from_bottom', animationDuration: MS.sheet }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="web" options={{ presentation: 'modal' }} />
          </Stack>
          <Pill />
          {restarted ? null : <Opening />}
        </KeyboardProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
const s = StyleSheet.create({ root: { flex: 1, backgroundColor: C.bg, ...(Platform.OS === 'web' ? null : { direction: 'rtl' as const }) } }); // rtl-ok: the one place that declares the direction
