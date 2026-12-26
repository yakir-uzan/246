import AsyncStorage from '@react-native-async-storage/async-storage';
import { FlexWidget, TextWidget, type WidgetTaskHandlerProps } from 'react-native-android-widget';
import { api } from '../api/client';
import { clock, isDone, isLive, sameDay, shortDay } from '../lib/game';
import { picksReady } from '../store/picks';
import { C } from '../ui/theme';

/** The home-screen widget: the next games of my favourite teams (all my teams when no favourite is set). */
type Line = { id: number; teams: string; when: string; live: boolean };
const KEY = 'widget-1', ROWS = 3;

async function next(): Promise<Line[]> {
  const p = await picksReady(), ids = p.favs.length ? p.favs : p.teams.map((t) => t.id);
  if (!ids.length) return [];
  const today = new Date(), tomorrow = new Date(Date.now() + 864e5);
  const word = (iso: string) => { const d = new Date(iso); return sameDay(d, today) ? 'היום' : sameDay(d, tomorrow) ? 'מחר' : shortDay(iso); };
  const seen = new Set<number>();
  return ((await api.fixtures(ids)).games ?? [])
    .filter((g) => !isDone(g) && !seen.has(g.id) && Boolean(seen.add(g.id)))
    .sort((a, b) => a.startTime.localeCompare(b.startTime)).slice(0, ROWS)
    .map((g) => ({ id: g.id, teams: `${g.homeCompetitor.name} - ${g.awayCompetitor.name}`, live: isLive(g), when: isLive(g) ? 'חי' : `${word(g.startTime)} ${clock(g.startTime)}` }));
}

function Games({ lines }: { lines: Line[] }) {
  return (
    <FlexWidget clickAction="OPEN_APP" style={{ width: 'match_parent', height: 'match_parent', backgroundColor: C.card, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 10, justifyContent: 'center', flexGap: 8 }}>
      {lines.length ? lines.map((l) => (
        <FlexWidget key={l.id} clickAction="OPEN_URI" clickActionData={{ uri: `app246://match/${l.id}` }} style={{ width: 'match_parent' }}>
          <TextWidget text={l.teams} maxLines={1} truncate="END" style={{ width: 'match_parent', textAlign: 'right', fontSize: 14, color: C.text }} />{/* rtl-ok: the widget library knows only left, center and right */}
          <TextWidget text={l.when} maxLines={1} style={{ width: 'match_parent', textAlign: 'right', fontSize: 12, color: l.live ? C.red : C.dim }} />{/* rtl-ok: same */}
        </FlexWidget>
      )) : <TextWidget text="אין משחקים קרובים" style={{ width: 'match_parent', textAlign: 'center', fontSize: 14, color: C.dim }} />}
    </FlexWidget>
  );
}

export async function gamesWidget({ widgetAction, renderWidget }: WidgetTaskHandlerProps): Promise<void> {
  if (widgetAction === 'WIDGET_DELETED' || widgetAction === 'WIDGET_CLICK') return;
  let lines: Line[] | null = null;
  try { lines = await next(); await AsyncStorage.setItem(KEY, JSON.stringify(lines)); } catch { /* no signal: the last lines stay */ }
  lines ??= JSON.parse((await AsyncStorage.getItem(KEY).catch(() => null)) ?? '[]') as Line[];
  renderWidget(<Games lines={lines} />);
}
