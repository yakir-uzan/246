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

export async function readDisk<A>(key: string): Promise<{ at: number; data: A } | null> {
  try { const d = dir(); if (!d) return null; const f = new File(d, name(key)); return f.exists ? (JSON.parse(await f.text()) as { at: number; data: A }) : null; } catch { return null; }
}
export function writeDisk(key: string, data: unknown): void {
  try { const d = dir(); if (!d) return; const f = new File(d, name(key)); if (!f.exists) f.create(); f.write(JSON.stringify({ at: Date.now(), data })); } catch { /* the next answer will be kept */ }
}
