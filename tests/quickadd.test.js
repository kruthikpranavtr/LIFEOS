import test from 'node:test';
import assert from 'node:assert/strict';
import { parse } from '../js/quickadd.js';
const now = new Date(2026, 11, 24, 10, 0); // Thursday 24 December 2026, 10 am
const T = '2026-12-24', M = '2026-12-25';
const task = [
  // typed line, text, date, time, repeat, priority
  ['Finish lab record', 'Finish lab record', null, null],
  ['naalaiku 5 maniku DBMS assignment', 'DBMS assignment', M, '17:00'],
  ['நாளைக்கு 5 மணிக்கு DBMS assignment', 'DBMS assignment', M, '17:00'],
  ['kaalaila 6 maniku cricket practice', 'cricket practice', M, '06:00'],
  ['raathiri 9 maniku amma ku call', 'amma ku call', T, '21:00'],
  ['call mom tonight at 8', 'call mom', T, '20:00'],
  ['meeting at 5', 'meeting', T, '17:00'],
  ['meeting 5:30 pm tomorrow', 'meeting', M, '17:30'],
  ['meeting 17:30', 'meeting', T, '17:30'],
  ['wake up 6 am', 'wake up', M, '06:00'],
  ['submit report on friday', 'submit report', M, null],
  ['viva next thursday', 'viva', '2026-12-31', null],
  ['velli record submit', 'record submit', M, null],
  ['புதன் viva', 'viva', '2026-12-30', null],
  ['exam 5 jan', 'exam', '2027-01-05', null],
  ['exam Jan 5 at 10', 'exam', '2027-01-05', '10:00'],
  ['fees 31/12', 'fees', '2026-12-31', null],
  ['trip 02-01-2027', 'trip', '2027-01-02', null],
  ['revise in 3 days', 'revise', '2026-12-27', null],
  ['every monday 9 am standup', 'standup', '2026-12-28', '09:00', 'weekly'],
  ['every thursday library', 'library', T, null, 'weekly'],
  ['dhinamum 7 maniku padikanum', 'padikanum', M, '07:00', 'daily'],
  ['pay hostel fees monthly', 'pay hostel fees', T, null, 'monthly'],
  ['record submit !!', 'record submit', null, null, null, 2],
  ['mukkiyam lab exam naalaiku', 'lab exam', M, null, null, 2],
  ['remind me to buy pens tomorrow', 'buy pens', M, null],
  ['pay 500 rs exam fees tomorrow', 'pay 500 rs exam fees', M, null],
  // words that only look like dates, times or money
  ['evening walk', 'evening walk', null, null],
  ['score 80% in unit test', 'score 80% in unit test', null, null],
  ['read chapter 5', 'read chapter 5', null, null],
  ['learn Python 3.12', 'learn Python 3.12', null, null],
  ['solve 10 leetcode problems', 'solve 10 leetcode problems', null, null],
  ['study decision trees', 'study decision trees', null, null],
  ['march past practice', 'march past practice', null, null],
  ['exam 45/13', 'exam 45/13', null, null],
  ['tomorrow', 'tomorrow', M, null]
];
for (const [line, text, date, time, repeat = null, priority = 0] of task) test(line, () => {
  const r = parse(line, now);
  assert.deepEqual({ type: r.type, text: r.text, date: r.date, time: r.time, repeat: r.repeat, priority: r.priority }, { type: 'task', text, date, time, repeat, priority });
});
const cash = [
  ['tea 20 rs', 'tea', 20, 'Food', false], ['₹250 petrol', 'petrol', 250, 'Travel', false], ['spent 1,200 on books', 'books', 1200, 'Study', false],
  ['lunch 80 ரூபாய்', 'lunch', 80, 'Food', false], ['got 5000 rs pocket money', 'pocket money', 5000, 'Other', true], ['xerox rs. 35.50', 'xerox', 35.5, 'Study', false],
  ['selavu 40 bus', 'bus', 40, 'Travel', false], ['Rs 99', 'Expense', 99, 'Other', false]
];
for (const [line, text, amount, cat, income] of cash) test(line, () => {
  const r = parse(line, now);
  assert.deepEqual([r.type, r.text, r.amount, r.cat, r.income, r.date], ['money', text, amount, cat, income, T]);
});
test('yesterday’s spending is dated yesterday', () => assert.equal(parse('nethu biryani 180 rs', now).date, '2026-12-23'));
test('habit, note and goal prefixes', () => {
  assert.deepEqual(['habit: drink water', 'note: good day', 'Goal: 8.5 CGPA'].map(s => { const r = parse(s, now); return [r.type, r.text]; }), [['habit', 'drink water'], ['journal', 'good day'], ['goal', '8.5 CGPA']]);
});
