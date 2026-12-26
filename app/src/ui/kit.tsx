import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { facePic, leaguePic, teamPic } from '../api/client';
import type { Channel } from '../data/channels';
import { T } from './T';
import { Back } from './Icon';
import { C, R } from './theme';

/* ---------- pictures ---------- */
export const Crest = ({ id, size = 27 }: { id: number; size?: number }) => <Image source={teamPic(id, size > 40 ? 180 : 96)} style={{ width: size, height: size }} contentFit="contain" transition={120} recyclingKey={`t${id}`} />;
/** Leagues whose official mark is dark on transparent get its white version. */
const DARK_MARKS = new Set([7]);
export const LeagueMark = ({ id, size = 26 }: { id: number; size?: number }) => <Image source={leaguePic(id, size > 40 ? 180 : 96)} style={{ width: size, height: size }} tintColor={DARK_MARKS.has(id) ? '#fff' : undefined} contentFit="contain" transition={120} recyclingKey={`l${id}`} />;
export const Face = ({ id, size = 36, ring = '#6b7173', rw = 1.5 }: { id?: number; size?: number; ring?: string; rw?: number }) => (
  <Image source={facePic(id ?? 0, size > 50 ? 200 : 120)} style={{ width: size, height: size, borderRadius: size / 2, borderWidth: rw, borderColor: ring, backgroundColor: '#fff' }} contentFit="cover" transition={120} recyclingKey={`a${id}`} />
);
export const ChannelLogo = ({ c, w }: { c: Channel; w: number }) => <Image source={c.logo} style={{ width: w, height: w / c.ratio }} contentFit="contain" accessibilityLabel={c.name} />;
export const ChannelChip = ({ c, h = 22 }: { c: Channel; h?: number }) => (
  <View style={{ height: h, borderRadius: 6, paddingHorizontal: 8, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' }}>
    <ChannelLogo c={c} w={Math.min(c.ratio * h * 0.52, h * 2.7)} />
  </View>
);

/* ---------- surfaces ---------- */
export const Card = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[s.card, style]}>{children}</View>;
export const CardHead = ({ children }: { children: string }) => <View style={s.head}><T size={14.5} w={500} accessibilityRole="header">{children}</T></View>;
export function Box({ title, children, style }: { title?: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <Card style={style}>{title ? <CardHead>{title}</CardHead> : null}{children}</Card>;
}
/** One label and one value. */
export const Line = ({ label, value, onPress }: { label: string; value: ReactNode; onPress?: () => void }) => (
  <Press onPress={onPress} style={s.kv}><T color={C.dim}>{label}</T>{typeof value === 'string' ? <T style={{ flexShrink: 1 }}>{value}</T> : value}</Press>
);
export const Press = ({ onPress, children, style, label, selected, role = 'button' }: { onPress?: () => void; children: ReactNode; style?: StyleProp<ViewStyle>; label?: string; selected?: boolean; role?: 'button' | 'tab' | 'link' }) => (
  onPress ? <Pressable accessibilityRole={role} accessibilityLabel={label} accessibilityState={selected === undefined ? undefined : { selected }} onPress={onPress} style={({ pressed }) => [style, pressed && { opacity: 0.6 }]}>{children}</Pressable> : <View style={style}>{children}</View>
);
export const IconButton = ({ label, onPress, children, selected }: { label: string; onPress: () => void; children: ReactNode; selected?: boolean }) => <Press label={label} selected={selected} onPress={onPress} style={s.icon}>{children}</Press>;

/* ---------- choosing ---------- */
/** The underlined tabs at the top of a screen or a card. */
export function Tabs<K extends string>({ items, value, onChange, size = 17, scroll }: { items: { k: K; t: string }[]; value: K; onChange: (k: K) => void; size?: number; scroll?: boolean }) {
  const inner = items.map((i) => (
    <Press key={i.k} role="tab" selected={i.k === value} onPress={() => onChange(i.k)} style={[s.tab, scroll ? { paddingHorizontal: 13 } : { flex: 1 }, { borderColor: i.k === value ? C.blue : 'transparent' }]}>
      <T size={size} color={i.k === value ? C.text : C.dim}>{i.t}</T>
    </Press>
  ));
  return scroll ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 6 }}>{inner}</ScrollView> : <View style={{ flexDirection: 'row' }}>{inner}</View>;
}
/** The outlined pills under the video and on player, team and league pages. */
export function Pills<K extends string>({ items, value, onChange }: { items: { k: K; t: string }[]; value: K; onChange: (k: K) => void }) {
  return (
    <View style={s.pills}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingHorizontal: 8, gap: 4 }}>
        {items.map((i) => (
          <Press key={i.k} role="tab" selected={i.k === value} onPress={() => onChange(i.k)} style={s.pillHit}>
            <View style={[s.pill, { borderColor: i.k === value ? C.blue : 'transparent' }]}><T size={14.5} color={i.k === value ? C.text : C.dim}>{i.t}</T></View>
          </Press>
        ))}
      </ScrollView>
    </View>
  );
}
/** Home team / away team. */
export const Segment = ({ items, value, onChange }: { items: string[]; value: number; onChange: (i: number) => void }) => (
  <View style={s.seg}>{items.map((t, i) => <Press key={i} role="tab" selected={i === value} onPress={() => onChange(i)} style={[s.segB, i === value && { backgroundColor: C.blue }]}><T w={i === value ? 500 : 400} color={i === value ? '#fff' : C.blue} numberOfLines={1}>{t}</T></Press>)}</View>
);

/* ---------- heads ---------- */
export function PageHead({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  return (
    <View style={s.ph}>
      <IconButton label="חזרה" onPress={goBack}><Back size={24} /></IconButton>
      <View style={{ flex: 1, alignItems: 'center' }}><T size={sub ? 13.5 : 17} w={sub ? 400 : 500} center numberOfLines={1}>{title}</T>{sub ? <T size={12} color={C.dim} center numberOfLines={1}>{sub}</T> : null}</View>
      <View style={{ minWidth: 48, alignItems: 'center' }}>{right}</View>
    </View>
  );
}
export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));
/** The coloured top of a player, a team or a league page. */
export function Hero({ color, title, right, children }: { color: string; title: string; right?: ReactNode; children: ReactNode }) {
  return (
    <LinearGradient colors={[`${color}aa`, `${color}33`, '#000000']}>
      <PageHead title={title} right={right} />
      <View style={{ alignItems: 'center', gap: 8, paddingBottom: 18, paddingHorizontal: 16 }}>{children}</View>
    </LinearGradient>
  );
}
export const s = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: R.card, marginHorizontal: 8, marginTop: 10, overflow: 'hidden' },
  head: { paddingHorizontal: 12, paddingVertical: 11, borderBottomWidth: 1.5, borderColor: C.line },
  kv: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 11, borderTopWidth: 1.5, borderColor: C.line, marginTop: -1.5 },
  icon: { minWidth: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  tab: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 2 },
  pills: { backgroundColor: C.card, borderBottomWidth: 1, borderColor: C.line, paddingVertical: 4 },
  pillHit: { minHeight: 44, justifyContent: 'center' },
  pill: { paddingHorizontal: 13, paddingVertical: 4, borderRadius: R.pill, borderWidth: 1.5 },
  seg: { flexDirection: 'row', marginTop: 12, marginBottom: 4, marginHorizontal: 30, backgroundColor: C.inset, borderRadius: 22, padding: 2 },
  segB: { flex: 1, minHeight: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  ph: { flexDirection: 'row', alignItems: 'center', minHeight: 48, paddingHorizontal: 2 },
});
