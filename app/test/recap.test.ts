import test from 'node:test';
import assert from 'node:assert/strict';
import { findRecap, fits, isBest, oneList, sport1List, sport5List, type Clip, type Played } from '../src/video/recap.ts';

const start = Date.parse('2026-12-26T17:30:00+02:00'), H = 36e5;
const game = (home: string, x: number, away: string, y: number, o: Partial<Played> = {}, sh?: string, sa?: string): Played => ({ home: { name: home, short: sh, score: x }, away: { name: away, short: sa, score: y }, start, basket: false, ...o });
const clip = (title: string, o: Partial<Clip> = {}): Clip => ({ site: 'ספורט 5', title, page: 'https://vod.sport5.co.il/?x', at: start + 3 * H, ...o });
const cup = game('מכבי חיפה', 2, 'הפועל רעננה', 0);

test('names and score, in either order', () => { assert.ok(fits(clip('תקציר: מכבי חיפה – הפועל רעננה 0:2'), cup)); assert.ok(fits(clip('תקציר: הפועל רעננה - מכבי חיפה 0:2'), cup)); });
test('a town alone is enough beside the score', () => assert.ok(fits(clip('נמנעה מהפתעה: 0:2 למכבי חיפה על רעננה בדרך לשמינית הגמר'), cup)));
test('a different score is refused', () => assert.ok(!fits(clip('תקציר: מכבי חיפה - הפועל רעננה 1:4'), cup)));
test('the other club of the same town is refused', () => assert.ok(!fits(clip('תקציר: הפועל חיפה - הפועל רעננה 0:2'), cup)));
test('youth and women are refused', () => { assert.ok(!fits(clip('מכבי חיפה גברה 0:2 על הפועל רעננה בנוער'), cup)); assert.ok(!fits(clip('מכבי חיפה גברה 0:2 על הפועל רעננה, נשים'), cup)); });
test('another date is refused', () => assert.ok(!fits(clip('תקציר: מכבי חיפה - הפועל רעננה 0:2', { at: start - 90 * 24 * H }), cup)));
test('another sport is refused', () => assert.ok(!fits(clip('תקציר: מכבי חיפה - הפועל רעננה 0:2', { basket: true }), cup)));
test('short forms, prefixes and spellings', () => {
  assert.ok(fits(clip("בתוספת הזמן: סכנין הדיחה את הפועל ב''ש מהגביע"), game('בני סכנין', 2, 'הפועל באר שבע', 1)));
  assert.ok(fits(clip('תקציר: האל – ליברפול 1:1'), game('האל סיטי', 1, 'ליברפול', 1)));
  assert.ok(fits(clip('תקציר: קריסטל פלאס – מנשנגלדבך 1:2'), game('קריסטל פאלאס', 1, 'מנשנגלדבאך', 2)));
  assert.ok(fits(clip('צלחו את המשימה: 1:3 למכבי פ"ת על כפר קאסם'), game('מ.ס כפר קאסם סוהיב', 1, 'מכבי פתח תקוה', 3)));
});
test('NBA by town or by nickname', () => {
  assert.ok(fits(clip('לברון מול ברוני: ניצחון ענק ללייקרס על פילדלפיה'), game("לוס אנג'לס לייקרס", 104, 'פילדלפיה 76', 126, { basket: true }, 'לייקרס', 'סיקסרס')));
  assert.ok(!fits(clip('לא היום שלו: רק 9 נק\' לדני בהפסד לוושינגטון'), game('וושינגטון וויזארדס', 123, 'פורטלנד טרייל בלייזרס', 113, { basket: true }, 'וויזארדס', 'בלייזרס')));
});
test('addresses outside the sites are dropped', () => {
  assert.equal(sport1List(JSON.stringify([{ id: 1, title: 'x', url: 'https://evil.example/' }])).length, 0);
  assert.equal(oneList(JSON.stringify({ Data: { Videos: { Items: [{ Title: { Main: 'x' }, Date: '2026-12-26T10:00:00', URL: { Mobile: 'https://evil.example/' } }] } } })).length, 0);
  const c = sport5List('{"Category":{"Category":{"Items":{"Item":{"title":"x","url":"https://vod.sport5.co.il/?Vi=1","stream_url_bak":"https://evil.example/p","video_date":"26.12.26 - 23:13"}}}}}');
  assert.equal(c.length, 1); assert.equal(c[0]?.player, undefined);
});
test('the site with the best picture comes first, but not with a clip of a single goal', async () => {
  const one = (Length: string) => JSON.stringify({ Data: { Videos: { Items: [{ Title: { Main: 'תקציר: מכבי חיפה - הפועל רעננה 0:2' }, Length, Date: '2026-12-26T21:00:00', URL: { Mobile: 'https://www.one.co.il/VOD/Play/1/' } }] } } });
  const five = '{"Category":{"Category":{"Items":{"Item":{"title":"תקציר: מכבי חיפה - הפועל רעננה 0:2","url":"https://vod.sport5.co.il/?Vi=1","video_date":"26.12.26 - 23:13"}}}}}';
  const from = (l: string) => findRecap(cup, async (u) => { if (u.includes('one.co.il')) return one(l); if (u.includes('sport5')) return five; throw new Error('down'); });
  const long = await from('00:02:39'), short = await from('00:00:52');
  assert.equal(long?.site, 'ONE'); assert.equal(long.secs, 159); assert.ok(isBest(long));
  assert.equal(short?.site, 'ספורט 5'); assert.ok(!isBest(short));
});
test('one site down does not hide the others; all down is an error', async () => {
  const one = JSON.stringify({ Data: { Videos: { Items: [{ Title: { Main: 'תקציר: מכבי חיפה - הפועל רעננה 0:2' }, Date: '2026-12-26T21:00:00', URL: { Mobile: 'https://www.one.co.il/VOD/Play/1/' } }] } } });
  assert.equal((await findRecap(cup, async (u) => { if (u.includes('one.co.il')) return one; throw new Error('down'); }))?.site, 'ONE');
  await assert.rejects(findRecap(cup, async () => { throw new Error('down'); }));
});
