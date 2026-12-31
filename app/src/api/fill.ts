import { AppState, Platform } from 'react-native';
import { Image } from 'expo-image';
import * as Network from 'expo-network';
import { isMine } from '../data/home';
import { addDays } from '../lib/day';
import { isDone, isPre } from '../lib/game';
import { isOnline, onNet } from '../lib/net';
import { more } from '../news/more';
import { onPicked, picksReady } from '../store/picks';
import { ask } from './asks';
import { league } from './league';
import { facePic, flagPic, leaguePic, teamPic } from './client';
import { readDisk, sweep, writeDisk } from './disk';
import { found } from './found';
import { ageOf, forget, peek, pull, savedAt, type Ask } from './store';
import type { Game } from './types';

/* Everything the screens will need is brought to the phone before it is asked for: answers first, then their pictures. */
const MIN = 60_000, HOUR = 60 * MIN;
type Job = { q: Ask<unknown>; /** Younger than this is good enough. */ age: number };
const job = <A,>(q: Ask<A>, age: number): Job => ({ q: q as Ask<unknown>, age });
const rest = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/* ---------- pictures ---------- */
const PICS = 'pics-2';
let had: Set<string> | null = null;
const waiting = new Set<string>();
/** Pictures the service does not have; not asked for again until the next start. */
const none = new Set<string>();
const short = (u: string) => u.replace(/^https:\/\/imagecache\.365scores\.com\/.*\/v5\//, '');
const got = () => { if (!had) { const k = readDisk<string[]>(PICS); had = new Set(k && Date.now() - k.at < 30 * 24 * HOUR ? k.data : []); } return had; };
function want(answer: unknown): void {
  const f = found(answer), seen = got();
  for (const u of [...[...f.teams].map(teamPic), ...[...f.leagues].map(([id, land]) => leaguePic(id, land)), ...[...f.faces].map(facePic), ...[...f.flags].map(flagPic), ...f.urls]) if (!seen.has(short(u)) && !none.has(u)) waiting.add(u);
}
const again = new Set<string>();
let drawing: Promise<void> | null = null;
/** Brings the waiting pictures to the phone, two at a time: the phone opens five calls to one address, and the pictures on the screen need the rest. What failed stays for the next round. */
function draw(go: () => boolean): Promise<void> {
  drawing ??= (async () => {
    const tried = new Set<string>(), seen = got();
    const next = () => { for (const u of waiting) if (!tried.has(u)) { tried.add(u); return u; } return undefined; };
    await Promise.all(Array.from({ length: 2 }, async () => {
      for (let u = next(); u && go(); u = next()) {
        const ok = await Promise.race([Image.prefetch(u, 'disk').catch(() => false), rest(15_000).then(() => false)]);
        if (ok) seen.add(short(u)); else if (isOnline() && again.has(u)) none.add(u); else { again.add(u); continue; }
        waiting.delete(u);
      }
    }));
    // The list only grows by addresses that are really here; old ones leave with the monthly fresh start.
    if (tried.size) writeDisk(PICS, [...seen]);
  })().finally(() => { drawing = null; });
  return drawing;
}

/* ---------- answers ---------- */
const walked = new Set<string>();
/** Runs the questions four at a time, in order, skipping what is already here. */
async function each(jobs: (Job | null)[], go: () => boolean): Promise<void> {
  const left = jobs.filter((j): j is Job => !!j);
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let j = left.shift(); j && go(); j = left.shift()) {
      const { q, age } = j, old = ageOf(q.key) >= age;
      if (!old && walked.has(q.key)) continue;
      const data = old ? await pull(q, true).catch(() => undefined) : peek(q.key);
      if (data !== undefined) { walked.add(q.key); want(data); }
      await rest(30); // the finger comes first
    }
  }));
}
/** A finished game does not change any more once it was read well after its end. */
const settled = (g: Game, key: string) => isDone(g) && savedAt(key) > Date.parse(g.startTime) + 5 * HOUR;
const gameJobs = (g: Game): Job[] => {
  const pre = isPre(g), of = <A,>(q: Ask<A>, age: number) => job(q, settled(g, q.key) ? Infinity : age), film = ask.film(g);
  return [of(ask.game(g.id), 5 * MIN), job(ask.h2h(g.id), 24 * HOUR), ...(pre ? [] : [of(ask.gameStats(g), 5 * MIN), ...(isDone(g) ? [job(film, peek(film.key) ? Infinity : 15 * MIN)] : [])]), ...(g.hasStandings ? [job(ask.standings(g.competitionId), 30 * MIN)] : []), ...(isDone(g) ? [job(ask.nextGames(g), 6 * HOUR)] : [])];
};
const teamJobs = (id: number): Job[] => [job(ask.team(id), 12 * HOUR), job(ask.results('competitors', id), 15 * MIN), job(ask.fixtures('competitors', id), 15 * MIN), job(ask.squad(id), 12 * HOUR), job(ask.teamStats(id), 6 * HOUR), job(ask.moves(id), 12 * HOUR)];
const tableOf = (team: number): Job[] => { const c = peek<{ mainCompetitionId?: number } | null>(ask.team(team).key)?.mainCompetitionId; return c ? [job(ask.standings(c), 30 * MIN)] : []; };
const leagueJobs = (id: number): Job[] => [job(league.info(id), 24 * HOUR), job(league.main(id), HOUR), job(league.week(id), 12 * HOUR), job(league.history(id), 7 * 24 * HOUR), job(ask.results('competitions', id), 15 * MIN), job(ask.fixtures('competitions', id), 15 * MIN), job(ask.standings(id), 30 * MIN), job(ask.leagueStats(id), 6 * HOUR)];

/* ---------- when ---------- */
const front = () => isOnline() && AppState.currentState === 'active';
let running: Promise<void> | null = null, another = false;

async function round(go: () => boolean): Promise<void> {
  const mine = await picksReady(), today = new Date(), day = (n: number) => addDays(today, n);
  const games = (n: number) => peek<{ games?: Game[] }>(ask.day(day(n)).key)?.games ?? [];
  const yes = isMine(mine), leagues = new Set(mine.leagues.map((l) => l.id)), close = (n: number) => games(n).filter((g) => yes(g) || leagues.has(g.competitionId));
  const step = async (jobs: (Job | null)[]) => { if (go()) { await each(jobs, go); void draw(go); } };
  // First what the opening screens show, then outwards from it.
  await step([job(ask.day(today), 2 * MIN), job(ask.news(), 10 * MIN)]);
  await step(close(0).flatMap(gameJobs));
  await step([-1, 1].map((n) => job(ask.day(day(n)), 30 * MIN)));
  await step([0, 1, -1].map((n) => { const q = ask.tv(day(n), games(n)); return q && job(q, HOUR); }));
  const teams = [...new Set([...mine.favs, ...mine.teams.map((t) => t.id)])];
  await step([...teams.flatMap(teamJobs), ...mine.players.map((p) => job(ask.player(p.id), 6 * HOUR))]);
  await step([...teams.flatMap(tableOf), ...mine.leagues.flatMap((l) => leagueJobs(l.id))]);
  await step([1, -1].flatMap((n) => close(n).flatMap(gameJobs)));
  const moves = more.moves(mine);
  await step([job(more.highlights(mine), 15 * MIN), moves && job(moves, HOUR)]);
  // The rest is one tap further away: only over Wi-Fi.
  if (!go()) return;
  if ((await Network.getNetworkStateAsync().catch(() => null))?.type !== Network.NetworkStateType.WIFI) return draw(go);
  await step([-2, 2, -3, 3].map((n) => job(ask.day(day(n)), 3 * HOUR)));
  await step(games(0).filter((g) => g.hasTVNetworks).flatMap(gameJobs));
  await step([...new Set(close(0).flatMap((g) => [g.homeCompetitor.id, g.awayCompetitor.id]))].filter((id) => !teams.includes(id)).flatMap(teamJobs));
  const squads = mine.favs.flatMap((id) => peek<{ squads?: { athletes?: { id: number }[] }[] }>(ask.squad(id).key)?.squads?.[0]?.athletes ?? []);
  await step(squads.map((a) => job(ask.player(a.id), 24 * HOUR)));
  await draw(go);
}
/** One round at a time. behind: the phone woke the app while it is closed. */
export function fill(behind = false): Promise<void> {
  if (Platform.OS === 'web') return Promise.resolve();
  if (running) { another = true; return running; }
  const end = Date.now() + 4 * MIN, go = behind ? () => isOnline() && Date.now() < end : front;
  running = round(go).catch(() => {}).finally(() => { running = null; if (another && front()) { another = false; void fill(); } });
  return running;
}
/** What is one tap away from an open page: its other tabs and the teams in it. */
const go = async (jobs: Job[]) => { if (Platform.OS === 'web') return; await each(jobs, front); await draw(front); };
export const near = {
  game: (g: Game) => go([...gameJobs(g), ...teamJobs(g.homeCompetitor.id), ...teamJobs(g.awayCompetitor.id)]),
  team: async (id: number) => { await go(teamJobs(id)); await go(tableOf(id)); },
  league: (id: number) => go(leagueJobs(id)),
};
/** Empties everything kept on the phone and starts loading again. */
export async function startOver(): Promise<boolean> {
  forget(); walked.clear(); waiting.clear(); none.clear(); again.clear(); had = new Set();
  const ok = sweep(0) && (await Promise.all([Image.clearMemoryCache(), Image.clearDiskCache()]).then((r) => r.every(Boolean), () => false));
  void fill();
  return ok;
}
export function startFill(): () => void {
  if (Platform.OS === 'web') return () => {};
  const soon = setTimeout(() => { sweep(30); void fill(); }, 300), every = setInterval(() => { if (front()) void fill(); }, 5 * MIN);
  const back = AppState.addEventListener('change', (s) => { if (s === 'active') void fill(); });
  const offs = [onNet(() => { if (front()) void fill(); }), onPicked(() => void fill())];
  return () => { clearTimeout(soon); clearInterval(every); back.remove(); offs.forEach((f) => f()); };
}
