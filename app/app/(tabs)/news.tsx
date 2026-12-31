import { useMemo, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { ask } from '../../src/api/asks';
import { useLive } from '../../src/api/useLive';
import { arranged } from '../../src/lib/order';
import { Article, useLiked } from '../../src/news/Article';
import { picks, usePicks } from '../../src/store/picks';
import { Swap } from '../../src/ui/motion';
import { IconButton, Tabs } from '../../src/ui/kit';
import { Gate } from '../../src/ui/State';
import { Search } from '../../src/ui/Icon';
import { useRoof } from '../../src/ui/roof';
import { Swipe } from '../../src/ui/Swipe';
import { TopBar } from '../../src/ui/TopBar';
import { C } from '../../src/ui/theme';

export default function News() {
  const live = useLive(ask.news());
  const [source, setSource] = useState('');
  const [pulling, setPulling] = useState(false), roof = useRoof();
  const [liked, like] = useLiked();
  const all = live.data;
  const kept = usePicks().order?.news, sources = useMemo(() => arranged([...new Set((all ?? []).map((n) => n.source))], kept, (k) => k), [all, kept]);
  const list = useMemo(() => (all ?? []).filter((n) => !source || n.source === source), [all, source]);
  const now = useMemo(() => Date.now(), [all]);
  const tabs = useMemo(() => [{ k: '', t: 'הכל' }, ...sources.map((k) => ({ k, t: k }))], [sources]);

  const here = sources.includes(source) ? source : '', choose = (k: string) => { roof.show(); setSource(k); };

  return (
    <View style={s.screen}>
      <TopBar away={roof.away} actions={<IconButton label="חיפוש" onPress={() => router.push('/search')}><Search size={22} sw={2.3} /></IconButton>}>
        <Tabs items={tabs} value={here} onChange={choose} scroll pin={1} onOrder={(l) => picks.order({ news: l.slice(1) })} />
      </TopBar>
      <Swipe keys={tabs.map((x) => x.k)} value={here} onChange={choose} style={{ flex: 1 }}><Swap view={source} at={tabs.findIndex((x) => x.k === source)} style={{ flex: 1 }}><Gate live={live} empty={list.length === 0} mood="news" title="אין חדשות עכשיו">
        <FlatList
          data={list} keyExtractor={(n) => n.url} contentContainerStyle={s.list}
          renderItem={({ item }) => <Article n={item} on={liked.has(item.url)} onLike={like} now={now} />}
          onScroll={roof.onScroll} scrollEventThrottle={16} initialNumToRender={4} windowSize={7}
          refreshControl={<RefreshControl refreshing={pulling} tintColor={C.blue} colors={[C.blue]} progressBackgroundColor={C.card} onRefresh={() => { setPulling(true); void live.refresh().finally(() => setPulling(false)); }} />}
        />
      </Gate></Swap></Swipe>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  list: { paddingTop: 16, paddingBottom: 8 },
});
