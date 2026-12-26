import { AppState } from 'react-native';
import * as Updates from 'expo-updates';

/** A new version comes in by itself on every open (APPS.md rule 3). In Expo Go this does nothing. */
export function startAutoUpdate(): () => void {
  if (__DEV__ || !Updates.isEnabled) return () => {};
  let left = Date.now();
  const look = async (mayRestart: boolean) => {
    try {
      const found = await Updates.checkForUpdateAsync();
      if (!found.isAvailable) return;
      await Updates.fetchUpdateAsync();
      if (mayRestart && AppState.currentState === 'active') await Updates.reloadAsync();
    } catch { /* the next open tries again */ }
  };
  void look(true);
  const sub = AppState.addEventListener('change', (s) => {
    if (s === 'background') left = Date.now();
    // Restarting right after a short glance elsewhere would cut a broadcast, so only a real return restarts.
    if (s === 'active') void look(Date.now() - left > 60_000);
  });
  return () => sub.remove();
}
