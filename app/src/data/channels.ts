import type { Game, TvNetwork } from '../api/types';

export type Channel = { id: string; name: string; bg: string; ratio: number; logo: number; light?: boolean; site: string };
const FIVE = '#0d2f8f', ONE = '#1c1238', WHITE = '#ffffff';
const S5 = 'https://www.sport5.co.il/html/pages/broadcastsheet.html', S1 = 'https://sport1.maariv.co.il/broadcast-schedule/', ONECO = 'https://www.one.co.il/';
/** All Israeli sports channels, in the order they are shown. site: the broadcaster's own page of what is on (its schedule, where it has one). */
export const CHANNELS: Channel[] = [
  { id: 's5', name: 'ספורט 5', bg: FIVE, ratio: 3.9, logo: require('../../assets/ch/s5.png'), site: S5 },
  { id: 's1', name: 'ספורט 1', bg: ONE, ratio: 3.68, logo: require('../../assets/ch/s1.png'), site: S1 },
  { id: 's2', name: 'ספורט 2', bg: ONE, ratio: 3.68, logo: require('../../assets/ch/s2.png'), site: S1 },
  { id: 's3', name: 'ספורט 3', bg: ONE, ratio: 3.68, logo: require('../../assets/ch/s3.png'), site: S1 },
  { id: 's4', name: 'ספורט 4', bg: ONE, ratio: 3.68, logo: require('../../assets/ch/s4.png'), site: S1 },
  { id: 's6', name: 'ספורט 6', bg: ONE, ratio: 3.68, logo: require('../../assets/ch/s6.png'), site: S1 },
  { id: 'p5', name: '5 פלוס', bg: FIVE, ratio: 3.1, logo: require('../../assets/ch/p5.png'), site: S5 },
  { id: 'm5', name: '5 מקס', bg: FIVE, ratio: 3.1, logo: require('../../assets/ch/m5.png'), site: S5 },
  { id: 'l5', name: '5 לייב', bg: FIVE, ratio: 2.95, logo: require('../../assets/ch/l5.png'), site: S5 },
  { id: 'st', name: '5 סטארס', bg: FIVE, ratio: 4.1, logo: require('../../assets/ch/st.png'), site: S5 },
  { id: 'g5', name: '5 גולד', bg: FIVE, ratio: 3.5, logo: require('../../assets/ch/g5.png'), site: S5 },
  { id: 'on', name: 'וואן', bg: WHITE, light: true, ratio: 5, logo: require('../../assets/ch/on.png'), site: ONECO },
  { id: 'o2', name: 'וואן 2', bg: WHITE, light: true, ratio: 5.64, logo: require('../../assets/ch/o2.png'), site: ONECO },
  { id: 'eu', name: 'יורוספורט', bg: WHITE, light: true, ratio: 8.62, logo: require('../../assets/ch/eu.png'), site: 'https://www.eurosport.com/' },
];
const byId = new Map(CHANNELS.map((c) => [c.id, c]));

/** The network's name in the data → our channel id. Most specific first. */
export function channelId(name: string): string | null {
  const n = name.replace(/\s+/g, ' ').trim().toLowerCase();
  if (/5\s*\+|5\s*plus|5 פלוס/.test(n)) return 'p5';
  if (/5\s*max|5 מקס/.test(n)) return 'm5';
  if (/5\s*(live|לייב)/.test(n)) return 'l5';
  if (/5\s*(stars|סטארס)/.test(n)) return 'st';
  if (/5\s*(gold|גולד)/.test(n)) return 'g5';
  if (/(one|וואן)\s*2/.test(n)) return 'o2';
  if (/^(one|וואן)( hd)?$/.test(n)) return 'on';
  if (/eurosport|יורוספורט/.test(n)) return 'eu';
  const m = /^(?:ספורט|sport)\s*([1-6])(?: hd)?$/.exec(n);
  return m ? `s${m[1]}` : null;
}
export const channelOf = (n: TvNetwork): Channel | undefined => { const id = channelId(n.name); return id ? byId.get(id) : undefined; };
export const gameChannels = (g: Game): Channel[] => [...new Set((g.tvNetworks ?? []).map(channelOf).filter((c): c is Channel => !!c))];
