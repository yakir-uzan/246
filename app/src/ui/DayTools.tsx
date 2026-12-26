import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { dayName } from '../lib/day';
import { IconButton, Press } from './kit';
import { T } from './T';
import { C } from './theme';

/** The calendar and the live switch of the screens that list a day's games. */
export const DayButton = ({ day, onPress }: { day: Date; onPress: () => void }) => (
  <IconButton label={`בחירת יום, ${dayName(day)}`} onPress={onPress}>
    <View style={s.cal}><Svg width={26} height={26} viewBox="0 0 24 24" fill="none" stroke="#fff"><Path d="M3 4h18v17H3z" strokeWidth={2} /><Path d="M3 6.500h18" strokeWidth={4} /></Svg><T size={11} w={600} lh={14} style={s.calN}>{day.getDate()}</T></View>
  </IconButton>
);
export const LiveSwitch = ({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) => (
  <Press label="רק משחקים חיים" selected={on} onPress={() => onChange(!on)} style={s.liveHit}><View style={[s.live, { alignItems: on ? 'flex-end' : 'flex-start' }]}><View style={[s.knob, on && { backgroundColor: C.red }]}><T size={12} w={500} lh={22} center>חי</T></View></View></Press>
);
export const DayLine = ({ day, total }: { day: Date; total: number }) => <View style={s.day}><T size={15}>{dayName(day)}{total ? <T size={15} color={C.dim}>{` (${total} משחקים)`}</T> : null}</T></View>;
const s = StyleSheet.create({
  cal: { width: 26, height: 26 }, calN: { position: 'absolute', start: 0, end: 0, top: 9.5, textAlign: 'center' },
  liveHit: { height: 44, justifyContent: 'center' }, live: { width: 52, height: 26, borderRadius: 13, backgroundColor: '#3d4548', padding: 2 }, knob: { width: 34, height: 22, borderRadius: 11, backgroundColor: '#7c8386' },
  day: { backgroundColor: C.card, alignItems: 'center', paddingTop: 8, paddingBottom: 10 },
});
