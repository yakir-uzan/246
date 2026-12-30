import { ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { leagueRings, teamRings } from '../src/lib/recaps';
import { picks, usePicks, type Pick } from '../src/store/picks';
import { Box, Crest, LeagueMark, PageHead, SwitchRow } from '../src/ui/kit';
import { State } from '../src/ui/State';
import { C } from '../src/ui/theme';

/** Two teams may have the same name in two sports. */
const twin = (p: Pick, all: Pick[]) => all.some((x) => x.id !== p.id && x.name === p.name);
const label = (p: Pick, all: Pick[]) => (twin(p, all) ? `${p.name}, ${p.sport === 2 ? 'כדורסל' : 'כדורגל'}` : p.name);

/** Which recaps ring: by league and by team, each by itself. */
export default function RecapAlerts() {
  const { top, bottom } = useSafeAreaInsets(), mine = usePicks();
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: top }}>
      <PageHead title="התראות על תקצירים" />
      {!mine.leagues.length && !mine.teams.length ? <State title="עוד לא בחרת ליגות או קבוצות" action={{ label: 'הבחירות שלי', onPress: () => router.navigate('/picks') }} /> : (
        <ScrollView contentContainerStyle={{ paddingBottom: bottom + 20 }} showsVerticalScrollIndicator={false}>
          {mine.leagues.length ? <Box title="ליגות" style={{ marginTop: 10 }}>{mine.leagues.map((l, i) => <SwitchRow key={l.id} first={!i} label={label(l, mine.leagues)} icon={<LeagueMark id={l.id} size={26} />} on={leagueRings(mine, l.id)} onChange={(on) => picks.recapLeague(l.id, on)} />)}</Box> : null}
          {mine.teams.length ? <Box title="קבוצות">{mine.teams.map((t, i) => <SwitchRow key={t.id} first={!i} label={label(t, mine.teams)} icon={<Crest id={t.id} size={26} />} on={teamRings(mine, t.id)} onChange={(on) => picks.recapTeam(t.id, on)} />)}</Box> : null}
        </ScrollView>
      )}
    </View>
  );
}
