import { datedFeed } from './hls.ts';

// Public schedules and live manifests only. Do not send game ids, app cookies or account information.
export async function publicPage(url: string, request: typeof fetch) {
  const hls = url.endsWith('.m3u8') || datedFeed(url);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await request(url, {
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
