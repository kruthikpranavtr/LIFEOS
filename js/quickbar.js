import { S, change, id } from './store.js';
import { h, icon } from './ui.js';
import { parse } from './quickadd.js';
import { showDay, showTime, rupees, day, REPEATS } from './core.js';
import { editMoney } from './pages.js';

const TYPES = { task: 'Task', money: 'Expense', habit: 'Habit', journal: 'Note', goal: 'Goal' };
let typed = '', picked = null;

function understand() {
  const r = parse(typed);
  if (!picked || picked === r.type) return r;
  // The person chose another kind, so keep the words as they typed them.
  const whole = typed.trim().replace(/^(habit|note|journal|goal)\s*:\s*/i, ''), n = whole.match(/\d+(?:\.\d{1,2})?/);
  if (picked === 'money') return { type: 'money', text: whole.replace(n?.[0] || '', '').replace(/\s+/g, ' ').trim() || 'Expense', amount: n ? Number(n[0]) : 0, cat: 'Other', income: false, date: day() };
  if (picked === 'task') return { type: 'task', text: whole, date: null, time: null, priority: 0, repeat: null };
  return { type: picked, text: whole, date: day() };
}
function describe(r) {
  const now = day();
  if (r.type === 'money') return [r.income ? 'Received' : 'Spent', r.amount ? rupees(r.amount) : 'amount missing', r.text, r.income ? null : r.cat, showDay(r.date, now)];
  if (r.type === 'task') return [r.text, r.date ? showDay(r.date, now) : 'no date', r.time && showTime(r.time), r.repeat && REPEATS[r.repeat].toLowerCase(), r.priority && (r.priority === 2 ? 'urgent' : 'important')];
  return [r.text, r.type === 'habit' ? 'every day' : r.type === 'journal' ? 'today' : null];
}
function save(r) {
  if (!r.text) return false;
  if (r.type === 'money' && !(r.amount > 0)) { editMoney(null, { text: r.text }); return true; }
  change(d => {
    if (r.type === 'task') d.tasks.push({ id: id(), text: r.text, date: r.date, time: r.time, priority: r.priority, repeat: r.repeat, subject: null, done: false });
    else if (r.type === 'money') d.money.push({ id: id(), text: r.text, amount: r.amount, cat: r.cat, income: r.income, date: r.date });
    else if (r.type === 'habit') d.habits.push({ id: id(), text: r.text, days: [], on: [], created: day() });
    else if (r.type === 'journal') d.journal.push({ id: id(), text: r.text, date: day(), mood: 0 });
    else d.goals.push({ id: id(), text: r.text, by: null, pct: 0, steps: [] });
  }, `${TYPES[r.type]} added`);
  return true;
}
export function quickBar(after, example = 'naalaiku 5 maniku DBMS assignment') {
  const says = h('div', { class: 'says' });
  const show = () => {
    if (!typed.trim()) { says.replaceChildren(); return; }
    const r = understand();
    says.replaceChildren(h('p', { 'aria-live': 'polite' }, describe(r).filter(Boolean).join(', ')),
      h('div', { class: 'picks' }, Object.entries(TYPES).map(([k, name]) => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(k === r.type), onclick: () => { picked = k; show(); } }, name))));
  };
  const input = h('input', { 'data-k': 'quick', 'aria-label': 'Add anything', placeholder: example, autocomplete: 'off', enterkeyhint: 'done', maxlength: 300, value: typed, oninput: e => { typed = e.target.value; if (!typed.trim()) picked = null; show(); } });
  show();
  return h('form', { class: 'quick', onsubmit: e => { e.preventDefault(); if (!typed.trim()) { input.focus(); return; } const r = understand(), was = [typed, picked]; typed = ''; picked = null; if (!save(r)) [typed, picked] = was; else after?.(); } },
    h('div', { class: 'quick-line' }, input, h('button', { class: 'main', 'aria-label': 'Add' }, icon('plus'), h('span', {}, 'Add'))), says);
}
export const hasDraft = () => S && typed.trim() !== '';
