import { liveCandidates } from '../video/youtube';
import { resolve, type Provider } from './core';

export const providers: Provider[] = [
  {
    id: 'youtube', enabled: true, sports: [1, 2], priority: 1,
    hosts: [], timeout: 8000, interval: 120000,
    find: async (game, timeout) => resolve(game, await liveCandidates(game, timeout)),
  },
];
