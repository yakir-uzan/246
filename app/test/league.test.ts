import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leaders, record, teamsOf, winners } from '../src/lib/league.ts';
import type { HistoryAnswer, Standing } from '../src/api/types.ts';

const past: HistoryAnswer = { competitors: [{ id: 1, name: 'א' }, { id: 2, name: 'ב' }], table: { columns: [{ num: 4, name: "נק'" }], rows: [{ entityId: 1, title: '2025/2026', values: [{ columnNum: 4, value: '85' }] }, { entityId: 2, title: '2024/2025', secondaryTitle: 'א 1-0' }, { entityId: 9, title: '2023/2024' }, { entityId: 2, title: '2022/2023' }] } };
const table = (rows: object[]) => ({ competitionId: 1, rows }) as unknown as Standing;
test('winners carry their note, and a winner without a name is left out', () => assert.deepEqual(winners(past).map((w) => [w.season, w.id, w.note]), [['2025/2026', 1, "85 נק'"], ['2024/2025', 2, 'א 1-0'], ['2022/2023', 2, undefined]]));
test('the record belongs to all who share it, and one title each is no record', () => {
  const l = winners(past);
  assert.deepEqual([record(l)?.n, record(l)?.who.map((w) => w.id)], [2, [2]]);
  assert.equal(record([...l, { season: '', id: 1, name: 'א' }])?.who.length, 2);
  assert.equal(record(l.slice(0, 2)), null); assert.equal(record([]), null);
});
test('the head of one table goes by place; of conferences by wins, numbered again; of separate groups there is none', () => {
  assert.deepEqual(leaders(table([{ position: 2 }, { position: 1 }]), 1).map((r) => r.position), [1]);
  assert.deepEqual(leaders(table([{ position: 1, groupNum: 1, pct: '.500', gamesWon: 5, gamesLost: 5, gamesBehind: '-' }, { position: 1, groupNum: 2, pct: '.700', gamesWon: 7, gamesLost: 3, gamesBehind: '-' }])).map((r) => [r.position, r.pct, r.gamesBehind]), [[1, '.700', '-'], [2, '.500', '2']]);
  assert.deepEqual(leaders(table([{ position: 1, groupNum: 1, pct: '1.000' }, { position: 1, groupNum: 2, pct: '.900' }])), []); assert.deepEqual(leaders(undefined), []);
});
test('a team in two stages is listed once, by name', () => { const a = { competitor: { id: 1, name: 'ב' } }, b = { competitor: { id: 2, name: 'א' } }; assert.deepEqual(teamsOf([table([a, b]), table([a])]).map((c) => c.id), [2, 1]); });
