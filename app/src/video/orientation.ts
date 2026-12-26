import { Platform } from 'react-native';
import * as ScreenOrientation from 'expo-screen-orientation';

/** A full-screen video lies on its side; everything else stands upright. */
export const lie = (on: boolean) => { if (Platform.OS !== 'web') void ScreenOrientation.lockAsync(on ? ScreenOrientation.OrientationLock.LANDSCAPE : ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {}); };
