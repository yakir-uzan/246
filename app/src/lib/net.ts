import { useSyncExternalStore } from 'react';
import * as Network from 'expo-network';

/** Is the phone connected? One listener for the whole app. Unknown counts as connected. */
let online = true;
const subs = new Set<() => void>();
const set = (s: { isConnected?: boolean; isInternetReachable?: boolean }) => {
  const next = s.isConnected !== false && s.isInternetReachable !== false;
  if (next === online) return;
  online = next;
  subs.forEach((f) => f());
};
void Network.getNetworkStateAsync().then(set).catch(() => {});
Network.addNetworkStateListener(set);

export const isOnline = () => online;
export const onNet = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const useOnline = () => useSyncExternalStore(onNet, isOnline, () => true);
