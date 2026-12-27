import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Game } from '../api/types';
import type { Group } from '../data/home';
import { isLive } from '../lib/game';
import { GameRow, openLeague } from './games';
import { Card, LeagueMark, Press } from './kit';
import { Down } from './Icon';
import { Fold, Turn } from './motion';
import { LeagueTable } from './Standings';
import { T } from './T';
import { C, ltr } from './theme';

/** The name of a competition above its games; it opens the competition's page. */
export const LeagueHead = ({ g, country }: { g: Group; country?: boolean }) => (
  <Press onPress={() => openLeague(g.c.id)} label={g.name} role="link" slop={5} style={country ? s.wide : s.name}>
    <LeagueMark id={g.c.id} size={country ? 24 : 20} /><T size={12.5} lh={17} w={country ? 500 : 400} style={{ flex: 1 }} numberOfLines={1}>{g.name}{country && g.country ? <T size={12.5} color={C.dim}>{` (${g.country})`}</T> : null}</T>
  </Press>
);
/** A competition and its games of the day: folds, counts live games, opens its table in place. */
export function LeagueCard({ g, extra }: { g: Group; extra?: (g: Game) => ReactNode }) {
  const [open, setOpen] = useState(true);
  const [table, setTable] = useState(false);
  const live = g.games.filter(isLive).length;
  return (
    <Card style={s.card}>
      <View style={s.head}>
        <LeagueHead g={g} country />
        <T size={12.5} color={C.dim}>{live ? <T color={C.red}>{ltr(live)}</T> : null}{live ? '/' : ''}{ltr(g.games.length)}</T>
        <Press label={open ? 'סגירה' : 'פתיחה'} slop={6} onPress={() => setOpen(!open)} style={s.fold}><Turn on={open}><Down size={16} color={C.dim} /></Turn></Press>
      </View>
      <Fold open={open}>
        {g.games.map((x) => <View key={x.id}><GameRow g={x} />{extra?.(x)}</View>)}
        {g.c.hasStandings ? <><Press onPress={() => setTable(!table)} slop={8} style={s.more}><T size={11} color={C.dim}>{table ? 'הסתר טבלה' : 'הצג טבלה'}</T></Press><Fold open={table}><LeagueTable id={g.c.id} sport={g.c.sportId} mark={g.games.flatMap((x) => [x.homeCompetitor.id, x.awayCompetitor.id])} /></Fold></> : null}
      </Fold>
    </Card>
  );
}
const s = StyleSheet.create({
  card: { marginTop: 0, marginBottom: 8 }, head: { flexDirection: 'row', alignItems: 'center' }, fold: { width: 34, height: 35, alignItems: 'center', justifyContent: 'center' },
  name: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, height: 35, paddingHorizontal: 6.5 }, wide: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, height: 35, paddingStart: 12 },
  more: { height: 23, alignItems: 'center', justifyContent: 'center', borderTopWidth: 1, borderColor: C.line },
});
