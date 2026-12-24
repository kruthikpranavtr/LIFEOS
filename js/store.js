// Everything the app remembers. It lives in this browser only; a backup file moves it to another device.
import { isDay, isTime, CATEGORIES, REPEATS, addDays, day } from './core.js';
const KEY = 'lifeos-v2', OLD = 'lifeos-v1';
export const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const blank = () => ({
  v: 2, sample: false,
  settings: { name: '', theme: 'system', budget: 0, focus: 25, rest: 5 },
  tasks: [], habits: [], subjects: [], exams: [], sessions: [], goals: [], money: [], journal: [], timer: null
});

// Any file or older version is rebuilt field by field, so a damaged backup cannot break the app.
export function clean(raw, today = day()) {
  const d = blank();
  if (!raw || typeof raw !== 'object') return d;
  const str = (x, max = 500) => typeof x === 'string' ? x.slice(0, max) : '';
  const num = (x, lo, hi, or) => Number.isFinite(Number(x)) && x !== null && x !== '' ? Math.min(hi, Math.max(lo, Number(x))) : or;
  const when = (x, or = null) => isDay(x) ? x : or;
  const seen = new Set();
  const key = x => { let k = typeof x === 'string' && /^[\w-]{1,40}$/.test(x) ? x : id(); if (seen.has(k)) k = id(); seen.add(k); return k; };
  const list = (k, f) => (Array.isArray(raw[k]) ? raw[k] : []).filter(x => x && typeof x === 'object').map(f).filter(Boolean);
  const named = (x, extra) => str(x.text).trim() ? { id: key(x.id), text: str(x.text).trim(), ...extra } : null;

  const s = raw.settings || {};
  d.sample = raw.sample === true;
  d.settings = {
    name: str(s.name, 40), theme: ['light', 'dark'].includes(s.theme) ? s.theme : 'system',
    budget: num(s.budget, 0, 1e8, 0), focus: Math.round(num(s.focus, 1, 180, 25)), rest: Math.round(num(s.rest, 1, 60, 5))
  };
  d.subjects = list('subjects', x => {
    const total = Math.round(num(x.total, 0, 9999, 0));
    return named(x, { total, attended: Math.min(total, Math.round(num(x.attended, 0, 9999, 0))), target: Math.round(num(x.target, 1, 100, 75)) });
  });
  const subject = x => d.subjects.some(q => q.id === x) ? x : null;
  // In version 1 a task's date was the day it was written, not a due date.
  const first = raw.v !== 2;
  d.tasks = list('tasks', x => {
    const date = first ? null : when(x.date);
    return named(x, {
      date, time: date && isTime(x.time) ? x.time : null, priority: [1, 2].includes(x.priority) ? x.priority : 0,
      repeat: date && Object.hasOwn(REPEATS, x.repeat ?? '') ? x.repeat : null, subject: subject(x.subject), done: x.done === true,
      ...(x.done === true ? { doneOn: when(x.doneOn, when(x.date, today)) } : {}), ...(typeof x.from === 'string' ? { from: x.from } : {}), ...(isDay(x.anchor) ? { anchor: x.anchor } : {})
    });
  });
  d.habits = list('habits', x => {
    const days = [...new Set((Array.isArray(x.days) ? x.days : []).filter(isDay))].sort();
    const on = (Array.isArray(x.on) ? x.on : []).filter(n => Number.isInteger(n) && n >= 0 && n < 7);
    return named(x, { days, on: on.length === 7 ? [] : on, created: when(x.created, when(x.date, days[0] || today)) });
  });
  d.exams = list('exams', x => isDay(x.date) ? named(x, { date: x.date, time: isTime(x.time) ? x.time : null, subject: subject(x.subject) }) : null);
  d.sessions = list('sessions', x => isDay(x.date) && num(x.min, 1, 600, 0) ? { id: key(x.id), date: x.date, min: Math.round(num(x.min, 1, 600, 1)), subject: subject(x.subject) } : null);
  d.goals = list('goals', x => named(x, {
    by: when(x.by), pct: Math.round(num(x.pct, 0, 100, 0)),
    steps: (Array.isArray(x.steps) ? x.steps : []).filter(q => q && str(q.text).trim()).map(q => ({ id: key(q.id), text: str(q.text).trim(), done: q.done === true }))
  }));
  d.money = list('money', x => num(x.amount, 0, 1e9, 0) > 0 ? named(x, {
    amount: Math.round(num(x.amount, 0, 1e9, 0) * 100) / 100, date: when(x.date, today), income: x.income === true, cat: CATEGORIES.includes(x.cat) ? x.cat : 'Other'
  }) : null);
  d.journal = list('journal', x => named({ ...x, text: x.text }, { text: str(x.text, 20000).trim(), date: when(x.date, today), mood: [1, 2, 3, 4, 5].includes(x.mood) ? x.mood : 0 }));
  const t = raw.timer;
  if (t && num(t.end, 1, 1e15, 0) && num(t.min, 1, 180, 0)) d.timer = { end: Number(t.end), min: Number(t.min), rest: t.rest === true, subject: subject(t.subject), left: Number.isFinite(t.left) && t.left !== null ? t.left : null };
  return d;
}

export const S = { data: blank(), problem: '', undo: null };
let paint = () => {};
export const onChange = f => { paint = f; };

function read() {
  try {
    const now = localStorage.getItem(KEY);
    if (now) return clean(JSON.parse(now));
    const old = localStorage.getItem(OLD);
    return old ? clean(JSON.parse(old)) : blank();
  } catch (e) { S.problem = 'LifeOS could not read your saved data in this browser. If you have a backup file, bring it back in Settings.'; return blank(); }
}
export function load() { S.data = read(); }
function write() {
  try { localStorage.setItem(KEY, JSON.stringify(S.data)); S.problem = ''; }
  catch (e) { S.problem = 'This browser is not saving. Your changes will be lost when you close the page, so save a backup in Settings.'; }
}
export function change(edit, undoText) {
  const before = undoText ? JSON.stringify(S.data) : null;
  edit(S.data);
  write();
  if (before) S.undo = { text: undoText, before, at: Date.now() };
  else S.undo = null; // an older copy would also undo what was just done
  paint();
}
export function undo() { if (!S.undo) return; S.data = clean(JSON.parse(S.undo.before)); S.undo = null; write(); paint(); }
export function replace(next) { change(d => { for (const k in d) delete d[k]; Object.assign(d, next); }, 'Data replaced'); }
if (typeof window !== 'undefined') window.addEventListener('storage', e => { if (e.key === KEY || e.key === null) { S.data = read(); S.undo = null; paint(); } });

export function sample(today = day()) {
  const at = n => addDays(today, n), run = (n, skip = []) => Array.from({ length: n }, (_, i) => i).filter(i => !skip.includes(i)).map(i => at(-i));
  return clean({
    v: 2, sample: true, settings: { ...blank().settings, budget: 3000 },
    subjects: [{ id: 's1', text: 'Database Systems', attended: 34, total: 42 }, { id: 's2', text: 'Machine Learning', attended: 27, total: 40 }, { id: 's3', text: 'Discrete Maths', attended: 38, total: 41 }],
    tasks: [
      { text: 'Finish the DBMS assignment', date: today, time: '17:00', priority: 2, subject: 's1' }, { text: 'Cricket practice', date: today, time: '06:30', repeat: 'daily' },
      { text: 'Return the library book', date: at(-1) }, { text: 'Submit the ML lab record', date: at(2), priority: 1, subject: 's2' }, { text: 'Practise SQL joins', date: at(4), subject: 's1' },
      { text: 'Learn how RAG works' }, { text: 'Pay the exam fee', date: at(-2), done: true, doneOn: at(-1) }, { text: 'Clean the desk', done: true, doneOn: today }],
    habits: [{ text: 'Read 20 pages', days: run(40, [6, 7, 15, 22, 30]), created: at(-60) }, { text: 'Solve one coding problem', days: run(24, [0, 9]), created: at(-30) }, { text: 'Gym', days: run(50).filter(s => [1, 3, 5].includes(new Date(s + 'T12:00').getDay())), on: [1, 3, 5], created: at(-60) }],
    exams: [{ text: 'DBMS internal', date: at(9), time: '10:00', subject: 's1' }, { text: 'Maths model exam', date: at(17), subject: 's3' }],
    sessions: [[0, 25], [1, 50], [1, 25], [2, 75], [4, 25], [5, 50], [6, 25], [8, 50]].map(([n, min], i) => ({ date: at(-n), min, subject: ['s1', 's2', 's3'][i % 3] })),
    goals: [{ text: 'Publish my portfolio', by: at(30), steps: [{ text: 'Write the project notes', done: true }, { text: 'Take the screenshots', done: true }, { text: 'Fix the phone layout' }, { text: 'Buy a domain' }] }, { text: 'Reach 8.5 CGPA', by: at(150), pct: 40 }],
    money: [['Pocket money', 4000, 'Other', 6, 1], ['Bus pass', 450, 'Travel', 5], ['Lunch', 80, 'Food', 0], ['Tea', 15, 'Food', 0], ['Xerox', 60, 'Study', 1], ['Biryani', 180, 'Food', 2], ['Recharge', 299, 'Phone', 4], ['Movie', 150, 'Fun', 3], ['Notebook', 90, 'Study', 7]].map(([text, amount, cat, n, income]) => ({ text, amount, cat, date: at(-n), income: !!income })),
    journal: [{ text: 'Understood normalisation properly today. Third normal form finally makes sense.', date: at(-1), mood: 4 }, { text: 'Long day at college, but the practice match was good.', date: at(-3), mood: 3 }]
  }, today);
}
