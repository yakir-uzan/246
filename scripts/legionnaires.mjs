// Builds app/src/data/legion.json: { "<club id>": [Israeli athlete ids] } for clubs outside Israel.
// Run: node scripts/legionnaires.mjs   (reads the public 365 endpoints, one request at a time)
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const W = 'https://webws.365scores.com/web', Q = 'appTypeId=5&langId=2&timezoneName=Asia/Jerusalem&userCountryId=6';
const IL = 6;
const get = async (u) => { for (let i = 0; i < 3; i++) { try { const r = await fetch(u, { headers: { 'user-agent': 'okhttp/4.12.0' }, signal: AbortSignal.timeout(20000) }); if (r.ok) { const t = await r.text(); return t ? JSON.parse(t) : {}; } } catch { /* next try */ } await new Promise((r) => setTimeout(r, 1500)); } return {}; };
const day = (o) => { const d = new Date(Date.now() + o * 864e5); return [d.getUTCDate(), d.getUTCMonth() + 1, d.getUTCFullYear()].map((v) => String(v).padStart(2, '0')).join('/'); };
const clubs = new Map();
for (let o = -12; o <= 4; o++) {
  const j = await get(`${W}/games/allscores/?${Q}&sports=1,2&startDate=${day(o)}&endDate=${day(o)}&showOdds=false`);
  for (const g of j.games ?? []) for (const c of [g.homeCompetitor, g.awayCompetitor]) if (c.type === 1 && c.countryId !== IL && c.hasSquad) clubs.set(c.id, c.name);
}
const ids = [...clubs.keys()], out = {}, names = [];
console.log('clubs', ids.length);
for (let i = 0; i < ids.length; i += 10) {
  const j = await get(`${W}/squads/?${Q}&competitors=${ids.slice(i, i + 10).join(',')}`);
  for (const s of j.squads ?? []) { const l = (s.athletes ?? []).filter((a) => a.nationalityId === IL && a.position?.id !== 0); if (l.length) { out[s.competitorId] = l.map((a) => a.id); names.push(`${clubs.get(s.competitorId)}: ${l.map((a) => a.name).join(', ')}`); } }
}
writeFileSync(fileURLToPath(new URL('../app/src/data/legion.json', import.meta.url)), JSON.stringify(out) + '\n');
console.log(Object.keys(out).length, 'clubs with Israelis\n' + names.join('\n'));
