import { fetch } from 'expo/fetch';
import type { Game } from '../api/types';
import { checkEvents } from './events';
import type { Schedule } from './schedules';
import { pages, parseSchedule, scan } from './schedules';

// Public schedules and live manifests only. Do not send game ids, app cookies or account information.
async function read(url: string) {
  const hls = url.endsWith('.m3u8');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(url, {
      signal: controller.signal, redirect: 'error', credentials: 'omit',
    });
    if (!response.ok || (!hls && !response.headers.get('content-type')?.includes('text/html')) || !response.body)
      throw new Error('Schedule unavailable');
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let html = '', bytes = 0;
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) return html + decoder.decode();
      bytes += chunk.value.byteLength;
      if (bytes > (hls ? 65536 : 4000000)) throw new Error('Schedule exceeds limit');
      html += decoder.decode(chunk.value, { stream: true });
    }
  } finally {
    clearTimeout(timer);
    controller.abort();
  }
}

export const readNextbet = async () => parseSchedule(pages[0], await read('https://' + pages[0]));
export const readSchedules = (primary: () => Promise<Schedule>) => scan(page => read('https://' + (page === 'liveball.to' ? 'liveball.to/he/' : page)), primary);
export const readEvents = (game: Game, data: Schedule[]) => checkEvents(game, data, read);
