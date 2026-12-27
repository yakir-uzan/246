import { Platform } from 'react-native';
import { File, Directory, Paths } from 'expo-file-system';

/** Answers kept on the phone so every screen opens with the last known data at once. Losing them is harmless. */
const VERSION = 1;
const name = (key: string) => `${encodeURIComponent(key).replace(/%/g, '_').slice(0, 120)}.json`;
let folder: Directory | null = null;
function dir(): Directory | null {
  if (Platform.OS === 'web') return null;
  if (!folder) { const d = new Directory(Paths.cache, `answers-${VERSION}`); if (!d.exists) d.create({ intermediates: true }); folder = d; }
  return folder;
}
export type Kept<A> = { at: number; data: A };

/** Read in one go, not in the background: a screen has its data in its very first picture. */
export function readDisk<A>(key: string): Kept<A> | null {
  try { const d = dir(); if (!d) return null; const f = new File(d, name(key)); return f.exists ? (JSON.parse(f.textSync()) as Kept<A>) : null; } catch { return null; }
}
/** When an answer was kept, without opening it; 0 = it is not here. */
export function diskAt(key: string): number {
  try { const d = dir(); return d ? new File(d, name(key)).lastModified ?? 0 : 0; } catch { return 0; }
}
export function writeDisk(key: string, data: unknown): void {
  try { const d = dir(); if (!d) return; const f = new File(d, name(key)); if (!f.exists) f.create(); f.write(JSON.stringify({ at: Date.now(), data })); } catch { /* the next answer will be kept */ }
}
/** Deletes answers nobody asked for in a long time (all of them for 0 days). */
export function sweep(days: number): boolean {
  try { for (const f of dir()?.list() ?? []) if (f instanceof File && (!days || (f.lastModified ?? 0) < Date.now() - days * 864e5)) f.delete(); return true; } catch { return false; }
}
