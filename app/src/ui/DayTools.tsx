import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { dayName } from '../lib/day';
import { Down, Up } from './Icon';
import { IconButton, Press } from './kit';
import Animated from 'react-native-reanimated';
import { COME, GO, soft } from './motion';
import { T } from './T';
import { C } from './theme';

/** The calendar and the live switch of the screens that list a day's games. */
export const DayButton = ({ day, open, onPress }: { day: Date; /** The calendar is open. */ open: boolean; onPress: () => void }) => (
  <IconButton selected={open} label={`בחירת יום, ${dayName(day)}`} onPress={onPress}>
    <View style={s.cal}><Svg width={20} height={20} viewBox="0 0 20 20" fill="none" stroke={open ? C.blue : '#fff'}><Path d="M.6.6h18.800v18.800H.6z" strokeWidth={1.200} /><Path d="M0 2.200h20" strokeWidth={4.400} /></Svg><T size={9.5} lh={12} color={open ? C.blue : C.text} style={s.calN}>{day.getDate()}</T></View>
  </IconButton>
);
/** count: how many games are being played now. */
export const LiveSwitch = ({ on, count = 0, onChange }: { on: boolean; count?: number; onChange: (v: boolean) => void }) => (
  <Press label={count ? `רק משחקים חיים, ${count} עכשיו` : 'רק משחקים חיים'} selected={on} onPress={() => onChange(!on)} style={s.liveHit}><View style={s.live}><Animated.View style={[s.knob, on ? s.knobOn : s.knobOff, soft(['transform', 'backgroundColor'])]}><T size={11} lh={22} center>Live</T></Animated.View></View>{count ? <View style={s.count}><T size={10} lh={13} center>{count}</T></View> : null}</Press>
);
const Total = ({ n, size }: { n: number; size: number }) => <T size={size} lh={17} color={C.dim}>{n === 1 ? 'משחק אחד' : `${n} משחקים`}</T>;
/** The day now at the top of a list; it stays while the days pass under it. */
export const DayBar = ({ day, total }: { day: Date; total: number }) => <View style={s.bar}><T size={13.5} lh={18}>{dayName(day)}{total ? <T size={13.5} color={C.dim}> (<Total n={total} size={13.5} />)</T> : null}</T></View>;
/** Between one day and the next. */
export const DayBreak = ({ day, total }: { day: Date; total: number }) => (
  <View style={s.brk}><View style={s.brkRow}><View style={s.dash} /><T size={16} lh={21} color={C.dim}>{dayName(day)}</T><View style={s.dash} /></View><Total n={total} size={12.5} /></View>
);
/** Back to today, from any other day. At the far side of the top, beside the title of the part that is held there. */
export const TodayButton = ({ day, onPress }: { day: Date; onPress: () => void }) => {
  const Arrow = day > new Date() ? Up : Down;
  return <Animated.View entering={COME} exiting={GO} pointerEvents="box-none" style={s.todayBox}><Press label="חזרה להיום" slop={11} onPress={onPress} style={s.today}><T size={13.5} lh={18}>היום</T><Arrow size={13} /></Press></Animated.View>;
};
const s = StyleSheet.create({
  cal: { width: 20, height: 20 }, calN: { position: 'absolute', start: 0, end: 0, top: 5.500, textAlign: 'center' },
  liveHit: { height: 44, marginStart: 5, justifyContent: 'center' }, live: { width: 49.5, height: 24, borderRadius: 12, backgroundColor: '#444c50', padding: 1 }, knob: { width: 36, height: 22, borderRadius: 11 }, knobOn: { backgroundColor: C.red, transform: [{ translateX: 0 }] }, knobOff: { backgroundColor: '#9da0a2', transform: [{ translateX: -11.5 }] },
  count: { position: 'absolute', top: 1, start: -8, minWidth: 16, height: 16, borderRadius: 8, paddingHorizontal: 2, borderWidth: 1, borderColor: '#fff', backgroundColor: '#9da0a2', justifyContent: 'center' },
  bar: { height: 32, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' },
  brk: { alignItems: 'center', gap: 1.500, paddingTop: 33, paddingBottom: 17 }, brkRow: { flexDirection: 'row', alignItems: 'center', gap: 10 }, dash: { width: 12, height: 1, backgroundColor: '#4a5357' },
  todayBox: { position: 'absolute', start: 8, end: 8, top: 9, alignItems: 'flex-end' }, today: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, height: 22, minWidth: 66, paddingHorizontal: 11, borderRadius: 11, backgroundColor: C.blue },
});
