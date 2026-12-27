import { fetch } from 'expo/fetch';
import type { Game } from '../api/types';
import { checkEvents } from './events';
import type { Schedule } from './schedules';
import { scan } from './schedules';

// Public metadata only. Do not send game ids, app cookies or account information.
async function read(url: string) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(url, {
      signal: controller.signal, redirect: 'error', credentials: 'omit',
    });
    if (!response.ok || !response.headers.get('content-type')?.includes('text/html') || !response.body)
      throw new Error('Schedule unavailable');
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let html = '', bytes = 0;
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) return html + decoder.decode();
      bytes += chunk.value.byteLength;
      if (bytes > 4000000) throw new Error('Schedule exceeds limit');
      html += decoder.decode(chunk.value, { stream: true });
    }
  } finally {
    clearTimeout(timer);
    controller.abort();
  }
}

export const readSchedules = () => scan(page => read('https://' + page));
export const readEvents = (game: Game, data: Schedule[]) => checkEvents(game, data, read);
