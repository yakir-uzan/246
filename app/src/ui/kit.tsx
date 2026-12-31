import { Fragment, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Switch, View, type StyleProp, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { facePic, flagPic, leaguePic, teamPic } from '../api/client';
import { landOf } from '../api/store';
import type { Channel } from '../data/channels';
import Animated from 'react-native-reanimated';
import { MS, soft } from './motion';
import { Strip } from './Strip';
import { T } from './T';
import { Back, Cup } from './Icon';
import { Pic } from './Pic';
import { C, R } from './theme';

/* ---------- pictures ---------- */
export const Crest = ({ id, size = 27 }: { id: number; size?: number }) => <Pic url={teamPic(id)} style={{ width: size, height: size }} />;
/** Leagues whose official mark is dark on transparent get its white version. */
const DARK_MARKS = new Set([7]);
export const LeagueMark = ({ id, size = 26 }: { id: number; size?: number }) => <Pic url={leaguePic(id, landOf(id))} style={{ width: size, height: size }} tint={DARK_MARKS.has(id) ? '#fff' : undefined} instead={<Cup size={size * 0.8} color={C.dim} />} />;
export const Face = ({ id, size = 36, ring = '#6b7173', rw = 1.5 }: { id?: number; size?: number; ring?: string; rw?: number }) => <Pic url={facePic(id ?? 0)} first={require('../../assets/face.png')} fit="cover" style={{ width: size, height: size, borderRadius: size / 2, borderWidth: rw, borderColor: ring, backgroundColor: '#fff' }} />;
export const Flag = ({ id, size = 36 }: { id: number; size?: number }) => <Pic url={flagPic(id)} fit="cover" style={{ width: size, height: size, borderRadius: size / 2 }} />;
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
/** The bottom of a card that shows only the start of something. */
export const More = ({ t = 'עוד', onPress }: { t?: string; onPress: () => void }) => <Press onPress={onPress} label={t} style={s.more}><T size={12} color={C.dim} center>{t}</T></Press>;
/** A thin line between things that stand side by side. */
export const Cut = () => <View style={s.cut} />;
/** Up to three numbers side by side, each with its name and a small line under it. */
export const Trio = ({ items }: { items: { v: ReactNode; t: string; sub?: string }[] }) => (
  <View style={s.trio}>{items.map((x, i) => <Fragment key={x.t}>{i ? <Cut /> : null}<View style={s.third}>{typeof x.v === 'string' ? <T size={16} lh={21}>{x.v}</T> : x.v}<T size={11.5} lh={15} center numberOfLines={2}>{x.t}</T>{x.sub ? <T size={11} color={C.dim} center>{x.sub}</T> : null}</View></Fragment>)}</View>
);
const Touch = Animated.createAnimatedComponent(Pressable);
type PressProps = { onPress?: () => void; onLong?: () => void; children: ReactNode; style?: StyleProp<ViewStyle>; label?: string; selected?: boolean; /** The touch area beyond the drawn one. */ slop?: number; role?: 'button' | 'tab' | 'link'; /** A small thing also sinks a little under the finger. */ sink?: boolean };
/** Everything that can be pressed answers the finger the same way. */
export function Press({ onPress, onLong, children, style, label, selected, slop, role = 'button', sink }: PressProps) {
  const [down, setDown] = useState(false);
  if (!onPress) return <View style={style}>{children}</View>;
  return <Touch accessibilityRole={role} accessibilityLabel={label} accessibilityState={selected === undefined ? undefined : { selected }} onPress={onPress} onLongPress={onLong} onPressIn={() => setDown(true)} onPressOut={() => setDown(false)} hitSlop={slop} style={[style, soft(sink ? ['opacity', 'transform'] : ['opacity'], MS.press), down && (sink ? s.sunk : s.down)]}>{children}</Touch>;
}
export const IconButton = ({ label, onPress, children, selected }: { label: string; onPress: () => void; children: ReactNode; selected?: boolean }) => <Press sink label={label} selected={selected} onPress={onPress} style={s.icon}>{children}</Press>;

/** A line of a settings card: what it is, and its value or where it leads. */
export const Row = ({ label, value, onPress, first, icon }: { label: string; value?: ReactNode; onPress?: () => void; first?: boolean; icon?: ReactNode }) => (
  <Press onPress={onPress} label={label} style={[s.line, first && { borderTopWidth: 0 }]}>
    {icon}<T size={14} style={{ flex: 1 }}>{label}</T>
    {typeof value === 'string' ? <T size={12.5} color={C.dim}>{value}</T> : value}
  </Press>
);
export const SwitchRow = ({ label, on, onChange, first, icon }: { label: string; on: boolean; onChange: (on: boolean) => void; first?: boolean; icon?: ReactNode }) => (
  <Row label={label} first={first} icon={icon} onPress={() => onChange(!on)} value={<Switch value={on} onValueChange={onChange} accessibilityLabel={label} trackColor={{ true: C.blue, false: C.inset }} thumbColor="#fff" />} />
);

/* ---------- choosing ---------- */
type Choice<K extends string> = { items: { k: K; t: string; /** Something there is happening now. */ dot?: boolean }[]; value: K; onChange: (k: K) => void; /** The row can be put in another order by dragging. */ onOrder?: (keys: K[]) => void; pin?: number };
/** The underlined tabs at the top of a screen or a card. */
export function Tabs<K extends string>({ items, value, onChange, onOrder, pin, size = 16, scroll, onColor }: Choice<K> & { size?: number; scroll?: boolean; /** In a coloured head: all white, the chosen one bold. */ onColor?: boolean }) {
  const name = new Map(items.map((i) => [i.k, i.t])), now = new Set(items.filter((i) => i.dot).map((i) => i.k));
  return <Strip keys={items.map((i) => i.k)} value={value} scroll={scroll} onOrder={onOrder} pin={pin} row={scroll ? { paddingHorizontal: 6 } : undefined} cell={scroll ? undefined : { flex: 1 }} mark={s.under} inset={size <= 14 ? 16 : 0} render={(k) => (
    <Press role="tab" selected={k === value} onPress={() => onChange(k)} style={[s.tab, size > 14 && !onColor && s.tabTop, onColor && s.tabHead, scroll && { paddingHorizontal: 13 }]}><T size={size} w={onColor && k === value ? 700 : 400} color={onColor || k === value ? C.text : C.dim}>{name.get(k)}{now.has(k) ? <T size={size * 0.75} color={onColor ? C.text : C.red}> ●</T> : null}</T></Press>
  )} />;
}
/** The outlined pills under the video and on player, team and league pages. */
export const PILLS_H = 49;
export function Pills<K extends string>({ items, value, onChange, onOrder, pin }: Choice<K>) {
  const name = new Map(items.map((i) => [i.k, i.t])), now = new Set(items.filter((i) => i.dot).map((i) => i.k));
  return <View style={s.pills}><Strip scroll onOrder={onOrder} pin={pin} keys={items.map((i) => i.k)} value={value} gap={4} row={s.pillRow} mark={s.pill} render={(k) => (
    <Press role="tab" selected={k === value} onPress={() => onChange(k)} style={s.pillHit}><T size={13.5} lh={18} color={k === value ? C.text : C.dim}>{name.get(k)}</T>{now.has(k) ? <View style={s.pillDot} /> : null}</Press>
  )} /></View>;
}
/** Home team / away team. */
export const Segment = ({ items, value, onChange }: { items: string[]; value: number; onChange: (i: number) => void }) => (
  <View style={s.seg}><Strip keys={items.map((_, i) => String(i))} value={String(value)} cell={{ flex: 1 }} mark={s.segOn} render={(k) => { const i = Number(k), on = i === value; return <Press role="tab" selected={on} onPress={() => onChange(i)} slop={8} style={s.segB}><T size={13} lh={17} color={on ? '#fff' : C.blue} numberOfLines={1}>{items[i]}</T></Press>; }} /></View>
);

/* ---------- heads ---------- */
export function PageHead({ title, sub, right, onTitle, center }: { title: string; sub?: string; right?: ReactNode; onTitle?: () => void; /** Stands where the title would. */ center?: ReactNode }) {
  // Both sides take the width of the wider one, so the title stands in the middle of the screen.
  const [side, setSide] = useState(48);
  return (
    <View style={s.ph}>
      <View style={{ width: side, alignItems: 'flex-start' }}><View onLayout={(e) => setSide(Math.max(48, Math.ceil(e.nativeEvent.layout.width)))} style={{ minWidth: 48, alignItems: 'center' }}>{right}</View></View>
      {center ? <View style={{ flex: 1, alignItems: 'center' }}>{center}</View> : <Press onPress={onTitle} role="link" label={onTitle ? title : undefined} style={{ flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}><T size={sub ? 12.5 : 15} lh={sub ? 16 : 20} w={sub ? 400 : 500} center numberOfLines={1}>{title}</T>{sub ? <T size={11} lh={15} color={C.dim} center numberOfLines={1}>{sub}</T> : null}</Press>}
      <View style={{ width: side, alignItems: 'flex-end' }}><IconButton label="חזרה" onPress={goBack}><Back size={24} sw={2.2} /></IconButton></View>
    </View>
  );
}
export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));
export const s = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: R.card, marginHorizontal: 8, marginTop: 10, overflow: 'hidden' },
  box: { marginTop: 32 }, head: { height: 31, justifyContent: 'center', paddingHorizontal: 8, borderBottomWidth: 1, borderColor: C.line },
  kv: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 11, borderTopWidth: 1, borderColor: C.line, marginTop: -1 },
  line: { flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingHorizontal: 14, gap: 12, borderTopWidth: 1, borderColor: C.line },
  icon: { minWidth: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  tabHead: { minHeight: 38 }, tabTop: { minHeight: 43, paddingTop: 9 }, tab: { minHeight: 39, alignItems: 'center', justifyContent: 'center' }, under: { bottom: 0, height: 2, backgroundColor: C.blue },
  pills: { backgroundColor: C.card, borderBottomWidth: 1, borderColor: C.line, paddingVertical: 2 },
  trio: { flexDirection: 'row', paddingVertical: 14 }, third: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, paddingHorizontal: 6 }, cut: { width: 1, backgroundColor: '#2b383f' },
  pillDot: { position: 'absolute', end: 6, top: 19, width: 6, height: 6, borderRadius: 3, backgroundColor: C.red },
  pillRow: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 8, gap: 4 }, pillHit: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16.5 },
  pill: { top: 10, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: C.blue }, down: { opacity: 0.55 }, sunk: { opacity: 0.55, transform: [{ scale: 0.92 }] },
  seg: { marginTop: 15, marginBottom: 4, alignSelf: 'center', width: 252, backgroundColor: C.card, borderRadius: 15, padding: 1 }, segOn: { top: 0, bottom: 0, borderRadius: 14, backgroundColor: C.blue },
  segB: { minHeight: 28, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  more: { minHeight: 44, justifyContent: 'center', borderTopWidth: 1, borderColor: C.line },
  ph: { flexDirection: 'row', alignItems: 'center', height: 56, paddingHorizontal: 4 },
});
