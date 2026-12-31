import { useMemo, useState, type ReactElement } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { ask } from '../../src/api/asks';
import { useLive, type Live } from '../../src/api/useLive';
import { arranged } from '../../src/lib/order';
import { Article, useLiked } from '../../src/news/Article';
import { HighlightCard } from '../../src/news/Highlights';
import { more, useFound } from '../../src/news/more';
import { MoveRow } from '../../src/news/MoveRow';
import { picks, usePicks } from '../../src/store/picks';
import { Fold, Swap } from '../../src/ui/motion';
import { Card, IconButton, Pills, Tabs } from '../../src/ui/kit';
import { Gate, State } from '../../src/ui/State';
import type { Mood } from '../../src/ui/Morph';
import { Search } from '../../src/ui/Icon';
import { useRoof } from '../../src/ui/roof';
import { Swipe } from '../../src/ui/Swipe';
import { TopBar } from '../../src/ui/TopBar';
import { C, R } from '../../src/ui/theme';

type Part = 'news' | 'films' | 'moves';
const PARTS: { k: Part; t: string }[] = [{ k: 'news', t: 'חדשות' }, { k: 'films', t: 'תקצירים' }, { k: 'moves', t: 'העברות' }];
/** A place in the row a finger passes: every site of the news, then the other parts. */
const site = (name: string) => `news/${name}`;

export default function News() {
  const mine = usePicks(), [part, setPart] = useState<Part>('news'), [source, setSource] = useState(''), roof = useRoof();
  const live = useLive(ask.news()), [liked, like] = useLiked(), all = live.data, now = useMemo(() => Date.now(), [all]);
  // Asked for once the part is opened; until then only what is already here.
  const films = useLive(part === 'films' && mine.ready ? more.highlights(mine) : null), moves = useLive(part === 'moves' && mine.ready ? more.moves(mine) : null);
  // The first search takes a while: what it has already found stands there until the whole list is ready.
  const found = useFound(), filmed = films.data ?? (found.length ? found : undefined);
  const kept = mine.order?.news, sources = useMemo(() => arranged([...new Set((all ?? []).map((n) => n.source))], kept, (k) => k), [all, kept]);
  const here = sources.includes(source) ? source : '', list = useMemo(() => (all ?? []).filter((n) => !here || n.source === here), [all, here]);
  const pills = useMemo(() => [{ k: '', t: 'הכל' }, ...sources.map((k) => ({ k, t: k }))], [sources]);
  const way = [...pills.map((x) => site(x.k)), 'films', 'moves'], at = part === 'news' ? site(here) : part;
  const go = (k: string) => { roof.show(); if (k.startsWith('news/')) { setPart('news'); setSource(k.slice(5)); } else setPart(k as Part); };

  return (
    <View style={s.screen}>
      <TopBar away={roof.away} actions={<IconButton label="חיפוש" onPress={() => router.push('/search')}><Search size={22} sw={2.3} /></IconButton>}>
        <Tabs items={PARTS} value={part} onChange={(k) => go(k === 'news' ? site(here) : k)} />
        <Fold open={part === 'news' && sources.length > 1}><Pills items={pills} value={here} onChange={(k) => go(site(k))} pin={1} onOrder={(l) => picks.order({ news: l.slice(1) })} /></Fold>
      </TopBar>
      <Swipe keys={way} value={at} onChange={go} style={{ flex: 1 }}><Swap view={at} at={way.indexOf(at)} style={{ flex: 1 }}>
        {part === 'news' ? <Feed live={live} list={list} id={(n) => n.url} render={(n) => <Article n={n} on={liked.has(n.url)} onLike={like} now={now} />} none="אין חדשות עכשיו" mood="news" onScroll={roof.onScroll} />
          : part === 'films' ? <Feed live={{ ...films, data: filmed }} list={filmed ?? []} id={(x) => String(x.g.id)} render={(x) => <HighlightCard x={x} />} none="אין תקצירים מהבחירות שלך" mood="recap" onScroll={roof.onScroll} />
          : !mine.leagues.length ? <State title="עוד לא בחרת ליגות" action={{ label: 'הבחירות שלי', onPress: () => router.navigate('/picks') }} />
          : <Feed live={moves} list={moves.data ?? []} id={(x) => String(x.t.id)} render={(x, i, n) => <Card style={[s.part, !i && s.top, i === n - 1 && s.end]}><MoveRow t={x.t} name={x.name} way={x.way} first={!i} /></Card>} none="אין העברות בליגות שלך" onScroll={roof.onScroll} />}
      </Swap></Swipe>
    </View>
  );
}

type FeedProps<A> = { live: Live<unknown>; list: A[]; id: (a: A) => string; render: (a: A, i: number, all: number) => ReactElement; none: string; mood?: Mood; onScroll: ReturnType<typeof useRoof>['onScroll'] };
/** One list of the screen, with the same waiting, empty and pulling for all three. */
function Feed<A>({ live, list, id, render, none, mood, onScroll }: FeedProps<A>) {
  const [pulling, setPulling] = useState(false);
  return (
    <Gate live={live} empty={!list.length} mood={mood} title={none}>
      <FlatList data={list} keyExtractor={id} contentContainerStyle={s.list} renderItem={({ item, index }) => render(item, index, list.length)}
        onScroll={onScroll} scrollEventThrottle={16} initialNumToRender={8} windowSize={7}
        refreshControl={<RefreshControl refreshing={pulling} tintColor={C.blue} colors={[C.blue]} progressBackgroundColor={C.card} onRefresh={() => { setPulling(true); void live.refresh().finally(() => setPulling(false)); }} />} />
    </Gate>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  list: { paddingTop: 16, paddingBottom: 8 },
  part: { marginTop: 0, borderRadius: 0 }, top: { borderTopStartRadius: R.card, borderTopEndRadius: R.card }, end: { borderBottomStartRadius: R.card, borderBottomEndRadius: R.card },
});
