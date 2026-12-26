import { View } from 'react-native';
import { api } from '../api/client';
import { useLive } from '../api/useLive';
import type { Game } from '../api/types';
import { legionOf } from '../data/legion';
import { BASKETBALL, isDone, isLive, isPre } from '../lib/game';
import { Face, Press } from './kit';
import { openPlayer } from './games';
import { T } from './T';
import { C, ltr } from './theme';

/** Under a game abroad: the Israelis in it and what they did. */
export function LegionLines({ g }: { g: Game }) {
  const { data } = useLive(`game-${g.id}`, () => api.game(g.id), { every: isLive(g) ? 60_000 : undefined, fresh: isDone(g) ? 3_600_000 : 60_000 });
  if (!data) return null;
  return <View>{legionOf(data).map(({ away, m, l }) => {
    const v = (n: string) => l.stats?.find((x) => x.name === n)?.value;
    const min = v('דקות');
    const line = isPre(g) ? (l.status === 3 ? 'מחוץ לסגל' : '') : !min ? (l.status === 3 ? 'מחוץ לסגל' : 'לא שיחק') : g.sportId === BASKETBALL
      ? `נק׳ (${v('נקודות') ?? 0}) אס׳ (${v('אסיסטים') ?? 0}) רב׳ (${v('ריבאונדים') ?? 0})` : [Number(v('שערים')) > 0 ? `שערים (${v('שערים')})` : '', Number(v('אסיסטים')) > 0 ? `בישולים (${v('אסיסטים')})` : ''].filter(Boolean).join(' · ');
    return <Press key={m.id} onPress={() => openPlayer(m.athleteId)} label={m.name} style={{ flexDirection: away ? 'row-reverse' : 'row', alignItems: 'center', gap: 8, height: 49, paddingBottom: 3, paddingHorizontal: 8 }}>
      <Face id={m.athleteId} size={32} /><View style={{ alignItems: away ? 'flex-end' : 'flex-start' }}><T size={12.5} lh={17}>{m.name}{min ? ` (${ltr(g.sportId === BASKETBALL ? min : `${min.replace(/['׳]/g, '')}'`)})` : ''}</T>{line ? <T size={11} color={C.dim}>{line}</T> : null}</View>
    </Press>;
  })}</View>;
}
