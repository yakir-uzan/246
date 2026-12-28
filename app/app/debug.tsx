import { useEffect, useState } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import Constants from 'expo-constants';
import * as Clipboard from 'expo-clipboard';
import * as Updates from 'expo-updates';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { googleHere, signIn, useAccount } from '../src/account/google';
import { isFault, sayFault } from '../src/playback/fault';
import { joined, report, summary } from '../src/trace/report';
import { linesOf, providers, reach, type ProviderState, type Reach, type ServerLine } from '../src/trace/server';
import { sendNow, useTrace, wipe } from '../src/trace/trace';
import { Card, Line, PageHead, Pills, Press } from '../src/ui/kit';
import { State } from '../src/ui/State';
import { T } from '../src/ui/T';
import { C, ltr, LTR } from '../src/ui/theme';

const FOUND: Record<string, string> = { STREAM_FOUND: 'נמצא שידור', STREAM_NOT_AVAILABLE: 'אין שידור', DISCOVERY_FAILED: 'החיפוש נכשל', UNKNOWN: 'לא ידוע' };
const STATE: Record<string, string> = { NOT_STARTED: 'לא התחיל', IDLE: 'לפני טעינה', LOADING: 'נטען', PLAYING: 'מנגן', OPEN: 'דף פתוח, אי אפשר לאמת', PAUSED: 'מושהה', BUFFERING: 'ממתין לנתונים', FAILED: 'נכשל', UNAVAILABLE: 'לא זמין', CLOSED: 'נסגר' };
const PICTURE: Record<string, string> = { VERIFIED: 'אומתה', STARTED: 'התחילה', UNVERIFIABLE: 'מתנגן, אי אפשר לאמת', NONE: 'לא הייתה' };
const SOUND: Record<string, string> = { TRACK_PRESENT: 'יש ערוץ קול', AUDIO_MISSING: 'אין ערוץ קול', UNVERIFIABLE: 'אי אפשר לאמת' };
const REACH: Record<Reach, string> = { on: 'מחובר', signin: 'צריך להתחבר עם גוגל', down: 'לא עונה' };
const MODE: Record<string, string> = { NATIVE: 'נגן של האפליקציה', EMBED: 'נגן רשמי מוטמע', WEBVIEW: 'דף הספק בתוך האפליקציה', SITE: 'נגן של אתר רשמי', PAGE: 'דף בתוך האפליקציה' };
const FROM: Record<string, string> = { external: 'מקור לא רשום', 'official-embed': 'שידור רשמי', 'official-site': 'אתר רשמי', 'official-page': 'דף המשדר' };
const STANDS: Record<string, string> = { off: 'כבוי', broken: 'הקובץ לא נטען', unlicensed: 'אין רישיון בתוקף' };
const LAST: Record<string, string> = { STREAM_FOUND: 'מצא שידור', STREAM_NOT_AVAILABLE: 'אין שידור', MATCH_NOT_FOUND: 'המשחק לא אצלו', MATCH_CONFIDENCE_TOO_LOW: 'התאמה לא בטוחה', PROVIDER_UNAVAILABLE: 'לא ענה', DISCOVERY_FAILED: 'החיפוש נכשל' };
const stands = (p: ProviderState) => STANDS[p.state] ?? (p.circuit === 'closed' ? `${p.lastFinding ? LAST[p.lastFinding] ?? 'פעיל' : 'פעיל'}, ציון ${ltr(String(Math.round(p.mark.score * 100)))}` : `בהפסקה אחרי תקלות, ${ltr(long(p.backInMs))}`);
const time = (t: number) => new Date(t).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const long = (ms: number) => { const n = Math.round(ms / 1000); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };
const why = (code: string) => (isFault(code) ? sayFault(code) : code === 'APP_GONE' ? 'האפליקציה נסגרה באמצע' : code || 'אין');

/** What happened in each attempt to watch, from the phone's log and the server's, joined by one id. */
export default function Debug() {
  const { top, bottom } = useSafeAreaInsets(), { attempts, waiting, reached } = useTrace(), me = useAccount();
  const [cid, setCid] = useState<string>(), [lines, setLines] = useState<{ cid: string; list: ServerLine[] }>(), [seen, setSeen] = useState<Reach>(), [copied, setCopied] = useState(false), [all, setAll] = useState<ProviderState[] | null>(null);
  const a = attempts.find((x) => x.cid === cid) ?? attempts[0], id = a?.cid;
  useEffect(() => { void reach().then(setSeen); void providers().then(setAll); sendNow(); }, [me.email]);
  useEffect(() => { setCopied(false); if (id) void linesOf(id).then((list) => setLines({ cid: id, list })); }, [id, waiting]);
  const server = reached ?? seen, list = a && lines?.cid === a.cid ? lines.list : [], sum = a ? summary(a) : null;
  const copy = async () => {
    if (!a) return;
    const text = report(a, await linesOf(a.cid), { version: Constants.expoConfig?.version ?? '', update: Updates.updateId ?? 'none', system: `${Platform.OS} ${String(Platform.Version ?? '')}`, server: server ?? 'unknown', providers: await providers() ?? undefined });
    setCopied(await Clipboard.setStringAsync(text).catch(() => false));
  };
  return (
    <View style={[s.screen, { paddingTop: top }]}>
      <PageHead title="אבחון השידורים" />
      <ScrollView contentContainerStyle={{ paddingBottom: bottom + 24 }} showsVerticalScrollIndicator={false}>
        <Card>
          <Line plain label="השרת" value={server === 'signin' && !googleHere() ? 'רק באפליקציה המותקנת' : server ? REACH[server] : 'בודקים'} onPress={server === 'signin' && googleHere() ? () => void signIn() : undefined} />
          <Line plain label="ממתין לשליחה" value={ltr(String(waiting))} />
        </Card>
        {all?.length ? <Card>{all.map((p) => <Line plain key={p.id} label={p.name ?? p.id} value={stands(p)} />)}</Card> : null}
        {!a || !sum ? <State mood="empty" title="עוד אין ניסיונות צפייה" /> : <>
          {attempts.length > 1 ? <Pills items={attempts.map((x) => ({ k: x.cid, t: time(x.from) }))} value={a.cid} onChange={setCid} /> : null}
          <Card>
            <Line plain label="מה נפתח" value={a.match} />
            <Line plain label="חיפוש" value={FOUND[sum.found] ?? sum.found} />
            <Line plain label="ספק" value={FROM[sum.provider] ?? (sum.provider || 'אין')} />
            <Line plain label="דרך הניגון" value={MODE[sum.mode] ?? 'אין'} />
            <Line plain label="הנגן" value={STATE[sum.state] ?? sum.state} />
            <Line plain label="תקלה אחרונה" value={why(sum.fault)} />
            <Line plain label="התחברויות מחדש" value={ltr(String(sum.retries))} />
            <Line plain label="מעברים בין מקורות" value={ltr(String(sum.moves))} />
            <Line plain label="זמן צפייה" value={ltr(long(sum.watched))} />
            <Line plain label="תמונה" value={PICTURE[sum.picture] ?? sum.picture} />
            <Line plain label="קול" value={SOUND[sum.audio] ?? sum.audio} />
          </Card>
          <Press label="העתקת דוח מלא" onPress={() => void copy()} style={s.act}><T w={600}>{copied ? 'הדוח הועתק' : 'העתקת דוח מלא'}</T></Press>
          <Card style={[s.log, LTR]}>
            {joined(a, list).map((e, i) => <T key={i} size={10.5} lh={15} color={e.level === 'ERROR' ? C.red : e.level === 'WARN' ? '#ffc21a' : C.dim}>{ltr([time(e.at), e.side === 'server' ? 'server' : '', e.stage, e.status, e.code, e.provider, e.reason ?? e.message].filter(Boolean).join(' '))}</T>)}
          </Card>
          <Press label="ניקוי היומן" onPress={wipe} style={s.act}><T color={C.dim}>ניקוי היומן בטלפון</T></Press>
        </>}
      </ScrollView>
    </View>
  );
}
const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  act: { minHeight: 48, marginHorizontal: 12, marginVertical: 8, borderRadius: 24, backgroundColor: C.inset, alignItems: 'center', justifyContent: 'center' },
  log: { padding: 12, gap: 4 },
});
