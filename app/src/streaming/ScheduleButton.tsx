import { useMemo, useState } from 'react';
import { openBrowserAsync } from 'expo-web-browser';
import { Alert, Platform, Modal, ScrollView, View } from 'react-native';
import type { Game } from '../api/types';
import { Press } from '../ui/kit';
import { T } from '../ui/T';
import { C } from '../ui/theme';
import { listing, pages, type Schedule } from './schedules';

const labels = { mirror: 'מפנה ל־Superabbit 07', list: 'לא נמצאה התאמה', unknown: 'לא זוהה לוח נתמך', offline: 'הבדיקה נכשלה', channels: 'ערוצים בלבד' };
export function openSchedule(page: string, url: string) {
  if (Platform.OS === 'web') {
    if (window.confirm(page + '\nפתיחה חיצונית. ייתכנו פרסומות והפניות.')) window.open(url, '_blank', 'noopener,noreferrer');
    return;
  }
  Alert.alert('פתיחת אתר חיצוני', page + '\nייתכנו פרסומות, הימורים והפניות. זמינות השידור לא אומתה.', [
    { text: 'ביטול', style: 'cancel' },
    { text: 'פתיחה', onPress: () => { void openBrowserAsync(url, { dismissButtonStyle: 'close', showTitle: true, toolbarColor: '#151e22' }).catch(() => Alert.alert('לא ניתן לפתוח את הקישור')); } },
  ]);
}

export function ScheduleButton({ game, data, failed, busy, onRetry }: { game: Game; data?: Schedule[]; failed: boolean; busy: boolean; onRetry: () => void }) {
  const [visible, show] = useState(false);
  const rows = useMemo(() => pages.map(page => {
    const schedule: Schedule | undefined = data?.find(s => s.page === page);
    const url = schedule && listing(game, schedule);
    return { page, url, label: url ? 'התאמה אפשרית · פתיחה חיצונית' : schedule ? labels[schedule.state] : failed ? 'הבדיקה נכשלה' : 'בודקים…' };
  }).sort((a,b) => Number(!!b.url) - Number(!!a.url)), [data, game, failed]);
  const count = rows.filter(r => r.url).length;
  return <>
    <Press onPress={() => show(true)} label="בדיקת לוחות חיצוניים" style={{ padding: 12, minHeight: 44 }}>
      <T size={13} color={C.blue}>{busy ? `בודקים לוחות · ${count} התאמות אפשריות` : `התאמות בלוחות בלבד · ${count}`}</T>
    </Press>
    <Modal transparent visible={visible} animationType="fade" onRequestClose={() => show(false)}>
      <View style={{ flex: 1, backgroundColor: '#000a', justifyContent: 'center', padding: 20 }}>
        <View style={{ backgroundColor: C.card, borderRadius: 16, padding: 16, maxHeight: '85%' }}>
          <T size={17} w={700}>לוחות חיצוניים</T>
          <T color={C.dim}>{count ? 'התאמות בלוחות בלבד, לא מספר השידורים הזמינים. הופעה בלוח אינה אישור לשידור.' : busy ? 'הבדיקה עדיין מתבצעת.' : 'לא נמצאה כתובת שמשויכת למשחק. שורות אפורות הן מידע בלבד, לא קישורים.'}</T>
          <Press label="בדיקה חוזרת של מקורות" onPress={onRetry} style={{ paddingVertical: 12 }}><T color={C.blue} w={600}>בדיקה חוזרת של מקורות</T></Press>
          <ScrollView>
            {rows.map(({page, url, label}) => {
              const info = <View style={{ paddingVertical: 9 }}><T size={14}>{page}</T><T color={url ? C.blue : C.dim}>{label}</T></View>;
              return url ? <Press role="link" key={page} label={page + ' ' + label} onPress={() => openSchedule(page, url)}>{info}</Press> : <View key={page}>{info}</View>;
            })}
          </ScrollView>
          <Press label="סגירה" onPress={() => show(false)} style={{ padding: 14 }}><T center w={700}>סגירה</T></Press>
        </View>
      </View>
    </Modal>
  </>;
}
