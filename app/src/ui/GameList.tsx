import { useState } from 'react';
import { View } from 'react-native';
import { api } from '../api/client';
import type { Live } from '../api/useLive';
import type { Game, GamesAnswer } from '../api/types';
import { Box, Press } from './kit';
import { Gate } from './State';
import { GameRow } from './games';
import { Morph } from './Morph';
import { T } from './T';
import { C } from './theme';

/** Results or fixtures of one team or league, with older or later pages on request. */
export function GameList({ live, newest, empty, more }: { live: Live<GamesAnswer>; newest?: boolean; empty: string; more?: 'previousPage' | 'nextPage' }) {
  const [extra, setExtra] = useState<Game[]>([]), [next, setNext] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const path = next ?? (more ? live.data?.paging?.[more] : undefined);
  const seen = new Set<number>(), list = [...(live.data?.games ?? []), ...extra].filter((g) => !seen.has(g.id) && seen.add(g.id)).sort((a, b) => (newest ? -1 : 1) * a.startTime.localeCompare(b.startTime));
  const go = async () => { if (!path || !more) return; setBusy(true); try { const a = await api.page(path); setExtra((e) => [...e, ...(a.games ?? [])]); setNext(a.games?.length ? a.paging?.[more] ?? '' : ''); } catch { /* the button stays */ } finally { setBusy(false); } };
  return (
    <Gate live={live} empty={!list.length} title={empty}>
      <Box>{list.map((g, i) => <View key={g.id}><GameRow g={g} first={!i} dated /></View>)}{path ? <Press onPress={() => void go()} style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center', borderTopWidth: 1.5, borderColor: C.line }}>{busy ? <Morph width={44} /> : <T color={C.dim}>עוד משחקים</T>}</Press> : null}</Box>
    </Gate>
  );
}
