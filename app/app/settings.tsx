import { useEffect, useState, type ReactNode } from 'react';
import { Alert, ScrollView, StyleSheet, Switch, View } from 'react-native';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { googleHere, signIn, signOut, useAccount } from '../src/account/google';
import { startOver } from '../src/api/fill';
import { alertsOn, setAlerts } from '../src/lib/alerts';
import { TRIAL } from '../src/playback/trial';
import { setWish, useWish } from '../src/trace/trace';
import { Right } from '../src/ui/Icon';
import { Card, PageHead, Press } from '../src/ui/kit';
import { T } from '../src/ui/T';
import { UYCredit } from '../src/ui/UYCredit';
import { C } from '../src/ui/theme';

const Row = ({ label, value, onPress, first }: { label: string; value?: ReactNode; onPress?: () => void; first?: boolean }) => (
  <Press onPress={onPress} label={label} style={[s.row, !first && s.sep]}>
    <T size={14}>{label}</T>
    {typeof value === 'string' ? <T size={12.5} color={C.dim}>{value}</T> : value}
  </Press>
);

export default function Settings() {
  const { top, bottom } = useSafeAreaInsets();
  const [cleared, setCleared] = useState<'' | 'ok' | 'fail'>('');
  const [ring, setRing] = useState(true);
  useEffect(() => { void alertsOn().then(setRing); }, []);
  const me = useAccount(), wish = useWish();
  const account = () => (me.email ? Alert.alert('להתנתק מחשבון גוגל?', 'הבחירות יישארו בטלפון ובגיבוי.', [{ text: 'ביטול', style: 'cancel' }, { text: 'התנתקות', style: 'destructive', onPress: () => void signOut() }]) : void signIn());
  const flip = (on: boolean) => { setRing(on); setAlerts(on); };
  return (
    <View style={[s.screen, { paddingTop: top }]}>
      <PageHead title="הגדרות" />
      <ScrollView contentContainerStyle={[s.body, { paddingBottom: bottom }]} showsVerticalScrollIndicator={false}>
        <Card>
          <Row first label="הבחירות שלי" onPress={() => router.navigate('/picks')} value={<Right size={18} color={C.dim} />} />
          {googleHere() ? <Row label="חשבון גוגל" onPress={account} value={me.busy ? 'מתחבר…' : me.problem || me.email || 'התחברות'} /> : null}
          <Row label="התראה על שידור ותקציר" onPress={() => flip(!ring)} value={<Switch value={ring} onValueChange={flip} accessibilityLabel="התראה על שידור ותקציר למועדפים" trackColor={{ true: C.blue, false: C.inset }} thumbColor="#fff" />} />
          <Row label="ניקוי נתונים שמורים" onPress={() => void startOver().then((ok) => setCleared(ok ? 'ok' : 'fail'))} value={cleared === 'ok' ? 'נוקה' : cleared === 'fail' ? 'לא הצליח' : undefined} />
          <Row label="מצב אבחון" onPress={() => setWish({ debug: !wish.debug })} value={<Switch value={wish.debug} onValueChange={(debug) => setWish({ debug })} accessibilityLabel="מצב אבחון" trackColor={{ true: C.blue, false: C.inset }} thumbColor="#fff" />} />
          {wish.debug ? <Row label="אבחון השידורים" onPress={() => router.navigate('/debug')} value={<Right size={18} color={C.dim} />} /> : null}
          {wish.debug ? <Row label="יומן מפורט" onPress={() => setWish({ detail: !wish.detail })} value={<Switch value={wish.detail} onValueChange={(detail) => setWish({ detail })} accessibilityLabel="יומן מפורט" trackColor={{ true: C.blue, false: C.inset }} thumbColor="#fff" />} /> : null}
          {TRIAL ? <Row label="בדיקת ניגון" onPress={() => router.navigate('/trial')} value={<Right size={18} color={C.dim} />} /> : null}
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
  sep: { borderTopWidth: 1, borderColor: C.line },
});
