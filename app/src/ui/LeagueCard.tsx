import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Game } from '../api/types';
import type { Group } from '../data/home';
import { isLive } from '../lib/game';
import { GameRow, openLeague } from './games';
import { Card, IconButton, LeagueMark, Press } from './kit';
import { Down } from './Icon';
import { LeagueTable } from './Standings';
import { T } from './T';
import { C, ltr } from './theme';

/** A competition and its games of the day: folds, counts live games, opens its table in place. */
export function LeagueCard({ g, extra }: { g: Group; extra?: (g: Game) => ReactNode }) {
  const [open, setOpen] = useState(true);
  const [table, setTable] = useState(false);
  const live = g.games.filter(isLive).length;
  return (
    <Card style={{ marginBottom: 0 }}>
      <View style={s.head}>
        <Press onPress={() => openLeague(g.c.id)} style={s.name}><LeagueMark id={g.c.id} /><T size={15} style={{ flex: 1 }} numberOfLines={1}>{g.c.name}{g.country ? <T size={15} color={C.dim}>{` (${g.country})`}</T> : null}</T></Press>
        <T color={C.dim}>{live ? <T color={C.red}>{ltr(live)}</T> : null}{live ? ' / ' : ''}{ltr(g.games.length)}</T>
        <IconButton label={open ? 'סגירה' : 'פתיחה'} onPress={() => setOpen(!open)}><View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}><Down size={20} color={C.dim} /></View></IconButton>
      </View>
      {open ? g.games.map((x) => <View key={x.id}><GameRow g={x} />{extra?.(x)}</View>) : null}
      {open && g.c.hasStandings ? <><Press onPress={() => setTable(!table)} style={s.more}><T size={13.5} color={C.dim}>{table ? 'הסתר טבלה' : 'הצג טבלה'}</T></Press>{table ? <LeagueTable id={g.c.id} sport={g.c.sportId} mark={g.games.flatMap((x) => [x.homeCompetitor.id, x.awayCompetitor.id])} /> : null}</> : null}
    </Card>
  );
}
const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', paddingStart: 9 }, name: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  more: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderTopWidth: 1.5, borderColor: C.line },
});
