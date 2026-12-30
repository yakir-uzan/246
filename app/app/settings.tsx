import { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { googleHere, signIn, signOut, useAccount } from '../src/account/google';
import { startOver } from '../src/api/fill';
import { alertsOn, setAlerts } from '../src/lib/alerts';
import { TRIAL } from '../src/playback/trial';
import { setWish, useWish } from '../src/trace/trace';
import { Right } from '../src/ui/Icon';
import { Card, PageHead, Row, SwitchRow } from '../src/ui/kit';
import { T } from '../src/ui/T';
import { UYCredit } from '../src/ui/UYCredit';
import { C } from '../src/ui/theme';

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
          <SwitchRow label="התראות" on={ring} onChange={flip} />
          {ring ? <Row label="התראות על תקצירים" onPress={() => router.navigate('/recaps')} value={<Right size={18} color={C.dim} />} /> : null}
          <Row label="ניקוי נתונים שמורים" onPress={() => void startOver().then((ok) => setCleared(ok ? 'ok' : 'fail'))} value={cleared === 'ok' ? 'נוקה' : cleared === 'fail' ? 'לא הצליח' : undefined} />
          <SwitchRow label="מצב אבחון" on={wish.debug} onChange={(debug) => setWish({ debug })} />
          {wish.debug ? <Row label="אבחון השידורים" onPress={() => router.navigate('/debug')} value={<Right size={18} color={C.dim} />} /> : null}
          {wish.debug ? <SwitchRow label="יומן מפורט" on={wish.detail} onChange={(detail) => setWish({ detail })} /> : null}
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
});
