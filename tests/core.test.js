import test from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../js/core.js';

test('days, weeks and names', () => {
  assert.equal(c.addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(c.addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(c.diffDays('2026-12-24', '2027-01-03'), 10);
  assert.equal(c.weekStart('2026-12-27'), '2026-12-21'); // Sunday belongs to the week that began on Monday
  assert.equal(c.weekStart('2026-12-21'), '2026-12-21');
  assert.equal(c.showDay('2026-12-25', '2026-12-24'), 'Tomorrow');
  assert.equal(c.showDay('2027-01-05', '2026-12-24'), '5 Jan 2027');
  assert.equal(c.showTime('00:05'), '12:05 am');
  assert.equal(c.showTime('12:00'), '12 pm');
  assert.equal(c.isDay('2026-02-30'), false);
});
test('repeating tasks move past today and never pile up', () => {
  assert.equal(c.nextRepeat('2026-12-20', 'daily', '2026-12-24'), '2026-12-25');
  assert.equal(c.nextRepeat('2026-12-25', 'weekdays', '2026-12-25'), '2026-12-28');
  assert.equal(c.nextRepeat('2026-12-07', 'weekly', '2026-12-24'), '2026-12-28');
  assert.equal(c.nextRepeat('2027-01-31', 'monthly', '2027-01-31'), '2027-02-28');
  assert.equal(c.nextRepeat('2027-01-31', 'monthly', '2027-02-28'), '2027-03-31');
});
test('finishing and reopening a repeating task gives back the same list', () => {
  const data = { tasks: [{ id: 'a', text: 'Water plants', date: '2026-12-24', time: null, repeat: 'daily', done: false }] };
  c.finishTask(data, 'a', '2026-12-24', 'b');
  assert.equal(data.tasks.length, 2);
  assert.equal(data.tasks[0].date, '2026-12-25');
  assert.equal(data.tasks[1].done, true);
  c.reopenTask(data, 'b');
  assert.deepEqual(data.tasks.map(t => [t.id, t.date, t.done]), [['a', '2026-12-24', false]]);
});
test('a monthly task on the 31st returns to the 31st', () => {
  const data = { tasks: [{ id: 'a', text: 'Rent', date: '2027-01-31', repeat: 'monthly', done: false }] };
  c.finishTask(data, 'a', '2027-01-31', 'b');
  assert.equal(data.tasks[0].date, '2027-02-28');
  c.finishTask(data, 'a', '2027-02-28', 'd');
  assert.equal(data.tasks[0].date, '2027-03-31');
});
test('streaks keep going until a planned day is missed', () => {
  const h = { days: ['2026-12-21', '2026-12-22', '2026-12-23'] };
  assert.equal(c.streak(h, '2026-12-24'), 3);
  assert.equal(c.streak(h, '2026-12-25'), 0);
  // only Monday, Wednesday, Friday
  const gym = { on: [1, 3, 5], days: ['2026-12-18', '2026-12-21', '2026-12-23'] };
  assert.equal(c.streak(gym, '2026-12-24'), 3);
  assert.equal(c.bestStreak({ days: ['2026-12-01', '2026-12-02', '2026-12-05'] }), 2);
  assert.equal(c.streak({ days: [] }, '2026-12-24'), 0);
});
test('attendance: every answer is checked against the rule itself', () => {
  for (let total = 1; total <= 60; total++) for (let attended = 0; attended <= total; attended++) for (const target of [65, 75, 80, 90]) {
    const ok = (a, t) => 100 * a >= target * t;
    const r = c.attendance({ attended, total, target });
    if (ok(attended, total)) {
      assert.equal(r.mustAttend, 0);
      assert.ok(ok(attended, total + r.canMiss) && !ok(attended, total + r.canMiss + 1), `${attended}/${total} ${target}`);
    } else {
      assert.equal(r.canMiss, 0);
      assert.ok(ok(attended + r.mustAttend, total + r.mustAttend) && !ok(attended + r.mustAttend - 1, total + r.mustAttend - 1), `${attended}/${total} ${target}`);
    }
  }
});
test('money by month and what is left per day', () => {
  const money = [{ date: '2026-12-01', amount: 0.1, cat: 'Food' }, { date: '2026-12-02', amount: 0.2, cat: 'Food' }, { date: '2026-12-03', amount: 500, income: true, cat: 'Other' }, { date: '2026-11-30', amount: 9, cat: 'Fun' }];
  const m = c.monthMoney(money, '2026-12');
  assert.equal(m.spent, 0.3); assert.equal(m.income, 500);
  assert.deepEqual(m.byCategory, [{ name: 'Food', amount: 0.3 }]);
  assert.deepEqual(c.perDayLeft(1000, 200, '2026-12-24'), { left: 800, days: 8, perDay: 100 });
  assert.equal(c.perDayLeft(100, 200, '2026-12-24').perDay, 0);
  assert.equal(c.shiftMonth('2027-01', -1), '2026-12');
  assert.equal(c.rupees(123456.5), '₹1,23,456.5');
});
test('weekly review', () => {
  const data = {
    tasks: [{ done: true, doneOn: '2026-12-22' }, { done: true, doneOn: '2026-12-15' }, { done: false }],
    habits: [{ days: ['2026-12-21', '2026-12-22'], created: '2026-12-01' }],
    sessions: [{ date: '2026-12-21', min: 25 }, { date: '2026-12-23', min: 50 }],
    money: [{ date: '2026-12-22', amount: 40 }, { date: '2026-12-22', amount: 900, income: true }],
    journal: [{ date: '2026-12-21', mood: 4 }, { date: '2026-12-22', mood: 3 }]
  };
  const r = c.review(data, '2026-12-21', '2026-12-24');
  assert.deepEqual([r.done, r.focus, r.spent, r.habits, r.mood], [1, 75, 40, 67, 3.5]);
});
test('calendar file', () => {
  const f = c.calendarFile([{ id: 'x', text: 'DBMS, unit 1; நாளை நாளை நாளை நாளை நாளை நாளை நாளை', date: '2026-12-25', time: '17:30', repeat: 'weekly' }], new Date(0));
  assert.match(f, /DTSTART:20261225T173000\r\n/);
  assert.match(f, /RRULE:FREQ=WEEKLY\r\n/);
  assert.match(f, /SUMMARY:DBMS\\, unit 1\\;/);
  for (const line of f.split('\r\n')) assert.ok(new TextEncoder().encode(line).length <= 75);
});
