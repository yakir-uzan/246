import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import type { LineupMember } from '../api/types';
import { Wordmark } from '../ui/Icon';
import { Press } from '../ui/kit';
import { T } from '../ui/T';
import { LTR, ltr } from '../ui/theme';
import { Pitch, PITCH, spot } from './Pitch';
import { rateColor } from './shared';

/** What is written on the white signs. */
export const INK = '#151e22';
export function Rating({ r }: { r?: number }) { return r && r > 0 ? <View style={[s.rate, { backgroundColor: rateColor(r) }]}><T size={10} w={700} color="#000" lh={11}>{r.toFixed(1)}</T></View> : null; }

export const DOT = 13;
/** One sign on a player's picture. More than one of the same is a number beside it. */
export const Sign = ({ x, y, n = 1, size, children }: { /** From the middle of the picture, in its own radius. */ x: number; y: number; n?: number; size: number; children: ReactNode }) => (
  <View style={[s.sign, n > 1 && s.many, { top: size / 2 + (y * size) / 2 - DOT / 2 }, x < 0 ? { right: size / 2 - (x * size) / 2 - DOT / 2 } : { left: size / 2 + (x * size) / 2 - DOT / 2 }]}>{children}{n > 1 ? <T size={9} lh={11} color={INK}>{n}</T> : null}</View> // rtl-ok: places on a picture
);
/** The rating hangs below the picture, so the name under it starts lower. */
export const under = (m: LineupMember, gap: number) => ({ marginTop: gap + (m.ranking ? 5 : 0) });
/** Eleven players in their places on the grass. */
export const Field = <M extends LineupMember>({ list, name, pic, onPress, formation, children }: { list: M[]; name: (m: M) => string; pic: (m: M) => ReactNode; onPress: (m: M) => void; formation?: string; children?: ReactNode }) => (
  <View style={s.ground}><View style={[s.pitch, LTR]}><View style={s.field}><Pitch /></View>
    {list.map((m) => {
      const at = spot(m.yardFormation?.fieldLine ?? 0, m.yardFormation?.fieldSide ?? 50);
      return <Press key={m.id} onPress={() => onPress(m)} label={name(m)} style={[s.p, { left: `${at.x * 100}%`, top: `${at.y * 100}%` }]}>{pic(m)}<T size={10} lh={13} center numberOfLines={1} style={under(m, 2)}>{name(m)}</T></Press>; // rtl-ok: positions on a physical pitch
    })}
    {children}
    <View pointerEvents="none" style={s.logo}><Wordmark width={34} /></View>
    {formation ? <View style={s.form}><T size={13} lh={16} w={500}>{ltr(formation)}</T></View> : null}
  </View></View>
);
const s = StyleSheet.create({
  // The far end of the pitch is lower than the heads of those who stand there.
  // Room above as the padding of a parent: a margin on a view with a set ratio is taken off its height twice on the phone.
  ground: { paddingTop: 64, paddingHorizontal: 8 }, pitch: { aspectRatio: PITCH.w / PITCH.h }, field: { ...StyleSheet.absoluteFill, borderBottomLeftRadius: 12, borderBottomRightRadius: 12, overflow: 'hidden' }, // rtl-ok: a physical pitch
  p: { position: 'absolute', width: 72, marginLeft: -36, marginTop: -20, alignItems: 'center' }, // rtl-ok: positions on a physical pitch
  sign: { position: 'absolute', minWidth: DOT, height: DOT, borderRadius: DOT / 2, flexDirection: 'row', gap: 1, backgroundColor: '#fff', borderWidth: StyleSheet.hairlineWidth, borderColor: '#cccccc', alignItems: 'center', justifyContent: 'center' },
  many: { paddingHorizontal: 2 },
  rate: { borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2 },
  logo: { position: 'absolute', bottom: '4.4%', start: 0, end: 0, alignItems: 'center', opacity: 0.45 },
  form: { position: 'absolute', bottom: '4%', right: 8, backgroundColor: '#00000021', borderRadius: 10, height: 20, justifyContent: 'center', paddingHorizontal: 8 }, // rtl-ok: positions on a physical pitch
});
