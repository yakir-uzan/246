import 'expo-router/entry';
import './src/lib/alerts';
import { Platform, TurboModuleRegistry } from 'react-native';

// The home-screen widget draws without an open screen. Its module is only in the installed app, not in Expo Go.
if (Platform.OS === 'android' && TurboModuleRegistry.get('AndroidWidget') != null) {
  const { registerWidgetTaskHandler } = require('react-native-android-widget') as typeof import('react-native-android-widget');
  registerWidgetTaskHandler((require('./src/widget/games') as typeof import('./src/widget/games')).gamesWidget);
}
