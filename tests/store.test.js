import test from 'node:test';
import assert from 'node:assert/strict';
import { clean, sample, blank } from '../js/store.js';
test('data from the first version is kept', () => {
  const old = { tasks: [{ text: 'Old task', date: '2026-12-01', done: true }], habits: [{ text: 'Read', days: ['2026-12-02', '2026-12-01'] }], goals: [{ text: 'CGPA', pct: 40 }], money: [{ text: 'Tea', amount: 20, date: '2026-12-01' }], journal: [{ text: 'Hello', date: '2026-12-01' }] };
  const d = clean(old, '2026-12-24');
  assert.deepEqual([d.tasks[0].text, d.tasks[0].done, d.tasks[0].date], ['Old task', true, null]);
  assert.deepEqual(d.habits[0].days, ['2026-12-01', '2026-12-02']);
  assert.equal(d.goals[0].pct, 40); assert.equal(d.money[0].amount, 20); assert.equal(d.journal[0].text, 'Hello');
});
test('broken backups never break the app', () => {
  for (const x of [null, 5, 'x', [], {}, { tasks: 'no', habits: [null, 1, { text: 3 }], money: [{ text: 'a', amount: 'NaN' }, { text: 'b', amount: -5 }], exams: [{ text: 'c', date: '2026-02-31' }], timer: { end: 'x' }, settings: { focus: 'abc', theme: 'pink' }, goals: [{ text: 'g', steps: 'no' }] }]) {
    const d = clean(x, '2026-12-24');
    assert.deepEqual(Object.keys(d), Object.keys(blank()));
    assert.equal(d.money.length + d.exams.length + d.tasks.length + d.habits.length, 0);
    assert.equal(d.settings.focus, 25);
  }
});
test('cleaning twice changes nothing', () => {
  const once = sample('2026-12-24');
  assert.deepEqual(clean(JSON.parse(JSON.stringify(once)), '2026-12-24'), once);
});
test('two items with one id get separate ids', () => {
  const d = clean({ v: 2, tasks: [{ id: 'a', text: '1' }, { id: 'a', text: '2' }] });
  assert.notEqual(d.tasks[0].id, d.tasks[1].id);
});
