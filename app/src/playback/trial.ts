import type { Plan } from './select.ts';

/** On only in the separate test environment. In the installed app the screen is not offered and does not open. */
export const TRIAL = process.env.EXPO_PUBLIC_TRIAL === '1';

/** Broadcasts that public broadcasters themselves give to everybody, around the clock. For checking the player only: never offered for a match. */
export const TRIALS: { id: string; name: string; plan: Plan }[] = [
  { id: 'direct', name: 'ישיר', plan: { info: [], sources: [{ kind: 'stream', provider: 'dw', content: { kind: 'channel', id: 'trial-direct' }, format: 'hls', live: true, url: 'https://dwamdstream102.akamaized.net/hls/live/2015525/dwstream102/index.m3u8' }] } },
  { id: 'youtube', name: 'יוטיוב רשמי', plan: { info: [], sources: [{ kind: 'embed', provider: 'aljazeera', content: { kind: 'channel', id: 'trial-youtube' }, player: 'youtube', id: 'gCNeDWCI0vo' }] } },
];
