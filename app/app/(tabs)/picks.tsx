import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useDay } from '../../src/api/useDay';
import { isLive } from '../../src/lib/game';
import { usePicks, picks, type Pick } from '../../src/store/picks';
import { openLeague, openPlayer, openTeam } from '../../src/ui/games';
import { Crest, Face, IconButton, LeagueMark, Pills, Press } from '../../src/ui/kit';
import { Ball, Basket, BellFull, Close, Down, Plus, Search, Star } from '../../src/ui/Icon';
import Animated from 'react-native-reanimated';
import { COME, Fold, GO, RISE, Swap, Turn } from '../../src/ui/motion';
import { useRoof } from '../../src/ui/roof';
import { Swipe } from '../../src/ui/Swipe';
import { TopBar } from '../../src/ui/TopBar';
import { T } from '../../src/ui/T';
import { C, R } from '../../src/ui/theme';

type Filter = 'all' | 'favs' | 'teams' | 'leagues' | 'players';
type Undo = { text: string; run: () => void };
const GAP = 3, SIDE = 13;

/** A colour mixed into the card colour, for the glow behind a crest. */
function mix(hex: string, share: number): string {
  const n = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return C.card;
  const out = [0, 1, 2].map((i) => Math.round(n(hex, i) * share + n(C.card, i) * (1 - share)));
  return `#${out.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

function Glow({ color }: { color: string }) {
  const id = `g${useId().replace(/[^a-z0-9]/gi, '')}`;
  return (
    <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs><RadialGradient id={id} cx="50%" cy="25%" rx="72%" ry="72%" fx="50%" fy="25%"><Stop offset="0" stopColor={mix(color, 0.42)} /><Stop offset="1" stopColor={C.card} /></RadialGradient></Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

type TileProps = { w: number; color: string; name: string; sport: number; fav?: boolean; live?: boolean; edit: boolean; onPress: () => void; onLong?: () => void; children: React.ReactNode };
function Tile({ w, color, name, sport, fav, live, edit, onPress, onLong, children }: TileProps) {
  const Sport = sport === 2 ? Basket : Ball;
  return (
    <Press label={edit ? `הסרה, ${name}` : name} onPress={onPress} onLong={onLong} style={[s.tile, { width: w }]}>
      <Glow color={color} />
      {live ? <View style={s.live}><T size={10} lh={11} center>Live</T></View> : fav ? <View style={s.star}><Star on size={18} /></View> : null}
      <View style={s.sport}><Sport size={14} /></View>
      <View style={s.pic}>{children}</View>
      <T size={12} lh={15} center numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ maxWidth: '100%' }}>{name}</T>
      {edit ? <Animated.View entering={COME} exiting={GO} style={s.remove}><Close size={14} color="#fff" sw={2.4} /></Animated.View> : null}
    </Press>
  );
}

function AddTile({ w }: { w: number }) {
  return (
    <Press onPress={() => router.push('/search')} label="חיפוש" style={[s.tile, { width: w }]}>
      <View style={s.pic}><View style={s.plus}><Plus size={31} sw={3.6} /></View></View>
      <T size={12} lh={15} center>חפש</T>
    </Press>
  );
}

function Head({ title, count, live = 0, star, open, onPress }: { title: string; count: number; /** How many of them play now. */ live?: number; star?: boolean; open: boolean; onPress: () => void }) {
  return (
    <Press onPress={onPress} slop={6} label={`${title}, ${open ? 'סגירה' : 'פתיחה'}`} style={s.head}>
      {star ? <Star on size={24} /> : null}
      <T size={12.5} accessibilityRole="header" style={{ flex: 1 }}>{title} <T size={12.5} color={C.dim}>({live ? <><T size={12.5} color={C.red}>{live}</T>/</> : null}{count})</T></T>
      <Turn on={open}><Down size={16} color={C.dim} /></Turn>
    </Press>
  );
}

export default function Picks() {
  const mine = usePicks();
  const { width } = useWindowDimensions();
  const [filter, setFilter] = useState<Filter>('all');
  const [edit, setEdit] = useState(false), roof = useRoof();
  const [undo, setUndo] = useState<Undo | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const w = Math.floor((width - SIDE * 2 - GAP * 2) / 3 - 0.1); // rounded down: three always fit in a row

  const favs = useMemo(() => mine.favs.flatMap((id) => mine.teams.filter((t) => t.id === id)), [mine.favs, mine.teams]);
  const today = useDay(new Date()).data;
  const playing = useMemo(() => new Set((today?.games ?? []).filter(isLive).flatMap((g) => [g.homeCompetitor.id, g.awayCompetitor.id])), [today]);
  const [shut, setShut] = useState<Partial<Record<Filter, boolean>>>({});
  const fold = (f: Filter) => ({ open: !shut[f], onPress: () => setShut((x) => ({ ...x, [f]: !x[f] })) });
  const teams = mine.teams;
  const leagues = mine.leagues;

  const removed = (text: string, run: () => void) => { clearTimeout(timer.current); setUndo({ text, run }); timer.current = setTimeout(() => setUndo(null), 4500); };
  const dropTeam = (p: Pick) => { const was = mine.favs.includes(p.id); picks.team(p); removed(`${p.name} הוסרה`, () => { picks.team(p); if (was) picks.fav(p); }); };
  const dropFav = (p: Pick) => { picks.fav(p); removed(`${p.name} הוסרה מהמועדפים`, () => picks.fav(p)); };
  const dropLeague = (p: Pick) => { picks.league(p); removed(`${p.name} הוסרה`, () => picks.league(p)); };

  const dropPlayer = (p: Pick) => { picks.player(p); removed(`${p.name} הוסר`, () => picks.player(p)); };

  const team = (p: Pick, fromFavs?: boolean) => (
    <Tile key={`${fromFavs ? 'f' : 't'}${p.id}`} w={w} color={p.color ?? C.mark} name={p.name} sport={p.sport} fav={!fromFavs && mine.favs.includes(p.id)} live={!fromFavs && playing.has(p.id)} edit={edit}
      onPress={() => (edit ? (fromFavs ? dropFav(p) : dropTeam(p)) : openTeam(p.id))} onLong={() => picks.fav(p)}>
      <Crest id={p.id} size={56} />
    </Tile>
  );
  const league = (p: Pick) => (
    <Tile key={`l${p.id}`} w={w} color={C.blue} name={p.name} sport={p.sport} edit={edit} onPress={() => (edit ? dropLeague(p) : openLeague(p.id))}>
      <LeagueMark id={p.id} size={52} />
    </Tile>
  );

  const player = (p: Pick) => (
    <Tile key={`p${p.id}`} w={w} color={p.color ?? C.mark} name={p.name} sport={p.sport} edit={edit} onPress={() => (edit ? dropPlayer(p) : openPlayer(p.id))}>
      <Face id={p.id} size={56} rw={0} />
    </Tile>
  );

  const show = (f: Filter) => filter === 'all' || filter === f;
  const items = [{ k: 'all' as const, t: 'הכל' }, { k: 'favs' as const, t: `מועדפים (${favs.length})` }, { k: 'teams' as const, t: `קבוצות (${teams.length})` }, { k: 'leagues' as const, t: `תחרויות (${leagues.length})` }, { k: 'players' as const, t: `שחקנים (${mine.players.length})` }];
  const choose = (k: Filter) => { roof.show(); setFilter(k); };

  return (
    <View style={s.screen}>
      <TopBar away={roof.away}
        actions={<>
          <IconButton label="חיפוש" onPress={() => router.push('/search')}><Search size={22} sw={2.3} /></IconButton>
          <IconButton label="התראות" onPress={() => router.push('/settings')}><BellFull size={23} /></IconButton>
          <Press onPress={() => setEdit((e) => !e)} label={edit ? 'סיום עריכה' : 'עריכה'} selected={edit} style={s.editBtn}><T size={14}>{edit ? 'סיום' : 'עריכה'}</T></Press>
        </>}
      >
        <Pills items={items} value={filter} onChange={choose} />
      </TopBar>
      <Swipe keys={items.map((x) => x.k)} value={filter} onChange={choose} style={{ flex: 1 }}><ScrollView onScroll={roof.onScroll} scrollEventThrottle={16} contentContainerStyle={s.body} showsVerticalScrollIndicator={false}><Swap view={filter} at={items.findIndex((x) => x.k === filter)}>
        {show('favs') ? <><Head title="מועדפים" count={favs.length} star {...fold('favs')} /><Fold open={!shut.favs}><View style={s.grid}><AddTile w={w} />{favs.map((p) => team(p, true))}</View></Fold></> : null}
        {show('teams') ? <><Head title="הקבוצות שלי" count={teams.length} live={teams.filter((p) => playing.has(p.id)).length} {...fold('teams')} /><Fold open={!shut.teams}><View style={s.grid}><AddTile w={w} />{teams.map((p) => team(p))}</View></Fold></> : null}
        {show('leagues') ? <><Head title="התחרויות שלי" count={leagues.length} {...fold('leagues')} /><Fold open={!shut.leagues}><View style={s.grid}><AddTile w={w} />{leagues.map(league)}</View></Fold></> : null}
        {show('players') ? <><Head title="השחקנים שלי" count={mine.players.length} {...fold('players')} /><Fold open={!shut.players}><View style={s.grid}><AddTile w={w} />{mine.players.map(player)}</View></Fold></> : null}
      </Swap></ScrollView></Swipe>
      {undo ? (
        <Animated.View entering={RISE} exiting={GO} style={s.undo}>
          <T size={12} style={{ flex: 1 }} numberOfLines={1}>{undo.text}</T>
          <Press onPress={() => { clearTimeout(timer.current); undo.run(); setUndo(null); }} label="ביטול" style={s.undoBtn}><T size={12.5} w={600} color={C.blue}>ביטול</T></Press>
        </Animated.View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  body: { paddingTop: 8, paddingBottom: 90 },
  editBtn: { minHeight: 44, minWidth: 44, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  head: { backgroundColor: C.card, borderRadius: R.card, marginHorizontal: 8, marginTop: 8, marginBottom: 8, height: 32, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: GAP, rowGap: 8, paddingHorizontal: SIDE },
  tile: { height: 112, borderRadius: R.card, backgroundColor: C.card, overflow: 'hidden', alignItems: 'center', paddingHorizontal: 2 },
  pic: { height: 58, marginTop: 19, marginBottom: 4, justifyContent: 'center' },
  live: { position: 'absolute', top: 8, start: 8, backgroundColor: '#ff5a1f', borderRadius: 6, height: 11, paddingHorizontal: 3.500 },
  star: { position: 'absolute', top: 8, start: 8 },
  sport: { position: 'absolute', top: 9, end: 9 },
  remove: { position: 'absolute', top: 6, start: '50%', marginStart: -11, width: 22, height: 22, borderRadius: 11, backgroundColor: C.red, alignItems: 'center', justifyContent: 'center' },
  plus: { width: 54, height: 54, borderRadius: 27, borderWidth: 5, borderColor: C.text, alignItems: 'center', justifyContent: 'center' },
  undo: { position: 'absolute', start: 12, end: 12, bottom: 14, minHeight: 48, borderRadius: R.card, backgroundColor: C.inset, flexDirection: 'row', alignItems: 'center', gap: 10, paddingStart: 14, paddingEnd: 4 },
  undoBtn: { minHeight: 44, minWidth: 64, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
});
