import { Fragment, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { facePic, flagPic, leaguePic, teamPic } from '../api/client';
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
export const Flag = ({ id, size = 36 }: { id: number; size?: number }) => <Image source={flagPic(id)} style={{ width: size, height: size, borderRadius: size / 2 }} contentFit="cover" transition={120} recyclingKey={`f${id}`} />;
export const ChannelLogo = ({ c, w }: { c: Channel; w: number }) => <Image source={c.logo} style={{ width: w, height: w / c.ratio }} contentFit="contain" accessibilityLabel={c.name} />;
export const ChannelChip = ({ c, h = 22 }: { c: Channel; h?: number }) => (
  <View style={{ height: h, borderRadius: 6, paddingHorizontal: 8, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' }}>
    <ChannelLogo c={c} w={Math.min(c.ratio * h * 0.52, h * 2.7)} />
  </View>
);

/* ---------- surfaces ---------- */
export const Card = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[s.card, style]}>{children}</View>;
export const CardHead = ({ children, dim }: { children: string; dim?: boolean }) => <View style={s.head}><T size={12.5} lh={17} color={dim ? C.dim : C.text} accessibilityRole="header">{children}</T></View>;
export function Box({ title, dim, children, style }: { title?: string; /** A quiet title. */ dim?: boolean; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <Card style={[s.box, style]}>{title ? <CardHead dim={dim}>{title}</CardHead> : null}{children}</Card>;
}
/** One label and one value. */
export const Line = ({ label, value, onPress, plain }: { label: string; /** A bright label. */ plain?: boolean; value: ReactNode; onPress?: () => void }) => (
  <Press onPress={onPress} style={s.kv}><T color={plain ? C.text : C.dim}>{label}</T>{typeof value === 'string' ? <T style={{ flexShrink: 1 }}>{value}</T> : value}</Press>
);
/** A thin line between things that stand side by side. */
export const Cut = () => <View style={s.cut} />;
/** Up to three numbers side by side, each with its name and a small line under it. */
export const Trio = ({ items }: { items: { v: ReactNode; t: string; sub?: string }[] }) => (
  <View style={s.trio}>{items.map((x, i) => <Fragment key={x.t}>{i ? <Cut /> : null}<View style={s.third}>{typeof x.v === 'string' ? <T size={16} lh={21}>{x.v}</T> : x.v}<T size={11.5} lh={15} center numberOfLines={2}>{x.t}</T>{x.sub ? <T size={11} color={C.dim} center>{x.sub}</T> : null}</View></Fragment>)}</View>
);
export const Press = ({ onPress, children, style, label, selected, slop, role = 'button' }: { onPress?: () => void; children: ReactNode; style?: StyleProp<ViewStyle>; label?: string; selected?: boolean; /** The touch area beyond the drawn one. */ slop?: number; role?: 'button' | 'tab' | 'link' }) => (
  onPress ? <Pressable accessibilityRole={role} accessibilityLabel={label} accessibilityState={selected === undefined ? undefined : { selected }} onPress={onPress} hitSlop={slop} style={({ pressed }) => [style, pressed && { opacity: 0.6 }]}>{children}</Pressable> : <View style={style}>{children}</View>
);
export const IconButton = ({ label, onPress, children, selected }: { label: string; onPress: () => void; children: ReactNode; selected?: boolean }) => <Press label={label} selected={selected} onPress={onPress} style={s.icon}>{children}</Press>;

/* ---------- choosing ---------- */
/** The underlined tabs at the top of a screen or a card. */
export function Tabs<K extends string>({ items, value, onChange, size = 16, scroll, onColor }: { items: { k: K; t: string }[]; value: K; onChange: (k: K) => void; size?: number; scroll?: boolean; /** In a coloured head: all white, the chosen one bold. */ onColor?: boolean }) {
  const inner = items.map((i) => (
    <Press key={i.k} role="tab" selected={i.k === value} onPress={() => onChange(i.k)} style={[s.tab, size > 14 && !onColor && s.tabTop, onColor && s.tabHead, scroll ? { paddingHorizontal: 13 } : { flex: 1 }]}>
      <T size={size} w={onColor && i.k === value ? 700 : 400} color={onColor || i.k === value ? C.text : C.dim}>{i.t}</T>{i.k === value ? <View style={[s.under, size <= 14 && { start: 16, end: 16 }]} /> : null}
    </Press>
  ));
  return scroll ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 6 }}>{inner}</ScrollView> : <View style={{ flexDirection: 'row' }}>{inner}</View>;
}
/** The outlined pills under the video and on player, team and league pages. */
export const PILLS_H = 49;
export function Pills<K extends string>({ items, value, onChange }: { items: { k: K; t: string }[]; value: K; onChange: (k: K) => void }) {
  return (
    <View style={s.pills}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingHorizontal: 8, gap: 4 }}>
        {items.map((i) => (
          <Press key={i.k} role="tab" selected={i.k === value} onPress={() => onChange(i.k)} style={s.pillHit}>
            <View style={[s.pill, { borderColor: i.k === value ? C.blue : 'transparent' }]}><T size={13.5} lh={18} color={i.k === value ? C.text : C.dim}>{i.t}</T></View>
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
export function PageHead({ title, sub, right, onTitle }: { title: string; sub?: string; right?: ReactNode; onTitle?: () => void }) {
  return (
    <View style={s.ph}>
      <View style={{ minWidth: 48, alignItems: 'center' }}>{right}</View>
      <Press onPress={onTitle} role="link" label={onTitle ? title : undefined} style={{ flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}><T size={sub ? 12.5 : 15} lh={sub ? 16 : 20} w={sub ? 400 : 500} center numberOfLines={1}>{title}</T>{sub ? <T size={11} lh={15} color={C.dim} center numberOfLines={1}>{sub}</T> : null}</Press>
      <View style={{ minWidth: 48, alignItems: 'center' }}><IconButton label="חזרה" onPress={goBack}><Back size={24} sw={2.2} /></IconButton></View>
    </View>
  );
}
export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));
export const s = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: R.card, marginHorizontal: 8, marginTop: 10, overflow: 'hidden' },
  box: { marginTop: 32 }, head: { height: 31, justifyContent: 'center', paddingHorizontal: 8, borderBottomWidth: 1, borderColor: C.line },
  kv: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 11, borderTopWidth: 1, borderColor: C.line, marginTop: -1 },
  icon: { minWidth: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  tabHead: { minHeight: 38 }, tabTop: { minHeight: 43, paddingTop: 9 }, tab: { minHeight: 39, alignItems: 'center', justifyContent: 'center' }, under: { position: 'absolute', bottom: 0, start: 0, end: 0, height: 2, backgroundColor: C.blue },
  pills: { backgroundColor: C.card, borderBottomWidth: 1, borderColor: C.line, paddingVertical: 2 },
  trio: { flexDirection: 'row', paddingVertical: 14 }, third: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, paddingHorizontal: 6 }, cut: { width: 1, backgroundColor: '#2b383f' },
  pillHit: { minHeight: 44, justifyContent: 'center' },
  pill: { height: 24, justifyContent: 'center', paddingHorizontal: 15, borderRadius: 12, borderWidth: 1.5 },
  seg: { flexDirection: 'row', marginTop: 12, marginBottom: 4, marginHorizontal: 30, backgroundColor: C.inset, borderRadius: 22, padding: 2 },
  segB: { flex: 1, minHeight: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  ph: { flexDirection: 'row', alignItems: 'center', height: 56, paddingHorizontal: 4 },
});
