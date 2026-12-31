import { StyleSheet, View } from 'react-native';
import type { TransferAnswer } from '../api/types';
import { shortDay } from '../lib/game';
import { openPlayer } from '../ui/games';
import { Face, Press } from '../ui/kit';
import { T } from '../ui/T';
import { C, ltr } from '../ui/theme';

export type Move = NonNullable<TransferAnswer['transfers']>[number];
/** One player who changed his team: on the page of a team and among the news. way: from where and to where, in words. */
export const MoveRow = ({ t, name, way, first }: { t: Move; name: string; way: string; first?: boolean }) => (
  <Press onPress={() => openPlayer(t.athleteId)} style={[s.row, first && { borderTopWidth: 0 }]}>
    <Face id={t.athleteId} size={40} />
    <View style={{ flex: 1 }}><T>{name}</T><T size={11} color={C.dim}>{[way, t.statusName, ltr(shortDay(t.time))].filter(Boolean).join(' · ')}</T></View>
    {t.price && t.price !== '-' ? <T size={11} style={{ maxWidth: 100 }}>{/^[\d€$£.]/.test(t.price) ? ltr(t.price) : t.price}</T> : null}
  </Press>
);
const s = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: 58, paddingHorizontal: 12, borderTopWidth: 1, borderColor: C.line } });
