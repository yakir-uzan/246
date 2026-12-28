import { useSyncExternalStore } from 'react';
import Constants from 'expo-constants';
import { TurboModuleRegistry } from 'react-native';
import { load } from '../api/client';
import { onPicked, picksReady, takePicks } from '../store/picks';
import { readBackup, side } from './backup';

/**
 * Google's own sign-in sheet, only in the installed app (Expo Go has no such module). It asks for one permission:
 * the hidden folder of this app in Drive, where the picks are kept. The access token is never stored or logged.
 */
const SCOPE = 'https://www.googleapis.com/auth/drive.appdata', FILE = 'picks.json';
const API = 'https://www.googleapis.com/drive/v3/files', UP = 'https://www.googleapis.com/upload/drive/v3/files';
type Lib = typeof import('@react-native-google-signin/google-signin');
export type Account = { email: string; busy: boolean; problem: string };

let now: Account = { email: '', busy: false, problem: '' };
const ears = new Set<() => void>();
const set = (a: Partial<Account>) => { now = { ...now, ...a }; ears.forEach((f) => f()); };
export const useAccount = () => useSyncExternalStore((f) => { ears.add(f); return () => ears.delete(f); }, () => now, () => now);

export function googleHere(): boolean {
  try { return TurboModuleRegistry.get('RNGoogleSignin') != null; } catch { return false; }
}
function lib(): Lib['GoogleSignin'] {
  const { GoogleSignin } = require('@react-native-google-signin/google-signin') as Lib;
  GoogleSignin.configure({ webClientId: Constants.expoConfig?.extra?.googleWebClientId as string | undefined, scopes: [SCOPE] });
  return GoogleSignin;
}

/** Brings the picks on the phone and in Drive to the newer of the two. */
async function sync(): Promise<void> {
  const G = lib();
  const ask = async (url: string, init: RequestInit = {}) => {
    const { accessToken } = await G.getTokens();
    return load(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${accessToken}` } });
  };
  const found = (await (await ask(`${API}?spaces=appDataFolder&orderBy=modifiedTime%20desc&pageSize=1&fields=files(id)&q=${encodeURIComponent(`name='${FILE}'`)}`)).json()) as { files?: { id: string }[] };
  let id = found.files?.[0]?.id;
  const drive = id ? readBackup(await (await ask(`${API}/${encodeURIComponent(id)}?alt=media`)).text()) : null;
  const { ready: _, ...phone } = await picksReady();
  const to = side(phone.at, drive ? drive.at : null);
  if (to === 'take' && drive) takePicks(drive);
  if (to !== 'send') return;
  const json = { 'Content-Type': 'application/json' };
  if (!id) id = ((await (await ask(`${API}?fields=id`, { method: 'POST', headers: json, body: JSON.stringify({ name: FILE, parents: ['appDataFolder'] }) })).json()) as { id: string }).id;
  await ask(`${UP}/${encodeURIComponent(id)}?uploadType=media`, { method: 'PATCH', headers: json, body: JSON.stringify(phone) });
}

let line: Promise<void> = Promise.resolve();
/** One sync at a time; a failed one is tried again after the next pick or the next open. */
const later = () => (line = line.then(sync).then(() => set({ problem: '' }), () => set({ problem: 'הגיבוי לא עבר' })));

export async function signIn(): Promise<void> {
  if (now.busy) return;
  set({ busy: true, problem: '' });
  try {
    const G = lib();
    await G.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const r = await G.signIn();
    if (r.type !== 'success') return;
    if (!r.data.scopes.includes(SCOPE)) { await G.signOut(); set({ problem: 'צריך לאשר את הגיבוי' }); return; }
    set({ email: r.data.user.email });
    await later();
  } catch { set({ problem: 'לא הצליח' }); } finally { set({ busy: false }); }
}
/** Google's short-lived proof of who is signed in, for the app's own server. Never stored or logged. */
export async function idToken(): Promise<string | null> {
  if (!googleHere()) return null;
  try { const r = await lib().signInSilently(); return r.type === 'success' ? r.data.idToken : null; } catch { return null; }
}
export async function signOut(): Promise<void> {
  await lib().signOut().catch(() => null);
  set({ email: '', problem: '' });
}

export function startAccount(): () => void {
  if (!googleHere()) return () => {};
  let wait: ReturnType<typeof setTimeout> | undefined;
  void (async () => {
    const G = lib();
    if (!G.hasPreviousSignIn()) return;
    const r = await G.signInSilently();
    if (r.type === 'success') { set({ email: r.data.user.email }); await later(); }
  })().catch(() => {});
  const off = onPicked(() => { clearTimeout(wait); wait = setTimeout(() => { if (now.email) void later(); }, 4000); });
  return () => { off(); clearTimeout(wait); };
}
