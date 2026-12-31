// Run with Node 22.18+ and ffprobe. Only aggregate results leave memory.
import { spawnSync } from 'node:child_process';
import { setTimeout as wait } from 'node:timers/promises';
import { api } from '../app/src/api/client.ts';

import { scan } from '../app/src/streaming/schedules.ts';
import { publicPage } from '../app/src/streaming/publicPage.ts';
import { eventLinks, inlineMatchLinks, checkEvents } from '../app/src/streaming/events.ts';
import { livePlaylist } from '../app/src/streaming/hls.ts';
import { matchPlan } from '../app/src/playback/matchPlan.ts';

process.env.TZ = 'Asia/Jerusalem';
if (spawnSync('ffprobe',['-version']).status !== 0) throw Error('ffprobe is required');
const read = url => publicPage(url, fetch);
const now = new Date(), previous = new Date(now);
previous.setDate(now.getDate()-1);
const [schedules, today, yesterday] = await Promise.all([
  scan(page => read('https://' + (page === 'liveball.to' ? 'liveball.to/he/' : page))),
  api.day(now), api.day(previous),
]);
if (!today.games || !yesterday.games) throw Error('Scores unavailable');
const games = [...new Map([...yesterday.games,...today.games].map(g => [g.id,g])).values()]
  .filter(g => g.statusGroup === 3 && [1,2].includes(g.sportId));

async function segment(url) {
  const r = await fetch(url,{redirect:'error',credentials:'omit',signal:AbortSignal.timeout(9000)});
  if (!r.ok) throw Error('segment HTTP '+r.status);
  const chunks = [];
  let bytes = 0;
  for await (const data of r.body) {
    bytes += data.length;
    if (bytes > 8*1024*1024) throw Error('segment too large');
    chunks.push(data);
  }
  const probe = spawnSync('ffprobe',['-v','error','-protocol_whitelist','pipe','-f','mpegts','-count_frames','-show_entries','stream=codec_type,nb_read_frames','-of','json','pipe:0'],
    {input:Buffer.concat(chunks),timeout:8000});
  if (probe.status !== 0) throw Error('decode failed');
  const {streams} = JSON.parse(probe.stdout);
  return ['video','audio'].every(kind => streams.some(s => s.codec_type === kind && Number(s.nb_read_frames)>1));
}
async function probe(url) {
  try {
    const latest = async () => {
      const body = await read(url);
      if (!livePlaylist(body,url)) throw Error('invalid playlist');
      return body.trim().split(/\r?\n/).filter(l => l && !l.startsWith('#')).at(-1);
    };
    const first = await latest();
    const [a, second] = await Promise.all([segment(new URL(first,url)),wait(12500).then(latest)]);
    if (first.split('?')[0] === second.split('?')[0]) return 'unchanged';
    return a && await segment(new URL(second,url)) ? 'advancing-av' : 'missing-av';
  } catch (e) {
    if (e.name === 'TimeoutError' || e.name === 'AbortError') return 'timeout';
    if (/^(segment HTTP \d{3}|segment too large|decode failed|invalid playlist)$/.test(e.message)) return e.message;
    return 'probe-failed';
  }
}
const rows = [];
const queue = [...games];
async function worker() {
  while (queue.length) {
    const score = queue.shift();
    const detail = await api.game(score.id).catch(()=>null);
    if (!detail || detail.id !== score.id || detail.statusGroup !== 3 ||
        detail.homeCompetitor.id !== score.homeCompetitor.id || detail.awayCompetitor.id !== score.awayCompetitor.id) {
      rows.push({id:score.id,home:score.homeCompetitor.name,away:score.awayCompetitor.name,sport:score.sportId,
        reason:detail ? 'fixture-changed' : 'details-unavailable',sources:[]});
      continue;
    }
    const g = detail;
    const links = eventLinks(g,schedules);
    const checked = await checkEvents(g,schedules,read);
    const candidates = inlineMatchLinks(links,checked);
    const plan = matchPlan({kind:'game',id:String(g.id)},null,undefined,candidates);
    const sources = await Promise.all(plan.sources.map(async s => ({provider:s.provider,result:await probe(s.url)})));
    for (const match of links.filter(l=>l.hls && !candidates.some(c=>c.url===l.url))) {
      sources.push({provider:match.name,result:'manifest-unavailable'});
    }
    rows.push({id:g.id,home:g.homeCompetitor.name,away:g.awayCompetitor.name,sport:g.sportId,
      feeds:links.filter(l=>l.hls).length, eventPages:links.filter(l=>!l.hls).map(l=>({provider:l.name,selectedByCheck:checked.some(c=>c.url===l.url)})), sources});
  }
}
await Promise.all([worker(),worker(),worker()]);
const count = row => row.sources.filter(s=>s.result==='advancing-av').length;
const ok = rows.filter(r=>count(r)>0).length;
const backups = rows.filter(r=>count(r)>1).length;
console.log(JSON.stringify({at:now,finished:new Date(),live:games.length,advancingAV:ok,withBackup:backups,
  schedules:schedules.map(s=>({page:s.page,state:s.state,entries:s.entries.length})),games:rows.sort((a,b)=>a.id-b.id)},null,2));
if (!games.length || ok !== games.length) process.exitCode = 2;
