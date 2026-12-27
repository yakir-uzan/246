import { test } from 'node:test';
import assert from 'node:assert/strict';
import { officialSource } from '../src/streaming/official.ts';

const australia = { id: 4773503, sportId: 1, competitionId: 151, statusGroup: 3, startTime: '2026-12-27T11:00:00+02:00' };
const indonesia = { id: 4808640, sportId: 1, competitionId: 5431, statusGroup: 3, startTime: '2026-12-27T10:30:00+02:00' };

test('A-League football live offers the official YouTube streams page without claiming an event link', () => {
  assert.equal(officialSource(australia)?.url, 'https://www.youtube.com/channel/UCzRogd_oK3bzKvAW-4aLuPQ/streams');
  assert.equal(officialSource({...australia, statusGroup:4}), undefined);
  assert.equal(officialSource({...australia, statusGroup:1}), undefined);
  assert.equal(officialSource({...australia, sportId:2}), undefined);
  assert.equal(officialSource({...australia, competitionId:999}), undefined);
});
test('only exact Indonesian fixture links to licensed broadcaster channel, future matches link to its schedule', () => {
  assert.equal(officialSource(indonesia)?.url, 'https://www.vidio.com/live/205');
  assert.equal(officialSource({...indonesia, id:4808641})?.url, 'https://www.vidio.com/schedule/sports/football/354473-liga-1');
  assert.equal(officialSource({...indonesia, startTime:'2027-01-01T10:30:00+02:00'})?.url, 'https://www.vidio.com/schedule/sports/football/354473-liga-1');
  assert.equal(officialSource({...indonesia, statusGroup:4}), undefined);
});

test('Belgian and Scottish viewing information is not a fabricated stream URL', () => {
  const belgium = {id:4740648,sportId:1,competitionId:98,statusGroup:3,startTime:'2026-12-27T14:30:00+02:00'};
  const scotland = {id:4741573,sportId:1,competitionId:61,statusGroup:3,startTime:'2026-12-27T14:00:00+02:00'};
  assert.equal(officialSource(belgium)?.name,'DAZN');
  assert.match(officialSource(belgium)?.note ?? '',/לא אומת/);
  assert.equal(officialSource(scotland)?.name,'Hibs TV');
  assert.equal(officialSource({...scotland,id:123}),undefined);
  assert.equal(officialSource({...scotland,statusGroup:4}),undefined);
});
