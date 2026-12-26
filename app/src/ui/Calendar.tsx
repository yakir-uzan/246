import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { addDays, MONTHS } from '../lib/day';
import { sameDay } from '../lib/game';
import { IconButton, Press } from './kit';
import { Right } from './Icon';
import { T } from './T';
import { C } from './theme';

/** Picking a day: one month at a time, today marked. */
export function Calendar({ open, value, onPick, onClose }: { open: boolean; value: Date; onPick: (d: Date) => void; onClose: () => void }) {
  return <Modal visible={open} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>{open ? <Month value={value} onPick={onPick} onClose={onClose} /> : null}</Modal>;
}
function Month({ value, onPick, onClose }: { value: Date; onPick: (d: Date) => void; onClose: () => void }) {
  const [m, setM] = useState(() => new Date(value.getFullYear(), value.getMonth(), 1, 12));
  const today = new Date(), lead = m.getDay(), count = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
  const cells = [...Array<null>(lead).fill(null), ...Array.from({ length: count }, (_, i) => addDays(m, i))];
  while (cells.length % 7) cells.push(null);
  const move = (n: number) => setM(new Date(m.getFullYear(), m.getMonth() + n, 1, 12));
  return (
    <Pressable style={s.back} onPress={onClose} accessibilityLabel="סגירה">
      <Pressable style={s.box} onPress={() => {}}>
        <View style={s.head}>
          <IconButton label="החודש הקודם" onPress={() => move(-1)}><Right size={22} /></IconButton>
          <T size={15} w={500}>{`${MONTHS[m.getMonth()]} ${m.getFullYear()}`}</T>
          <IconButton label="החודש הבא" onPress={() => move(1)}><View style={{ transform: [{ scaleX: -1 }] }}><Right size={22} /></View></IconButton>
        </View>
        <View style={s.week}>{['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש'].map((d) => <T key={d} size={11} color={C.dim} center style={s.cell}>{d}׳</T>)}</View>
        {Array.from({ length: cells.length / 7 }, (_, w) => (
          <View key={w} style={s.week}>{cells.slice(w * 7, w * 7 + 7).map((d, i) => d ? (
            <Press key={i} label={`${d.getDate()} ב${MONTHS[d.getMonth()]}`} selected={sameDay(d, value)} onPress={() => onPick(d)} style={[s.cell, s.day]}>
              <View style={[s.dot, sameDay(d, value) ? { backgroundColor: C.blue } : sameDay(d, today) ? { borderWidth: 1.5, borderColor: C.blue } : null]}><T size={13}>{d.getDate()}</T></View>
            </Press>
          ) : <View key={i} style={s.cell} />)}</View>
        ))}
        <Press onPress={() => onPick(today)} style={s.today}><T color={C.blue} size={13} w={500}>היום</T></Press>
      </Pressable>
    </Pressable>
  );
}
const s = StyleSheet.create({
  back: { flex: 1, backgroundColor: '#000000b3', justifyContent: 'center', padding: 20 }, box: { backgroundColor: C.card, borderRadius: 16, padding: 10 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, week: { flexDirection: 'row' }, cell: { flex: 1 },
  day: { height: 46, alignItems: 'center', justifyContent: 'center' }, dot: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  today: { minHeight: 46, alignItems: 'center', justifyContent: 'center' },
});
