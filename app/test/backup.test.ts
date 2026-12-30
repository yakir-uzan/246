import test from 'node:test';
import assert from 'node:assert/strict';
import { readBackup, side } from '../src/account/backup.ts';

const good = { teams: [{ id: 132, name: 'ברצלונה', sport: 1, color: '#282e60' }], favs: [132], leagues: [{ id: 42, name: 'ליגת העל', sport: 1 }], players: [{ id: 64366, name: 'דני אבדיה', sport: 2 }], games: [5], at: 9 };
test('a whole backup comes back as it was', () => assert.deepEqual(readBackup(JSON.stringify(good)), good));
test('the chosen recaps come back', () => { const recaps = { on: [132], off: [], leagues: { 42: 5 } }; assert.deepEqual(readBackup(JSON.stringify({ ...good, recaps })), { ...good, recaps }); });
test('broken or partial backups are refused', () => { for (const t of ['', 'null', '[]', '{}', '{"teams":[]}']) assert.equal(readBackup(t), null); });
test('bad rows, colours and ids are dropped', () => {
  const b = readBackup(JSON.stringify({ ...good, teams: [{ id: 'x', name: 'a', sport: 1 }, null, { id: 1, name: 'ב', sport: 1, color: 'url(x)' }], favs: [1, -2, 'z'], at: 'q' }));
  assert.deepEqual(b?.teams, [{ id: 1, name: 'ב', sport: 1 }]); assert.deepEqual(b?.favs, [1]); assert.equal(b?.at, 0);
});
test('the newer side wins, and an untouched phone takes the backup', () => {
  assert.equal(side(0, null), 'send'); assert.equal(side(0, 5), 'take'); assert.equal(side(7, 5), 'send'); assert.equal(side(5, 5), 'same');
});
test('the dragged order comes back, without anything that is not a name', () => {
  assert.deepEqual(readBackup(JSON.stringify({ ...good, order: { news: ['וואן', 5, 'ynet'], channels: ['s1', null, 'x'.repeat(99)] } }))?.order, { news: ['וואן', 'ynet'], channels: ['s1'] });
  for (const order of [null, 'x', 7, {}, []]) assert.equal(readBackup(JSON.stringify({ ...good, order }))?.order, undefined);
});
