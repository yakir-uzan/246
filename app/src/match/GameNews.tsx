import { useMemo } from 'react';
import { View } from 'react-native';
import { ask } from '../api/asks';
import { useLive } from '../api/useLive';
import { Article, useLiked } from '../news/Article';
import { Gate } from '../ui/State';
import { useMatch } from './shared';

/** The articles written about this game. */
export function GameNews() {
  const { g } = useMatch(), live = useLive(ask.gameNews(g.id)), [liked, like] = useLiked(), list = live.data ?? [];
  const now = useMemo(() => Date.now(), [live.data]);
  return <Gate live={live} empty={!list.length} mood="news" title="אין חדשות על המשחק"><View style={{ paddingTop: 16 }}>{list.map((n) => <Article key={n.url} n={n} on={liked.has(n.url)} onLike={like} now={now} />)}</View></Gate>;
}
