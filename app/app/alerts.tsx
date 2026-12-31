import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { alertsOn, kindsOff, setAlerts, setKindsOff } from '../src/lib/alerts';
import type { Ring } from '../src/lib/bells';
import { leagueRings, teamRings } from '../src/lib/recaps';
import { picks, usePicks, type Pick } from '../src/store/picks';
import { Box, Card, Crest, LeagueMark, PageHead, SwitchRow } from '../src/ui/kit';
import { Fold } from '../src/ui/motion';
import { C } from '../src/ui/theme';

/** Two teams may have the same name in two sports. */
const twin = (p: Pick, all: Pick[]) => all.some((x) => x.id !== p.id && x.name === p.name);
const label = (p: Pick, all: Pick[]) => (twin(p, all) ? `${p.name}, ${p.sport === 2 ? 'כדורסל' : 'כדורגל'}` : p.name);

const NAMES: { k: Ring; t: string }[] = [{ k: 'morning', t: 'משחקי היום, בכל בוקר ב-09:00' }, { k: 'before', t: '10 דקות לפני המשחק' }, { k: 'start', t: 'תחילת המשחק' }, { k: 'live', t: 'נמצא שידור למשחק' }, { k: 'recap', t: 'התקציר עלה' }];

/** What rings: all of it, each kind by itself, and whose recaps. */
export default function Alerts() {
  const { top, bottom } = useSafeAreaInsets(), mine = usePicks();
  const [ring, setRing] = useState(true), [off, setOff] = useState<Ring[]>([]);
  useEffect(() => { void alertsOn().then(setRing); void kindsOff().then(setOff); }, []);
  const flip = (k: Ring, on: boolean) => { const l = on ? off.filter((x) => x !== k) : [...off, k]; setOff(l); setKindsOff(l); };
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: top }}>
      <PageHead title="התראות" />
      <ScrollView contentContainerStyle={{ paddingBottom: bottom + 20 }} showsVerticalScrollIndicator={false}>
        <Card><SwitchRow first label="התראות" on={ring} onChange={(on) => { setRing(on); setAlerts(on); }} /></Card>
        <Fold open={ring}>
          <Box title="המועדפים והמשחקים שסימנת">{NAMES.map((x, i) => <SwitchRow key={x.k} first={!i} label={x.t} on={!off.includes(x.k)} onChange={(on) => flip(x.k, on)} />)}</Box>
          <Fold open={!off.includes('recap')}>
            {mine.leagues.length ? <Box title="תקצירים לפי ליגה">{mine.leagues.map((l, i) => <SwitchRow key={l.id} first={!i} label={label(l, mine.leagues)} icon={<LeagueMark id={l.id} size={26} />} on={leagueRings(mine, l.id)} onChange={(on) => picks.recapLeague(l.id, on)} />)}</Box> : null}
            {mine.teams.length ? <Box title="תקצירים לפי קבוצה">{mine.teams.map((t, i) => <SwitchRow key={t.id} first={!i} label={label(t, mine.teams)} icon={<Crest id={t.id} size={26} />} on={teamRings(mine, t.id)} onChange={(on) => picks.recapTeam(t.id, on)} />)}</Box> : null}
          </Fold>
        </Fold>
      </ScrollView>
    </View>
  );
}
