import { useEffect } from 'react';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import * as ScreenOrientation from 'expo-screen-orientation';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import QAPlayer from './qa-player';
void SplashScreen.preventAutoHideAsync().catch(() => {});
export default function QARoot() {
  const [ready, failed] = useFonts({
    'App-Regular': require('../assets/fonts/App-Regular.ttf'),
    'App-Medium': require('../assets/fonts/App-Medium.ttf'),
    'App-SemiBold': require('../assets/fonts/App-SemiBold.ttf'),
    'App-Bold': require('../assets/fonts/App-Bold.ttf'),
  });
  useEffect(() => { void ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {}); }, []);
  useEffect(() => { if (ready || failed) void SplashScreen.hideAsync().catch(() => {}); }, [ready, failed]);
  if (!ready && !failed) return null;
  return <GestureHandlerRootView style={{ flex: 1, backgroundColor:'#000' }}><SafeAreaProvider><QAPlayer /></SafeAreaProvider></GestureHandlerRootView>;
}
