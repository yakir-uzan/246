import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { addDays, MONTHS } from '../lib/day';
import { sameDay } from '../lib/game';
import { IconButton, Press } from './kit';
import { Right } from './Icon';
import { Sheet, Swap } from './motion';
import { T } from './T';
import { C } from './theme';

/** Picking a day: one month at a time, today marked. */
export function Calendar({ open, value, minDay, onPick, onClose }: { open: boolean; value: Date; minDay?: Date; onPick: (d: Date) => void; onClose: () => void }) {
  return <Sheet open={open} onClose={onClose}><Month minDay={minDay} value={value} onPick={onPick} /></Sheet>;
}
function Month({ value, minDay, onPick }: { value: Date; minDay?: Date; onPick: (d: Date) => void }) {
  const [m, setM] = useState(() => new Date(value.getFullYear(), value.getMonth(), 1, 12));
  const today = new Date(), lead = m.getDay(), count = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
  const cells = [...Array<null>(lead).fill(null), ...Array.from({ length: count }, (_, i) => addDays(m, i))];
  // Always six weeks, so the box keeps its size from month to month.
  while (cells.length < 42) cells.push(null);
  const move = (n: number) => setM(new Date(m.getFullYear(), m.getMonth() + n, 1, 12));
  return (
      <View style={s.box}>
        <View style={s.head}>
          {minDay && addDays(m, -1) < addDays(minDay, 0) ? <View style={{width:44}} /> : <IconButton label="החודש הקודם" onPress={() => move(-1)}><Right size={22} /></IconButton>}
          <T size={15} w={500}>{`${MONTHS[m.getMonth()]} ${m.getFullYear()}`}</T>
          <IconButton label="החודש הבא" onPress={() => move(1)}><View style={{ transform: [{ scaleX: -1 }] }}><Right size={22} /></View></IconButton>
        </View>
        <View style={s.week}>{['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש'].map((d) => <T key={d} size={11} color={C.dim} center style={s.cell}>{d}׳</T>)}</View>
        <Swap view={m.getTime()} at={m.getTime()}>{Array.from({ length: cells.length / 7 }, (_, w) => (
          <View key={w} style={s.week}>{cells.slice(w * 7, w * 7 + 7).map((d, i) => d && (!minDay || d >= addDays(minDay, 0)) ? (
            <Press key={i} label={`${d.getDate()} ב${MONTHS[d.getMonth()]}`} selected={sameDay(d, value)} onPress={() => onPick(d)} style={[s.cell, s.day]}>
              <View style={[s.dot, sameDay(d, value) ? { backgroundColor: C.blue } : sameDay(d, today) ? { borderWidth: 1.5, borderColor: C.blue } : null]}><T size={13}>{d.getDate()}</T></View>
            </Press>
          ) : <View key={i} style={s.cell} />)}</View>
        ))}</Swap>
        <Press onPress={() => onPick(today)} style={s.today}><T color={C.blue} size={13} w={500}>היום</T></Press>
      </View>
  );
}
const s = StyleSheet.create({
  box: { backgroundColor: C.card, borderRadius: 16, padding: 10 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, week: { flexDirection: 'row' }, cell: { flex: 1 },
  day: { height: 46, alignItems: 'center', justifyContent: 'center' }, dot: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  today: { minHeight: 46, alignItems: 'center', justifyContent: 'center' },
});
