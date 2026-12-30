import { useSyncExternalStore } from 'react';
import { File, Paths } from 'expo-file-system';
import { load } from '../api/client';
import type { Film } from './film';
import { HEAD, Joiner, MDAT, mdatSize } from './mp4';
import { best, fileAt, pieces } from './sources';

export type Save = { at: 'busy'; part: number } | { at: 'done' | 'fail' };
const now = new Map<string, Save>(), ears = new Set<() => void>();
const show = (page: string, s: Save) => { now.set(page, s); ears.forEach((f) => f()); };
/** How the saving of this recap stands. It goes on also when another screen is opened. */
export const useSave = (page: string) => useSyncExternalStore((f) => { ears.add(f); return () => { ears.delete(f); }; }, () => now.get(page), () => undefined);

const text = async (url: string) => (await load(url)).text();
/** Saves the recap to the phone's gallery, in the best quality its site has. */
export async function save(film: Film): Promise<void> {
  const page = film.page;
  if (now.get(page)?.at === 'busy') return;
  show(page, { at: 'busy', part: 0 });
  const file = new File(Paths.cache, `recap-${page.replace(/\D+/g, '-').slice(-40)}.mp4`);
  const step = (part: number) => { const had = now.get(page); if (had?.at !== 'busy' || Math.floor(part * 100) > Math.floor(had.part * 100)) show(page, { at: 'busy', part }); };
  try {
    const { Asset, requestPermissionsAsync } = await import('expo-media-library');
    if (!(await requestPermissionsAsync(true)).granted) throw new Error('not allowed');
    const from = await fileAt(film, text);
    if (from.endsWith('.mp4')) {
      if (file.exists) file.delete();
      await File.createDownloadTask(from, file, { onProgress: (p) => { if (p.totalBytes > 0) step(p.bytesWritten / p.totalBytes); } }).downloadAsync();
    } else await joined(from, file, step);
    await Asset.create(file.uri);
    show(page, { at: 'done' });
  } catch { show(page, { at: 'fail' }); } finally { try { if (file.exists) file.delete(); } catch { /* the phone empties this folder by itself */ } }
}
async function joined(list: string, file: File, step: (part: number) => void): Promise<void> {
  const first = await text(list), level = best(first, list), all = pieces(level === list ? first : await text(level), level);
  file.create({ overwrite: true });
  const out = file.open(), film = new Joiner(HEAD.length);
  try {
    out.writeBytesSync(HEAD);
    let bytes = 0;
    for (const [i, url] of all.entries()) {
      const part = film.add(new Uint8Array(await (await load(url, undefined, 60_000)).arrayBuffer()));
      out.writeBytesSync(part); bytes += part.length; step((i + 1) / all.length);
    }
    out.writeBytesSync(film.end());
    out.offset = MDAT;
    out.writeBytesSync(mdatSize(bytes));
  } finally { out.close(); }
}
