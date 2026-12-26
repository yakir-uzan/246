import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { picks, usePicks } from '../store/picks';
import { Box, Face, IconButton, Line, Press, Trio } from '../ui/kit';
import { openPlayer } from '../ui/games';
import { Star } from '../ui/Icon';
import { T } from '../ui/T';
import { C, ltr } from '../ui/theme';
import { Rating } from './Lineups';
import { useMatch } from './shared';

/** A tap on a player anywhere in the match: what he did in it, his team-mates on both sides, and the way to his full page. */
export function PlayerSheet({ id, onClose }: { id: number | null; onClose: () => void }) {
  const { g, member, open } = useMatch(), mine = usePicks();
  const { top, bottom } = useSafeAreaInsets();
  const p = member(id ?? undefined), team = p?.competitorId === g.awayCompetitor.id ? g.awayCompetitor : g.homeCompetitor;
  const list = (team.lineups?.members ?? []).filter((m) => m.stats?.length), at = list.findIndex((m) => m.id === id), l = team.lineups?.members?.find((m) => m.id === id);
  const stats = [...(l?.stats ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)), tops = stats.filter((x) => x.isTop), main = (tops.length >= 3 ? tops : stats).slice(0, 3), rest = stats.filter((x) => !main.includes(x));
  const who = p?.athleteId, on = mine.players.some((x) => x.id === who), fix = (v: string) => ltr(v.replace(/׳/g, "'"));
  const beside = (m?: { id: number }) => (m ? <Press onPress={() => open(m.id)} label={member(m.id)?.name} slop={4} style={{ opacity: 0.45 }}><Face id={member(m.id)?.athleteId} size={40} rw={0} /></Press> : <View style={{ width: 40 }} />);
  const role = [p?.jerseyNumber !== undefined && p.jerseyNumber >= 0 ? ltr(`#${p.jerseyNumber}`) : '', l?.formation?.name ?? l?.position?.name].filter(Boolean).join(', ');
  return (
    <Modal visible={!!p} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <View style={[s.over, { paddingTop: top + 16, paddingBottom: bottom + 16 }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="סגירה" />
        <View style={s.card}>
          <View style={s.head}>
            <View style={s.faces}>{beside(at > 0 ? list[at - 1] : undefined)}<View><Face id={who} size={56} rw={0} /><View style={s.rate}><Rating r={l?.ranking} /></View></View>{beside(at >= 0 ? list[at + 1] : undefined)}</View>
            <T size={14} lh={19} center>{p?.name}</T><T size={11} color={C.dim} center>{role || team.name}</T>
            {who ? <View style={s.star}><IconButton label={on ? 'הסרה מהשחקנים שלי' : 'הוספה לשחקנים שלי'} selected={on} onPress={() => picks.player({ id: who, name: p?.name ?? '', sport: g.sportId, color: team.color })}><Star on={on} size={23} /></IconButton></View> : null}
          </View>
          <ScrollView key={id ?? 0} style={{ flexShrink: 1 }} contentContainerStyle={{ paddingBottom: 12 }}>
            {l?.heatMap ? <Image source={l.heatMap} style={s.heat} contentFit="contain" transition={150} accessibilityLabel="מפת חום" /> : null}
            {main.length ? <Box title="סטטיסטיקות מרכזיות" style={s.in}><Trio items={main.map((x) => ({ v: fix(x.value), t: x.shortName ?? x.name }))} /></Box> : null}
            {rest.length ? <Box title="כללי" style={s.in}>{rest.map((x) => <Line key={`${x.type}${x.name}`} plain label={x.name} value={fix(x.value)} />)}</Box> : null}
          </ScrollView>
          <View style={s.foot}><Press onPress={onClose} style={s.end}><T color={C.dim}>סיום</T></Press>{who ? <><View style={s.cut} /><Press onPress={() => { onClose(); openPlayer(who); }} style={s.end}><T color={C.blue}>פרטי שחקן</T></Press></> : null}</View>
        </View>
      </View>
    </Modal>
  );
}
const s = StyleSheet.create({
  over: { flex: 1, backgroundColor: '#000000aa', justifyContent: 'center', paddingHorizontal: 20 }, card: { maxHeight: '100%', flexShrink: 1, borderRadius: 16, backgroundColor: '#0b1013', overflow: 'hidden' },
  head: { backgroundColor: C.card, alignItems: 'center', paddingTop: 10, paddingBottom: 12, gap: 1 }, faces: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }, rate: { position: 'absolute', bottom: -4, end: -10 }, star: { position: 'absolute', top: 4, start: 4 },
  heat: { width: '100%', aspectRatio: 1.55, marginTop: 10 }, in: { marginTop: 14 },
  foot: { flexDirection: 'row', alignItems: 'center', height: 46, backgroundColor: C.card, borderTopWidth: 1, borderColor: C.line }, end: { flex: 1, height: 46, alignItems: 'center', justifyContent: 'center' }, cut: { width: 1, height: 46, backgroundColor: C.line },
});
