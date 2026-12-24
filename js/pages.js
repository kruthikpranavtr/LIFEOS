import * as c from './core.js';
import { S, change, id, sample, clean, blank, replace } from './store.js';
import { h, icon, iconButton, empty, section, ask, download } from './ui.js';
import { quickBar } from './quickbar.js';
import { timerCard } from './timer.js';

const today = () => c.day();
const subjectName = x => S.data.subjects.find(s => s.id === x)?.text;
const subjectField = value => S.data.subjects.length ? { name: 'subject', label: 'Subject', type: 'select', value: value || '', options: { '': 'None', ...Object.fromEntries(S.data.subjects.map(s => [s.id, s.text])) } } : null;
const bar = (pct, label) => h('div', { class: 'bar', role: 'img', 'aria-label': label }, h('i', { style: { width: Math.min(100, Math.max(0, pct)) + '%' }, class: pct > 100 ? 'over' : null }));
const toCalendar = (items, name) => download(name, c.calendarFile(items), 'text/calendar');
const remove = (list, x, what) => change(d => { d[list] = d[list].filter(q => q.id !== x.id); }, `${what} deleted`);
const update = (list, x, v) => change(d => Object.assign(d[list].find(q => q.id === x.id), v));

// ---- tasks
export function editTask(t) {
  const x = t || {};
  ask(t ? 'Edit task' : 'New task', [
    { name: 'text', label: 'Task', value: x.text, required: true },
    { name: 'date', label: 'Date', type: 'date', value: x.date }, { name: 'time', label: 'Time', type: 'time', value: x.time },
    { name: 'repeat', label: 'Repeat', type: 'select', value: x.repeat || '', options: { '': 'Does not repeat', ...c.REPEATS } },
    { name: 'priority', label: 'Importance', type: 'select', value: String(x.priority || 0), options: { 0: 'Normal', 1: 'Important', 2: 'Urgent' } }, subjectField(x.subject)
  ], v => {
    if (v.date && !c.isDay(v.date)) return 'That date does not exist.';
    if (!v.date && (v.time || v.repeat)) return 'Choose a date for the time or the repeat.';
    const next = { text: v.text, date: v.date || null, time: v.time ? v.time.slice(0, 5) : null, repeat: v.repeat || null, priority: Number(v.priority), subject: v.subject || null };
    if (t) change(d => { const q = d.tasks.find(y => y.id === t.id); if (q) { Object.assign(q, next); delete q.anchor; } });
    else change(d => { d.tasks.push({ id: id(), done: false, ...next }); });
  }, { remove: t && (() => remove('tasks', t, 'Task')) });
}
export function taskRow(t) {
  const now = today(), facts = [];
  if (t.done) facts.push('Done ' + c.showDay(t.doneOn, now).replace(/^(To|Yes)/, m => m.toLowerCase()));
  else if (t.date) facts.push(c.showDay(t.date, now) + (t.time ? ', ' + c.showTime(t.time) : ''));
  if (t.repeat) facts.push(c.REPEATS[t.repeat]);
  if (subjectName(t.subject)) facts.push(subjectName(t.subject));
  const late = !t.done && t.date && (t.date < now || (t.date === now && t.time && t.time < c.clock()));
  return h('li', { class: 'item' + (t.done ? ' done' : '') },
    h('button', { type: 'button', class: 'tick', role: 'checkbox', 'aria-checked': String(t.done), 'aria-label': t.text, 'data-k': 't' + t.id, onclick: () => t.done ? change(d => c.reopenTask(d, t.id)) : change(d => c.finishTask(d, t.id, now, id()), 'Task done') }, t.done ? icon('check') : null),
    h('button', { type: 'button', class: 'item-main', 'aria-label': 'Edit ' + t.text, onclick: () => editTask(t) }, h('span', { class: 'item-text' }, t.text),
      facts.length || late || t.priority ? h('span', { class: 'facts' }, t.priority && !t.done ? h('mark', {}, t.priority === 2 ? 'Urgent' : 'Important') : null, late ? h('mark', {}, t.date < now ? 'Late' : 'Time passed') : null, facts.join(', ')) : null),
    t.date && !t.done ? iconButton('calendar', `Add "${t.text}" to the phone calendar`, () => toCalendar([t], 'lifeos-task.ics')) : null);
}
const taskList = items => h('ul', { class: 'items' }, items.map(taskRow));

export function tasks() {
  const g = c.sortTasks(S.data.tasks, today());
  const group = (title, items) => items.length ? section(title, h('span', { class: 'count' }, items.length), taskList(items)) : null;
  const open = S.data.tasks.some(t => !t.done);
  return [head('Tasks', h('button', { type: 'button', onclick: () => editTask() }, 'New task')), quickBar(),
    open ? null : empty(S.data.tasks.length ? 'Everything is done.' : 'No tasks yet. Type one above, with the day and time if it has one.'),
    group('Late', g.late), group('Today', g.today), group('Next 7 days', g.week), group('Later', g.later), group('No date', g.someday),
    g.done.length ? h('details', { class: 'finished' }, h('summary', {}, `Finished (${g.done.length})`), taskList(g.done.slice(0, 40)), g.done.length > 40 ? h('p', { class: 'muted' }, 'Showing the last 40.') : null,
      h('button', { type: 'button', class: 'quiet', onclick: () => change(d => { d.tasks = d.tasks.filter(t => !t.done); }, 'Finished tasks cleared') }, 'Clear finished tasks')) : null];
}
const head = (title, ...side) => h('header', { class: 'page-head' }, h('h1', { tabindex: '-1' }, title), h('div', { class: 'row' }, side));

// ---- today
const OPEN = 5, CLOSE = 24; // the ruler runs from 5 am to midnight
const spot = t => { const [a, b] = t.split(':').map(Number); return Math.min(100, Math.max(0, 100 * (a + b / 60 - OPEN) / (CLOSE - OPEN))); };
export function moveNeedle() {
  const n = document.querySelector('.needle'); if (!n) return;
  n.style.left = spot(c.clock()) + '%'; document.querySelector('.past').style.width = spot(c.clock()) + '%'; n.firstChild.textContent = c.showTime(c.clock());
  n.classList.toggle('flip', spot(c.clock()) > 82);
}
function ruler(items) {
  const hours = Array.from({ length: CLOSE - OPEN + 1 }, (_, i) => i + OPEN);
  const now = c.clock();
  return h('div', { class: 'ruler', role: 'img', 'aria-label': `It is ${c.showTime(now)}. ${items.length} timed ${items.length === 1 ? 'item' : 'items'} today.` },
    h('div', { class: 'past', style: { width: spot(now) + '%' } }),
    hours.map(x => h('i', { class: x % 3 === 0 ? 'hour long' : 'hour', style: { left: 100 * (x - OPEN) / (CLOSE - OPEN) + '%' } }, x % 3 === 0 && x < 24 ? h('span', {}, `${x % 12 || 12}${x < 12 ? ' am' : ' pm'}`) : null)),
    items.map(t => h('b', { class: 'pin' + (t.done ? ' done' : ''), style: { left: spot(t.time) + '%' }, title: `${c.showTime(t.time)} ${t.text}` })),
    h('div', { class: 'needle' + (spot(now) > 82 ? ' flip' : ''), style: { left: spot(now) + '%' } }, h('span', {}, c.showTime(now))));
}
export function todayPage() {
  const d = S.data, now = today(), t = c.toDate(now), g = c.sortTasks(d.tasks, now);
  const doneToday = d.tasks.filter(x => x.done && x.doneOn === now);
  const habits = d.habits.filter(x => c.plannedOn(x, now) || x.days.includes(now));
  const exam = d.exams.filter(e => e.date >= now).sort((a, b) => a.date.localeCompare(b.date))[0];
  const month = c.monthMoney(d.money, now.slice(0, 7)), left = c.perDayLeft(d.settings.budget, month.spent, now);
  const nothing = !['tasks', 'habits', 'subjects', 'exams', 'goals', 'money', 'journal', 'sessions'].some(k => d[k].length);
  const timed = [...d.tasks.filter(x => x.time && x.date === now), ...d.exams.filter(e => e.date === now && e.time)];
  return [
    h('header', { class: 'page-head today-head' }, h('div', {}, h('p', { class: 'muted' }, (d.settings.name ? d.settings.name + ', it is ' : 'It is ') + c.DAYS[t.getDay()]), h('h1', { tabindex: '-1' }, `${t.getDate()} ${c.MONTHS[t.getMonth()]}`)),
      nothing ? null : h('p', { class: 'tally' }, h('b', {}, doneToday.length), ' done, ', h('b', {}, g.late.length + g.today.length), ' to go')),
    ruler(timed), quickBar(),
    nothing ? empty('Nothing here yet. Type your first task above, or look around with sample data first.', h('button', { type: 'button', onclick: () => replace(sample()) }, 'Show sample data')) : null,
    nothing ? null : h('div', { class: 'cols' },
      h('div', {},
        g.late.length ? section('Late', h('button', { type: 'button', class: 'quiet', onclick: () => change(q => q.tasks.forEach(x => { if (!x.done && x.date && x.date < now) { x.date = now; delete x.anchor; } }), 'Moved to today') }, 'Move all to today'), taskList(g.late)) : null,
        section('Today', null, g.today.length || doneToday.length ? taskList([...g.today, ...doneToday]) : empty('No tasks for today.')),
        g.week.length ? section('Coming up', h('a', { href: '#tasks' }, 'All tasks'), taskList(g.week.slice(0, 4))) : null,
        g.someday.length ? section('No date yet', h('a', { href: '#tasks' }, 'All tasks'), taskList(g.someday.slice(-5).reverse())) : null),
      h('div', {},
        section('Habits', h('a', { href: '#habits' }, 'All habits'), habits.length ? h('ul', { class: 'items' }, habits.map(x => habitTick(x, now))) : empty('No habits planned today.')),
        section('Next exam', h('a', { href: '#study' }, 'Study'), exam ? h('p', { class: 'big-line' }, h('b', {}, countdown(exam.date, now)), exam.text) : empty('No exams added.')),
        section('Money this month', h('a', { href: '#money' }, 'Money'), h('p', { class: 'big-line' }, h('b', {}, c.rupees(month.spent)), 'spent'),
          d.settings.budget ? [bar(100 * month.spent / d.settings.budget, `${Math.round(100 * month.spent / d.settings.budget)}% of the budget used`), h('p', { class: 'muted' }, left.left >= 0 ? `${c.rupees(left.perDay)} a day for the next ${left.days} ${left.days === 1 ? 'day' : 'days'}` : `${c.rupees(-left.left)} over the budget`)] : null),
        section('Focus today', h('a', { href: '#study' }, 'Start the timer'), h('p', { class: 'big-line' }, h('b', {}, c.showMinutes(c.focusOn(d.sessions, now))), 'of study'))))
  ];
}
const countdown = (date, now) => { const n = c.diffDays(now, date); return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `${n} days`; };

// ---- habits
const toggleDay = (x, s) => change(d => { const q = d.habits.find(y => y.id === x.id); q.days = q.days.includes(s) ? q.days.filter(y => y !== s) : [...q.days, s].sort(); });
function habitTick(x, now) {
  const on = x.days.includes(now), n = c.streak(x, now);
  return h('li', { class: 'item' }, h('button', { type: 'button', class: 'tick round', role: 'checkbox', 'aria-checked': String(on), 'aria-label': x.text, 'data-k': 'h' + x.id, onclick: () => toggleDay(x, now) }, on ? icon('check') : null),
    h('span', { class: 'item-main' }, h('span', { class: 'item-text' }, x.text)), n ? h('span', { class: 'streak' }, `${n} ${n === 1 ? 'day' : 'days'}`) : null);
}
function editHabit(x) {
  ask(x ? 'Edit habit' : 'New habit', [{ name: 'text', label: 'Habit', value: x?.text, required: true, placeholder: 'Read 20 pages' }, { name: 'on', label: 'On these days', type: 'days', value: x?.on || [] }], v => {
    if (!v.on.length) return 'Choose at least one day.';
    const next = { text: v.text, on: v.on.length === 7 ? [] : v.on };
    if (x) update('habits', x, next); else change(d => { d.habits.push({ id: id(), days: [], created: today(), ...next }); });
  }, { remove: x && (() => remove('habits', x, 'Habit')) });
}
export function habits() {
  const now = today(), first = c.addDays(c.weekStart(now), -77);
  return [head('Habits', h('button', { type: 'button', onclick: () => editHabit() }, 'New habit')),
    S.data.habits.length ? null : empty('No habits yet. Start with one small thing you can do every day.'),
    S.data.habits.map(x => {
      const n = c.streak(x, now), done = new Set(x.days);
      const cells = Array.from({ length: 84 }, (_, i) => c.addDays(first, i));
      const count = cells.filter(s => done.has(s)).length;
      return h('article', { class: 'habit' },
        h('div', { class: 'sec-head' }, h('div', {}, h('h2', {}, x.text), h('p', { class: 'muted' }, x.on?.length ? x.on.map(q => c.DAYS[q].slice(0, 3)).join(', ') : 'Every day')), h('button', { type: 'button', class: 'quiet', 'aria-label': 'Edit ' + x.text, onclick: () => editHabit(x) }, 'Edit')),
        h('div', { class: 'habit-body' },
          h('div', { class: 'week', role: 'group', 'aria-label': 'Last 7 days' }, Array.from({ length: 7 }, (_, i) => c.addDays(now, i - 6)).map(s => h('button', { type: 'button', class: 'dayb' + (s === now ? ' is-now' : '') + (c.plannedOn(x, s) ? '' : ' off'), 'aria-pressed': String(done.has(s)), 'aria-label': `${c.showDay(s, now)}, ${x.text}`, 'data-k': x.id + s, onclick: () => toggleDay(x, s) }, h('span', {}, c.DAYS[c.weekday(s)].slice(0, 2)), h('b', {}, c.toDate(s).getDate())))),
          h('div', { class: 'heat', role: 'img', 'aria-label': `${count} days done in the last 12 weeks` }, cells.map(s => h('i', { class: done.has(s) ? 'on' : s > now ? 'next' : null }))),
          h('dl', { class: 'figures' }, h('div', {}, h('dt', {}, 'Streak'), h('dd', {}, `${n} ${n === 1 ? 'day' : 'days'}`)), h('div', {}, h('dt', {}, 'Best'), h('dd', {}, c.bestStreak(x) === 1 ? '1 day' : c.bestStreak(x) + ' days')))));
    })];
}

// ---- study
function editSubject(x) {
  ask(x ? 'Edit subject' : 'New subject', [{ name: 'text', label: 'Subject', value: x?.text, required: true }, { name: 'attended', label: 'Classes attended', type: 'number', min: 0, step: 1, value: x?.attended ?? 0 }, { name: 'total', label: 'Classes held so far', type: 'number', min: 0, step: 1, value: x?.total ?? 0 }, { name: 'target', label: 'Attendance needed (%)', type: 'number', min: 1, max: 100, step: 1, value: x?.target ?? 75 }], v => {
    const next = { text: v.text, attended: Number(v.attended), total: Number(v.total), target: Number(v.target) };
    if (![next.attended, next.total, next.target].every(Number.isInteger)) return 'Use whole numbers for the classes and the percentage.';
    if (next.attended > next.total) return 'Classes attended cannot be more than classes held.';
    if (x) update('subjects', x, next); else change(d => { d.subjects.push({ id: id(), ...next }); });
  }, { remove: x && (() => change(d => { d.subjects = d.subjects.filter(q => q.id !== x.id); for (const k of ['tasks', 'exams', 'sessions']) d[k].forEach(q => { if (q.subject === x.id) q.subject = null; }); if (d.timer?.subject === x.id) d.timer.subject = null; }, 'Subject deleted')) });
}
function editExam(x) {
  ask(x ? 'Edit exam' : 'New exam', [{ name: 'text', label: 'Exam', value: x?.text, required: true }, { name: 'date', label: 'Date', type: 'date', value: x?.date, required: true }, { name: 'time', label: 'Time', type: 'time', value: x?.time }, subjectField(x?.subject)], v => {
    if (!c.isDay(v.date)) return 'That date does not exist.';
    const next = { text: v.text, date: v.date, time: v.time ? v.time.slice(0, 5) : null, subject: v.subject || null };
    if (x) update('exams', x, next); else change(d => { d.exams.push({ id: id(), ...next }); });
  }, { remove: x && (() => remove('exams', x, 'Exam')) });
}
const columns = (items, show) => { const top = Math.max(...items.map(i => i.value), 1); return h('div', { class: 'columns' }, items.map(i => h('div', { class: i.now ? 'is-now' : null }, h('small', {}, i.value ? show(i.value) : ''), h('i', { style: { height: 72 * i.value / top + 'px' } }), h('span', {}, i.name)))); };
export function study() {
  const d = S.data, now = today();
  const exams = d.exams.filter(e => e.date >= now).sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || '')), old = d.exams.filter(e => e.date < now);
  return [head('Study'), h('div', { class: 'cols' },
    h('div', {}, timerCard(), section('Focus, last 7 days', null, columns(Array.from({ length: 7 }, (_, i) => c.addDays(now, i - 6)).map(s => ({ name: c.DAYS[c.weekday(s)].slice(0, 3), value: c.focusOn(d.sessions, s), now: s === now })), n => n < 60 ? n + 'm' : Math.round(n / 6) / 10 + 'h'))),
    h('div', {},
      section('Exams', h('button', { type: 'button', class: 'quiet', onclick: () => editExam() }, 'Add exam'),
        exams.length ? h('ul', { class: 'items' }, exams.map(e => h('li', { class: 'item' }, h('span', { class: 'days-left' }, countdown(e.date, now)), h('button', { type: 'button', class: 'item-main', 'aria-label': 'Edit ' + e.text, onclick: () => editExam(e) }, h('span', { class: 'item-text' }, e.text), h('span', { class: 'facts' }, [c.showDay(e.date, now) + (e.time ? ', ' + c.showTime(e.time) : ''), subjectName(e.subject)].filter(Boolean).join(', '))), iconButton('calendar', `Add "${e.text}" to the phone calendar`, () => toCalendar([e], 'lifeos-exam.ics'))))) : empty('No exams coming up.'),
        old.length ? h('button', { type: 'button', class: 'quiet', onclick: () => change(q => { q.exams = q.exams.filter(e => e.date >= now); }, 'Past exams cleared') }, `Clear ${old.length} past ${old.length === 1 ? 'exam' : 'exams'}`) : null),
      section('Attendance', h('button', { type: 'button', class: 'quiet', onclick: () => editSubject() }, 'Add subject'),
        d.subjects.length ? d.subjects.map(x => {
          const a = c.attendance(x);
          const say = a.pct === null ? 'No classes counted yet.' : a.mustAttend === Infinity ? 'You can no longer reach 100%.' : a.mustAttend ? `Attend the next ${a.mustAttend === 1 ? 'class' : a.mustAttend + ' classes'} to reach ${x.target}%.` : a.canMiss ? `You can miss ${a.canMiss} more ${a.canMiss === 1 ? 'class' : 'classes'} and stay at ${x.target}%.` : 'Do not miss the next class.';
          const mark = (went, name) => h('button', { type: 'button', 'data-k': x.id + went, 'aria-label': `${name}, ${x.text}`, onclick: () => change(q => { const y = q.subjects.find(z => z.id === x.id); y.total++; if (went) y.attended++; }, `${x.text}: ${name.toLowerCase()}`) }, name);
          return h('article', { class: 'subject' }, h('div', { class: 'sec-head' }, h('h3', {}, x.text), h('button', { type: 'button', class: 'quiet', 'aria-label': 'Edit ' + x.text, onclick: () => editSubject(x) }, 'Edit')),
            h('p', { class: 'big-line' }, h('b', {}, a.pct === null ? 'None' : a.pct + '%'), `${x.attended} of ${x.total} classes`), h('div', { class: 'aim' }, bar(a.pct || 0, `Attendance ${a.pct || 0}%`), h('i', { style: { left: x.target + '%' } })), h('p', { class: a.mustAttend ? 'warn' : 'muted' }, say), h('div', { class: 'row' }, mark(1, 'Attended'), mark(0, 'Missed')));
        }) : empty('Add your subjects to see how many classes you can miss.'))))];
}

// ---- money
let month = null;
export function editMoney(x, start = {}) {
  const v0 = x || start;
  ask(x ? 'Edit entry' : 'New entry', [{ name: 'amount', label: 'Amount (₹)', type: 'number', min: 0.01, step: 0.01, value: v0.amount, required: true }, { name: 'text', label: 'What for', value: v0.text, required: true }, { name: 'income', label: 'Type', type: 'select', value: v0.income ? '1' : '', options: { '': 'Spent', 1: 'Received' } }, { name: 'cat', label: 'Category', type: 'select', value: v0.cat || 'Other', options: Object.fromEntries(c.CATEGORIES.map(q => [q, q])) }, { name: 'date', label: 'Date', type: 'date', value: v0.date || today(), required: true }], v => {
    if (!(Number(v.amount) > 0)) return 'The amount must be more than 0.';
    if (!c.isDay(v.date)) return 'That date does not exist.';
    const next = { text: v.text, amount: Math.round(Number(v.amount) * 100) / 100, income: v.income === '1', cat: v.cat, date: v.date };
    if (x) update('money', x, next); else change(d => { d.money.push({ id: id(), ...next }); });
  }, { remove: x && (() => remove('money', x, 'Entry')) });
}
const setBudget = () => ask('Monthly budget', [{ name: 'budget', label: 'Budget for one month (₹)', type: 'number', min: 0, step: 1, value: S.data.settings.budget || '', hint: 'Leave it empty for no budget.' }], v => change(d => { d.settings.budget = Math.max(0, Number(v.budget) || 0); }));
const daySum = list => list.length > 1 ? h('span', { class: 'count' }, c.rupees(list.reduce((n, x) => n + x.amount, 0))) : null;
export function money() {
  const now = today(), m = month || now.slice(0, 7), r = c.monthMoney(S.data.money, m), last = c.monthMoney(S.data.money, c.shiftMonth(m, -1)), b = S.data.settings.budget, left = c.perDayLeft(b, r.spent, now);
  const [y, mo] = m.split('-').map(Number), go = n => { month = c.shiftMonth(m, n); if (month === now.slice(0, 7)) month = null; dispatchEvent(new Event('repaint')); };
  const days = [...new Set(r.list.map(x => x.date))];
  return [head('Money', h('button', { type: 'button', onclick: () => editMoney() }, 'New entry')),
    h('div', { class: 'switch' }, iconButton('left', 'Previous month', () => go(-1), 'm-'), h('b', {}, `${c.MONTHS[mo - 1]} ${y}`), m < now.slice(0, 7) ? iconButton('right', 'Next month', () => go(1), 'm+') : h('span', { class: 'icon-btn' })),
    quickBar(null, 'tea 20 rs'),
    h('div', { class: 'cols' }, h('div', {}, h('p', { class: 'huge' }, c.rupees(r.spent)), h('p', { class: 'muted' }, 'spent' + (r.income ? `, ${c.rupees(r.income)} received` : '') + (last.spent ? `. Last month: ${c.rupees(last.spent)}` : '')),
      b ? [bar(100 * r.spent / b, `${Math.round(100 * r.spent / b)}% of the budget used`), h('p', { class: r.spent > b ? 'warn' : 'muted' }, r.spent > b ? `${c.rupees(r.spent - b)} over the ${c.rupees(b)} budget` : m === now.slice(0, 7) ? `${c.rupees(left.left)} left of ${c.rupees(b)}. That is ${c.rupees(left.perDay)} a day.` : `${c.rupees(b - r.spent)} under the ${c.rupees(b)} budget`)] : null,
      h('button', { type: 'button', class: 'quiet', onclick: setBudget }, b ? 'Change budget' : 'Set a monthly budget'),
      r.byCategory.length ? section('Where it went', null, h('ul', { class: 'cats' }, r.byCategory.map(x => h('li', {}, h('span', {}, x.name), bar(100 * x.amount / r.byCategory[0].amount, `${x.name} ${c.rupees(x.amount)}`), h('b', {}, c.rupees(x.amount)))))) : null),
      h('div', {}, days.length ? days.map(s => section(c.showDay(s, now), daySum(r.list.filter(x => x.date === s && !x.income)), h('ul', { class: 'items' }, r.list.filter(x => x.date === s).map(x => h('li', { class: 'item' }, h('button', { type: 'button', class: 'item-main', 'aria-label': `Edit ${x.text}, ${c.rupees(x.amount)}`, onclick: () => editMoney(x) }, h('span', { class: 'item-text' }, x.text), h('span', { class: 'facts' }, x.income ? 'Received' : x.cat)), h('b', { class: 'amount' }, (x.income ? '+' : '') + c.rupees(x.amount))))))) : empty('Nothing written for this month. Try typing "tea 20 rs" above.')))];
}

// ---- goals
function editGoal(x) {
  ask(x ? 'Edit goal' : 'New goal', [{ name: 'text', label: 'Goal', value: x?.text, required: true }, { name: 'by', label: 'Finish by', type: 'date', value: x?.by }], v => {
    if (v.by && !c.isDay(v.by)) return 'That date does not exist.';
    const next = { text: v.text, by: v.by || null };
    if (x) update('goals', x, next); else change(d => { d.goals.push({ id: id(), pct: 0, steps: [], ...next }); });
  }, { remove: x && (() => remove('goals', x, 'Goal')) });
}
export function goals() {
  const now = today(), on = (x, f) => change(d => f(d.goals.find(q => q.id === x.id)));
  return [head('Goals', h('button', { type: 'button', onclick: () => editGoal() }, 'New goal')),
    S.data.goals.length ? null : empty('No goals yet. Add one, then break it into small steps.'),
    h('div', { class: 'goal-grid' }, S.data.goals.map(x => {
      const pct = c.goalPct(x), n = x.by ? c.diffDays(now, x.by) : 0;
      return h('article', { class: 'goal' }, h('div', { class: 'sec-head' }, h('h2', {}, x.text), h('button', { type: 'button', class: 'quiet', 'aria-label': 'Edit ' + x.text, onclick: () => editGoal(x) }, 'Edit')),
        h('p', { class: 'big-line' }, h('b', {}, pct + '%'), x.by ? (n < 0 && pct < 100 ? `was due ${c.showDay(x.by, now)}` : `by ${c.showDay(x.by, now)}`) : 'no end date'), bar(pct, `${pct}% done`),
        h('ul', { class: 'items' }, x.steps.map(s => h('li', { class: 'item' + (s.done ? ' done' : '') }, h('button', { type: 'button', class: 'tick', role: 'checkbox', 'aria-checked': String(s.done), 'aria-label': s.text, 'data-k': 'g' + s.id, onclick: () => on(x, q => { const y = q.steps.find(z => z.id === s.id); y.done = !y.done; }) }, s.done ? icon('check') : null), h('span', { class: 'item-main' }, h('span', { class: 'item-text' }, s.text)),
          iconButton('remove', 'Delete step ' + s.text, () => change(d => { const q = d.goals.find(z => z.id === x.id); q.steps = q.steps.filter(z => z.id !== s.id); }, 'Step deleted'))))),
        x.steps.length ? null : h('label', { class: 'slide' }, h('span', {}, 'Progress'), h('input', { type: 'range', min: 0, max: 100, step: 5, value: String(x.pct), 'data-k': 'p' + x.id, onchange: e => on(x, q => { q.pct = Number(e.target.value); }) })),
        h('form', { class: 'inline', onsubmit: e => { e.preventDefault(); const t = e.target.step.value.trim(); if (t) on(x, q => { q.steps.push({ id: id(), text: t, done: false }); }); } }, h('input', { name: 'step', 'aria-label': 'New step for ' + x.text, placeholder: 'Next step', autocomplete: 'off', maxlength: 200, 'data-k': 'n' + x.id }), h('button', {}, 'Add')));
    }))];
}

// ---- journal
const MOODS = ['', 'Bad', 'Low', 'Okay', 'Good', 'Great'];
const draft = { text: '', mood: 0, find: '' };
const moodPick = () => h('div', { class: 'picks', role: 'radiogroup', 'aria-label': 'How was the day?' }, [1, 2, 3, 4, 5].map(n => h('label', { class: 'pick' }, h('input', { type: 'radio', name: 'mood', checked: draft.mood === n, onchange: () => { draft.mood = n; } }), h('span', {}, MOODS[n]))));
function editNote(x) {
  ask('Edit note', [{ name: 'text', label: 'Note', type: 'textarea', value: x.text, required: true }, { name: 'mood', label: 'How was the day?', type: 'select', value: String(x.mood), options: { 0: 'Not set', 1: 'Bad', 2: 'Low', 3: 'Okay', 4: 'Good', 5: 'Great' } }, { name: 'date', label: 'Date', type: 'date', value: x.date, required: true }], v => { if (!c.isDay(v.date)) return 'That date does not exist.'; update('journal', x, { text: v.text, mood: Number(v.mood), date: v.date }); }, { remove: () => remove('journal', x, 'Note') });
}
export function journal() {
  const now = today(), all = S.data.journal;
  const list = h('div', { class: 'notes' });
  const fill = () => { const q = draft.find.trim().toLowerCase(), found = all.map((x, i) => [x, i]).filter(([x]) => x.text.toLowerCase().includes(q)).sort((a, b) => b[0].date.localeCompare(a[0].date) || b[1] - a[1]).map(([x]) => x); list.replaceChildren(...(found.length ? found.slice(0, 100).map(x => h('article', { class: 'note' }, h('div', { class: 'sec-head' }, h('p', { class: 'muted' }, c.showDay(x.date, now) + (x.mood ? `, ${MOODS[x.mood].toLowerCase()}` : '')), h('button', { type: 'button', class: 'quiet', 'aria-label': `Edit note from ${c.showDay(x.date, now)}`, onclick: () => editNote(x) }, 'Edit')), h('p', { class: 'note-text' }, x.text))) : [empty(all.length ? 'No note has those words.' : 'No notes yet. Two lines about today is enough.')])); };
  fill();
  return [head('Journal'), h('form', { class: 'write', onsubmit: e => { e.preventDefault(); const t = draft.text.trim(); if (!t) return; const mood = draft.mood; draft.text = ''; draft.mood = 0; change(d => { d.journal.push({ id: id(), text: t, date: now, mood }); }); } },
    h('label', { for: 'j' }, 'How was today?'), h('textarea', { id: 'j', rows: 4, value: draft.text, maxlength: 20000, oninput: e => { draft.text = e.target.value; } }), h('div', { class: 'row' }, moodPick(), h('button', { class: 'main push' }, 'Save note'))),
    all.length > 3 ? h('input', { type: 'search', 'aria-label': 'Search notes', placeholder: 'Search notes', value: draft.find, oninput: e => { draft.find = e.target.value; fill(); } }) : null, list];
}

// ---- weekly review
let week = null;
export function reviewPage() {
  const now = today(), start = week || c.weekStart(now), a = c.review(S.data, start, now), b = c.review(S.data, c.addDays(start, -7), now), running = start === c.weekStart(now);
  const go = n => { week = c.addDays(start, n); if (week === c.weekStart(now)) week = null; dispatchEvent(new Event('repaint')); };
  const line = (name, x, y, show, none) => h('div', {}, h('dt', {}, name), h('dd', {}, x === null ? none : show(x)), h('dd', { class: 'muted' }, y === null ? 'Week before: none' : 'Week before: ' + show(y)));
  const done = S.data.tasks.filter(t => t.done && t.doneOn >= a.start && t.doneOn <= a.end).sort((p, q) => q.doneOn.localeCompare(p.doneOn));
  return [head('Weekly review'), h('div', { class: 'switch' }, iconButton('left', 'Previous week', () => go(-7), 'w-'), h('b', {}, running ? 'This week' : `${c.showDay(a.start, now)} to ${c.showDay(a.end, now)}`), running ? h('span', { class: 'icon-btn' }) : iconButton('right', 'Next week', () => go(7), 'w+')),
    h('dl', { class: 'review' }, line('Tasks finished', a.done, b.done, String), line('Focus', a.focus, b.focus, c.showMinutes), line('Habits kept', a.habits, b.habits, n => n + '%', 'None planned'), line('Spent', a.spent, b.spent, c.rupees), line('Mood', a.mood, b.mood, n => `${n} of 5`, 'No notes')),
    section('Tasks finished each day', null, columns(Array.from({ length: 7 }, (_, i) => c.addDays(a.start, i)).map(s => ({ name: c.DAYS[c.weekday(s)].slice(0, 3), value: done.filter(t => t.doneOn === s).length, now: s === now })), String)),
    section('What you finished', null, done.length ? taskList(done.slice(0, 50)) : empty('No finished tasks in this week.'))];
}

// ---- settings
export const app = { install: null };
export function settings() {
  const s = S.data.settings, set = (k, v) => change(d => { d.settings[k] = v; }), whole = (e, lo, hi, or) => Math.min(hi, Math.max(lo, Math.round(Number(e.target.value)) || or));
  const dated = [...S.data.tasks.filter(t => !t.done && t.date), ...S.data.exams.filter(e => e.date >= today())];
  const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    let raw; try { raw = JSON.parse(await f.text()); } catch (x) { raw = null; }
    if (!raw || typeof raw !== 'object' || !['tasks', 'habits', 'money', 'journal', 'goals'].some(k => Array.isArray(raw[k]))) { S.problem = 'That file is not a LifeOS backup. Choose a file saved from this page.'; dispatchEvent(new Event('repaint')); return; }
    replace(clean(raw));
  } });
  const field = (label, input) => h('label', { class: 'field' }, h('span', {}, label), input);
  return [head('Settings'), h('div', { class: 'cols' }, h('div', {},
    section('You', null, field('Your name', h('input', { value: s.name, maxlength: 40, autocomplete: 'off', 'data-k': 'set-name', onchange: e => set('name', e.target.value.trim()) })),
      field('Look', h('select', { 'data-k': 'set-theme', onchange: e => set('theme', e.target.value) }, [['system', 'Same as the device'], ['light', 'Light'], ['dark', 'Dark']].map(([v, t]) => h('option', { value: v, selected: v === s.theme }, t)))),
      field('Monthly budget (₹)', h('input', { type: 'number', min: 0, value: s.budget || '', 'data-k': 'set-b', onchange: e => set('budget', Math.max(0, Number(e.target.value) || 0)) }))),
    section('Focus timer', null, field('Study for (minutes)', h('input', { type: 'number', min: 1, max: 180, value: s.focus, 'data-k': 'set-f', onchange: e => set('focus', whole(e, 1, 180, 25)) })), field('Rest for (minutes)', h('input', { type: 'number', min: 1, max: 60, value: s.rest, 'data-k': 'set-r', onchange: e => set('rest', whole(e, 1, 60, 5)) })))),
    h('div', {},
      section('Your data', null, h('p', {}, 'Everything stays in this browser. Clearing the browser deletes it, and other devices do not see it. Save a backup now and then, and open it on another device to move.'), h('div', { class: 'row' }, h('button', { type: 'button', class: 'main', onclick: () => download(`lifeos-${today()}.json`, JSON.stringify(S.data, null, 1), 'application/json') }, 'Save a backup'), h('button', { type: 'button', onclick: () => file.click() }, 'Open a backup'), file)),
      section('Reminders', null, h('p', {}, 'LifeOS cannot remind you while it is closed. Send your dates to the phone’s calendar and it will.'), h('button', { type: 'button', disabled: !dated.length, onclick: () => toCalendar(dated, 'lifeos-dates.ics') }, dated.length ? `Send ${dated.length} ${dated.length === 1 ? 'date' : 'dates'} to the calendar` : 'No dates to send')),
      section('On your phone', null, h('p', {}, app.install ? 'Install LifeOS to open it like an app, also without internet.' : 'Open the browser menu and choose "Add to Home screen". It then opens like an app, also without internet.'), app.install ? h('button', { type: 'button', onclick: async () => { const p = app.install; app.install = null; await p.prompt(); dispatchEvent(new Event('repaint')); } }, 'Install LifeOS') : null),
      section('Start again', null, h('button', { type: 'button', class: 'quiet', onclick: () => ask('Delete everything?', [], () => { replace({ ...blank(), settings: { ...blank().settings, theme: s.theme } }); }, { button: 'Delete everything' }) }, 'Delete everything'))))];
}
