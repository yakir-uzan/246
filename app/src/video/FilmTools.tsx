import { Share, StyleSheet, View } from 'react-native';
import { Save, Share as ShareIcon } from '../ui/Icon';
import { Press } from '../ui/kit';
import { T } from '../ui/T';
import { C } from '../ui/theme';
import { save, useSave } from './download';
import type { Film } from './film';

/** Under a recap: sending it on, and keeping it in the phone's gallery. */
export function FilmTools({ film, name }: { film: Film; name: string }) {
  const now = useSave(film.page);
  const said = !now ? 'הורדה' : now.at === 'busy' ? `מוריד ${Math.floor(now.part * 100)}%` : now.at === 'done' ? 'נשמר בגלריה' : 'נכשל, לנסות שוב';
  return (
    <View style={s.row}>
      <Press label="שיתוף התקציר" onPress={() => { void Share.share({ message: `תקציר: ${name}\n${film.page}` }).catch(() => {}); }} style={s.one}><ShareIcon size={18} sw={1.9} /><T size={13}>שיתוף</T></Press>
      <View style={s.line} />
      <Press label={said} onPress={() => { if (now?.at !== 'busy' && now?.at !== 'done') void save(film); }} style={s.one}><Save size={19} sw={1.9} color={now?.at === 'done' ? C.blue : '#fff'} /><T size={13} color={now?.at === 'done' ? C.blue : undefined} numberOfLines={1}>{said}</T></Press>
    </View>
  );
}
const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card }, one: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, minHeight: 46, paddingHorizontal: 6 },
  line: { width: 1, height: 20, backgroundColor: C.line },
});
