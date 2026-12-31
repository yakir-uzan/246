import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { GameRow, openGame, said } from '../ui/games';
import { Play } from '../ui/Icon';
import { Card, Press } from '../ui/kit';
import { Pic } from '../ui/Pic';
import type { Highlight } from './more';
import { C } from '../ui/theme';

/** A recap among the news: its picture, and the game with its score under it. Both open the game, where the recap plays. */
export const HighlightCard = memo(function HighlightCard({ x: { g, film } }: { x: Highlight }) {
  return (
    <Card style={s.card}>
      <Press onPress={() => openGame(g.id)} label={`תקציר, ${said(g)}`} style={s.pic}>
        <Pic url={film.image} style={StyleSheet.absoluteFill} fit="cover" fade={150} />
        <View style={s.play}><Play size={30} /></View>
      </Press>
      <GameRow g={g} first dated />
    </Card>
  );
});
const s = StyleSheet.create({
  card: { marginTop: 0, marginBottom: 16 }, pic: { aspectRatio: 16 / 9, backgroundColor: C.inset, alignItems: 'center', justifyContent: 'center' },
  play: { width: 62, height: 62, borderRadius: 31, borderWidth: 4, borderColor: '#fff', backgroundColor: '#00000066', alignItems: 'center', justifyContent: 'center' },
});
