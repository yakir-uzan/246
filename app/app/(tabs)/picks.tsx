import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { usePicks, picks, type Pick } from '../../src/store/picks';
import { openLeague, openTeam } from '../../src/ui/games';
import { Crest, IconButton, LeagueMark, Pills, Press } from '../../src/ui/kit';
import { Ball, Basket, Close, Plus, Search, Star } from '../../src/ui/Icon';
import { TopBar } from '../../src/ui/TopBar';
import { T } from '../../src/ui/T';
import { C, R } from '../../src/ui/theme';

type Filter = 'all' | 'favs' | 'teams' | 'leagues';
type Undo = { text: string; run: () => void };
const GAP = 3, SIDE = 14;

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
      <Defs><RadialGradient id={id} cx="50%" cy="40%" rx="72%" ry="72%" fx="50%" fy="40%"><Stop offset="0" stopColor={mix(color, 0.42)} /><Stop offset="1" stopColor={C.card} /></RadialGradient></Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

type TileProps = { w: number; color: string; name: string; sport: number; fav?: boolean; edit: boolean; onPress: () => void; onLong?: () => void; children: React.ReactNode };
function Tile({ w, color, name, sport, fav, edit, onPress, onLong, children }: TileProps) {
  const Sport = sport === 2 ? Basket : Ball;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={edit ? `הסרה, ${name}` : name} onPress={onPress} onLongPress={onLong} style={({ pressed }) => [s.tile, { width: w }, name.length > 16 && s.long, pressed && { opacity: 0.6 }]}>
      <Glow color={color} />
      {fav ? <View style={s.star}><Star on size={18} /></View> : null}
      <View style={s.sport}><Sport size={16} /></View>
      {children}
      <T size={13} lh={15} center numberOfLines={2} style={s.name}>{name}</T>
      {edit ? <View style={s.remove}><Close size={14} color="#fff" sw={2.4} /></View> : null}
    </Pressable>
  );
}

function AddTile({ w }: { w: number }) {
  return (
    <Press onPress={() => router.push('/search')} label="חיפוש" style={[s.tile, s.add, { width: w }]}>
      <View style={s.plus}><Plus size={30} sw={2.4} /></View>
      <T size={13} center style={s.name}>חפש</T>
    </Press>
  );
}

function Head({ title, count, star }: { title: string; count: number; star?: boolean }) {
  return (
    <View style={s.head}>
      {star ? <Star on size={21} /> : null}
      <T size={14.5} accessibilityRole="header">{title}</T><T size={14.5} color={C.dim}>{`(${count})`}</T>
    </View>
  );
}

export default function Picks() {
  const mine = usePicks();
  const { width } = useWindowDimensions();
  const [filter, setFilter] = useState<Filter>('all');
  const [edit, setEdit] = useState(false);
  const [undo, setUndo] = useState<Undo | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const w = (width - SIDE * 2 - GAP * 2) / 3;

  const favs = useMemo(() => mine.favs.flatMap((id) => mine.teams.filter((t) => t.id === id)), [mine.favs, mine.teams]);
  const teams = mine.teams;
  const leagues = mine.leagues;

  const removed = (text: string, run: () => void) => { clearTimeout(timer.current); setUndo({ text, run }); timer.current = setTimeout(() => setUndo(null), 4500); };
  const dropTeam = (p: Pick) => { const was = mine.favs.includes(p.id); picks.team(p); removed(`${p.name} הוסרה`, () => { picks.team(p); if (was) picks.fav(p); }); };
  const dropFav = (p: Pick) => { picks.fav(p); removed(`${p.name} הוסרה מהמועדפים`, () => picks.fav(p)); };
  const dropLeague = (p: Pick) => { picks.league(p); removed(`${p.name} הוסרה`, () => picks.league(p)); };

  const team = (p: Pick, fromFavs?: boolean) => (
    <Tile key={`${fromFavs ? 'f' : 't'}${p.id}`} w={w} color={p.color ?? C.mark} name={p.name} sport={p.sport} fav={mine.favs.includes(p.id)} edit={edit}
      onPress={() => (edit ? (fromFavs ? dropFav(p) : dropTeam(p)) : openTeam(p.id))} onLong={() => picks.fav(p)}>
      <Crest id={p.id} size={p.name.length > 16 ? 52 : 60} />
    </Tile>
  );
  const league = (p: Pick) => (
    <Tile key={`l${p.id}`} w={w} color={C.blue} name={p.name} sport={p.sport} edit={edit} onPress={() => (edit ? dropLeague(p) : openLeague(p.id))}>
      <LeagueMark id={p.id} size={52} />
    </Tile>
  );

  const show = (f: Filter) => filter === 'all' || filter === f;
  const items = [{ k: 'all' as const, t: 'הכל' }, { k: 'favs' as const, t: `מועדפים (${favs.length})` }, { k: 'teams' as const, t: `קבוצות (${teams.length})` }, { k: 'leagues' as const, t: `תחרויות (${leagues.length})` }];

  return (
    <View style={s.screen}>
      <TopBar
        actions={<>
          <IconButton label="חיפוש" onPress={() => router.push('/search')}><Search sw={2.2} /></IconButton>
          <Press onPress={() => setEdit((e) => !e)} label={edit ? 'סיום עריכה' : 'עריכה'} selected={edit} style={s.editBtn}><T size={16}>{edit ? 'סיום' : 'עריכה'}</T></Press>
        </>}
      >
        <Pills items={items} value={filter} onChange={setFilter} />
      </TopBar>
      <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
        {show('favs') ? <><Head title="מועדפים" count={favs.length} star /><View style={s.grid}>{favs.map((p) => team(p, true))}</View></> : null}
        {show('teams') ? <><Head title="הקבוצות שלי" count={teams.length} /><View style={s.grid}><AddTile w={w} />{teams.map((p) => team(p))}</View></> : null}
        {show('leagues') ? <><Head title="התחרויות שלי" count={leagues.length} /><View style={s.grid}><AddTile w={w} />{leagues.map(league)}</View></> : null}
      </ScrollView>
      {undo ? (
        <View style={s.undo}>
          <T size={14} style={{ flex: 1 }} numberOfLines={1}>{undo.text}</T>
          <Press onPress={() => { clearTimeout(timer.current); undo.run(); setUndo(null); }} label="ביטול" style={s.undoBtn}><T size={14.5} w={600} color={C.blue}>ביטול</T></Press>
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  body: { paddingBottom: 90 },
  editBtn: { minHeight: 44, minWidth: 44, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  head: { backgroundColor: C.card, borderRadius: R.card, marginHorizontal: 8, marginTop: 16, marginBottom: 8, minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: GAP, rowGap: 8, paddingHorizontal: SIDE },
  tile: { height: 117, borderRadius: R.card, backgroundColor: C.card, overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end', gap: 8, paddingHorizontal: 4, paddingBottom: 13 },
  long: { gap: 5, paddingBottom: 9 },
  name: { minHeight: 15 },
  star: { position: 'absolute', top: 8, start: 8 },
  sport: { position: 'absolute', top: 9, end: 9 },
  remove: { position: 'absolute', top: 6, start: '50%', marginStart: -11, width: 22, height: 22, borderRadius: 11, backgroundColor: C.red, alignItems: 'center', justifyContent: 'center' },
  add: { justifyContent: 'center', gap: 6, paddingBottom: 0 },
  plus: { width: 56, height: 56, borderRadius: 28, borderWidth: 3, borderColor: C.text, alignItems: 'center', justifyContent: 'center' },
  undo: { position: 'absolute', start: 12, end: 12, bottom: 14, minHeight: 48, borderRadius: R.card, backgroundColor: C.inset, flexDirection: 'row', alignItems: 'center', gap: 10, paddingStart: 14, paddingEnd: 4 },
  undoBtn: { minHeight: 44, minWidth: 64, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
});
