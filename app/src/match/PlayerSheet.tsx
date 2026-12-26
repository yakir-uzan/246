import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Face, Line, Press } from '../ui/kit';
import { openPlayer } from '../ui/games';
import { T } from '../ui/T';
import { C, ltr } from '../ui/theme';
import { Rating } from './Lineups';
import { useMatch } from './shared';

/** A tap on a player anywhere in the match: what he did in it, and the way to his full page. */
export function PlayerSheet({ id, onClose }: { id: number | null; onClose: () => void }) {
  const { g, member } = useMatch();
  const { bottom } = useSafeAreaInsets();
  const p = member(id ?? undefined), team = p?.competitorId === g.awayCompetitor.id ? g.awayCompetitor : g.homeCompetitor;
  const l = team.lineups?.members?.find((m) => m.id === id), stats = [...(l?.stats ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  return (
    <Modal visible={!!p} transparent animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <Pressable style={s.back} onPress={onClose} accessibilityLabel="סגירה" />
      <View style={[s.sheet, { paddingBottom: bottom + 10 }]}>
        <View style={s.bar} />
        <View style={s.head}><Face id={p?.athleteId} size={64} /><View style={{ flex: 1, gap: 2 }}><T size={15.5} w={600}>{p?.name}</T><T size={11} color={C.dim}>{[team.name, l?.formation?.name ?? l?.position?.name].filter(Boolean).join(' · ')}</T></View><Rating r={l?.ranking} /></View>
        <ScrollView style={{ flexShrink: 1 }}>
          {l?.heatMap ? <Image source={l.heatMap} style={s.heat} contentFit="contain" transition={150} accessibilityLabel="מפת חום" /> : null}
          {stats.map((x) => <Line key={`${x.type}${x.name}`} label={x.name} value={ltr(x.value.replace(/׳/g, "'"))} />)}
        </ScrollView>
        {p?.athleteId ? <Press onPress={() => { onClose(); openPlayer(p.athleteId); }} style={s.full}><T size={13} w={600}>לכל הפרטים</T></Press> : null}
      </View>
    </Modal>
  );
}
const s = StyleSheet.create({
  back: { flex: 1, backgroundColor: '#00000099' }, sheet: { maxHeight: '78%', backgroundColor: C.card, borderTopLeftRadius: 20, borderTopRightRadius: 20 }, bar: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: '#4a5559', marginTop: 8 }, // rtl-ok: both corners are equal
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 }, heat: { width: '100%', aspectRatio: 1.55, marginBottom: 6 }, full: { minHeight: 48, borderRadius: 24, backgroundColor: C.blue, alignItems: 'center', justifyContent: 'center', marginHorizontal: 14, marginTop: 10 },
});
