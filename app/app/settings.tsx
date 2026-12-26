import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Constants from 'expo-constants';
import { Directory, Paths } from 'expo-file-system';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Back } from '../src/ui/Icon';
import { Card, PageHead, Press } from '../src/ui/kit';
import { T } from '../src/ui/T';
import { UYCredit } from '../src/ui/UYCredit';
import { C } from '../src/ui/theme';

/** Empties the answers kept on the phone (scores, news); the screens fetch them again. */
function clearSaved(): boolean {
  try {
    for (const e of new Directory(Paths.cache).list()) if (e instanceof Directory && e.name.startsWith('answers-')) for (const f of e.list()) f.delete();
    return true;
  } catch { return false; }
}

const Row = ({ label, value, onPress, first }: { label: string; value?: ReactNode; onPress?: () => void; first?: boolean }) => (
  <Press onPress={onPress} label={label} style={[s.row, !first && s.sep]}>
    <T size={16}>{label}</T>
    {typeof value === 'string' ? <T size={14.5} color={C.dim}>{value}</T> : value}
  </Press>
);

export default function Settings() {
  const { top, bottom } = useSafeAreaInsets();
  const [cleared, setCleared] = useState<'' | 'ok' | 'fail'>('');
  return (
    <View style={[s.screen, { paddingTop: top }]}>
      <PageHead title="הגדרות" />
      <ScrollView contentContainerStyle={[s.body, { paddingBottom: bottom }]} showsVerticalScrollIndicator={false}>
        <Card>
          <Row first label="הבחירות שלי" onPress={() => router.navigate('/picks')} value={<Back size={18} color={C.dim} />} />
          <Row label="ניקוי נתונים שמורים" onPress={() => setCleared(clearSaved() ? 'ok' : 'fail')} value={cleared === 'ok' ? 'נוקה' : cleared === 'fail' ? 'לא הצליח' : undefined} />
          <Row label="גרסה" value={Constants.expoConfig?.version ?? ''} />
        </Card>
        <View style={{ flex: 1 }} />
        <UYCredit />
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  body: { flexGrow: 1 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 52, paddingHorizontal: 14, gap: 12 },
  sep: { borderTopWidth: 1.5, borderColor: C.line },
});
