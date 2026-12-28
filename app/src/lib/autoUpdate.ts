import { AppState, Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Updates from 'expo-updates';
import { log } from '../trace/trace';

const mark = () => new File(Paths.cache, 'restarted');
/** The app started again by itself for a new version, a moment after it was opened: the opening was already seen. */
export const restarted = (() => {
  if (Platform.OS === 'web') return false;
  try { const f = mark(); if (!f.exists) return false; f.delete(); return true; } catch { return false; }
})();

/** While something is being watched the app never restarts; the new version is ready and comes in at the next open. */
let watching = false;
export const setWatching = (on: boolean) => { watching = on; };

/** A new version comes in by itself on every open (APPS.md rule 3). In Expo Go this does nothing. */
export function startAutoUpdate(): () => void {
  if (__DEV__ || !Updates.isEnabled) return () => {};
  let left = Date.now();
  const look = async (mayRestart: boolean) => {
    try {
      const found = await Updates.checkForUpdateAsync();
      if (!found.isAvailable) return;
      await Updates.fetchUpdateAsync();
      if (watching) log('INFO', 'update_waits', { reason: 'a new version is ready; it will not cut the broadcast' });
      if (!mayRestart || watching || AppState.currentState !== 'active') return;
      try { mark().create({ overwrite: true }); } catch { /* the opening plays again */ }
      await Updates.reloadAsync();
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
