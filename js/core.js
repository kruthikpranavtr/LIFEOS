// Pure rules: dates, repeats, streaks, attendance, money and the weekly review. No page code here.
export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const CATEGORIES = ['Food', 'Travel', 'Study', 'Phone', 'Fun', 'Other'];
export const REPEATS = { daily: 'Every day', weekdays: 'Monday to Friday', weekly: 'Every week', monthly: 'Every month' };

const two = n => String(n).padStart(2, '0');
export const day = (d = new Date()) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
export const clock = (d = new Date()) => `${two(d.getHours())}:${two(d.getMinutes())}`;
export const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export function isDay(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && day(toDate(s)) === s; }
export const isTime = s => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
export function addDays(s, n) { const d = toDate(s); d.setDate(d.getDate() + n); return day(d); }
// Counted on UTC midnights, so a clock change never gives 0.96 of a day.
export function diffDays(from, to) {
  const u = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
  return Math.round((u(to) - u(from)) / 864e5);
}
export const weekday = s => toDate(s).getDay();
export const weekStart = s => addDays(s, -((weekday(s) + 6) % 7));

export function showDay(s, today) {
  const n = diffDays(today, s);
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  if (n === -1) return 'Yesterday';
  if (n > 1 && n < 7) return DAYS[weekday(s)];
  const d = toDate(s);
  const base = `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`;
  return d.getFullYear() === toDate(today).getFullYear() ? base : `${base} ${d.getFullYear()}`;
}
export function showTime(t) {
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}${m ? ':' + two(m) : ''} ${h < 12 ? 'am' : 'pm'}`;
}
export function showMinutes(n) {
  const h = Math.floor(n / 60), m = Math.round(n % 60);
  return h ? (m ? `${h} h ${m} min` : `${h} h`) : `${m} min`;
}
export const rupees = n => '₹' + (Math.round(n * 100) / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 });

// ---- tasks
export function nextRepeat(date, repeat, today) {
  let next = date;
  const from = toDate(date);
  let k = 0;
  do {
    k++;
    if (repeat === 'daily') next = addDays(date, k);
    else if (repeat === 'weekly') next = addDays(date, 7 * k);
    else if (repeat === 'weekdays') { next = addDays(next, 1); while ([0, 6].includes(weekday(next))) next = addDays(next, 1); }
    else if (repeat === 'monthly') {
      // The 31st falls back to the last day of a short month and returns to the 31st afterwards.
      const last = new Date(from.getFullYear(), from.getMonth() + k + 1, 0);
      next = day(new Date(last.getFullYear(), last.getMonth(), Math.min(from.getDate(), last.getDate())));
    } else return null;
  } while (next <= today);
  return next;
}
const order = (a, b) => (a.date || '9999').localeCompare(b.date || '9999') || (a.time || '99').localeCompare(b.time || '99') || (b.priority || 0) - (a.priority || 0);
export function sortTasks(tasks, today) {
  const open = tasks.filter(t => !t.done).sort(order);
  return {
    late: open.filter(t => t.date && t.date < today),
    today: open.filter(t => t.date === today),
    week: open.filter(t => t.date > today && diffDays(today, t.date) <= 7),
    later: open.filter(t => t.date && diffDays(today, t.date) > 7),
    someday: open.filter(t => !t.date),
    done: tasks.filter(t => t.done).sort((a, b) => (b.doneOn || '').localeCompare(a.doneOn || ''))
  };
}
export function finishTask(data, id, today, newId) {
  const t = data.tasks.find(x => x.id === id);
  if (!t || t.done) return;
  if (t.repeat && t.date) {
    data.tasks.push({ ...t, id: newId, repeat: null, done: true, doneOn: today, from: t.id });
    // Monthly tasks remember their first day, so 31 Jan, 28 Feb, 31 Mar works.
    const start = t.repeat === 'monthly' && t.anchor ? t.anchor : t.date;
    if (t.repeat === 'monthly') t.anchor = start;
    t.date = nextRepeat(start, t.repeat, today > t.date ? today : t.date);
  } else { t.done = true; t.doneOn = today; }
}
export function reopenTask(data, id) {
  const t = data.tasks.find(x => x.id === id);
  if (!t || !t.done) return;
  const parent = t.from && data.tasks.find(x => x.id === t.from && !x.done);
  if (parent) { parent.date = t.date; data.tasks = data.tasks.filter(x => x.id !== id); } else { t.done = false; delete t.doneOn; delete t.from; }
}

// ---- habits
export const plannedOn = (h, s) => !h.on || !h.on.length || h.on.includes(weekday(s));
export function streak(h, today) {
  const done = new Set(h.days);
  if (!done.size) return 0;
  const first = [...done].sort()[0];
  let n = 0, s = today;
  if (plannedOn(h, s) && !done.has(s)) s = addDays(s, -1); // today is still open, so it does not break the streak
  for (; s >= first; s = addDays(s, -1)) {
    if (done.has(s)) n++;
    else if (plannedOn(h, s)) break;
  }
  return n;
}
export function bestStreak(h) {
  const days = [...new Set(h.days)].sort();
  if (!days.length) return 0;
  const done = new Set(days);
  let best = 0, run = 0;
  for (let s = days[0]; s <= days[days.length - 1]; s = addDays(s, 1)) {
    if (done.has(s)) best = Math.max(best, ++run);
    else if (plannedOn(h, s)) run = 0;
  }
  return best;
}

// ---- attendance: whole numbers only, so 75% of 40 is exactly 30
export function attendance({ attended, total, target = 75 }) {
  if (!total) return { pct: null, canMiss: 0, mustAttend: 0 };
  const spare = 100 * attended - target * total;
  return {
    pct: Math.floor(1000 * attended / total) / 10,
    canMiss: spare > 0 && target > 0 ? Math.floor(spare / target) : 0,
    mustAttend: spare >= 0 ? 0 : target >= 100 ? Infinity : Math.ceil(-spare / (100 - target))
  };
}

// ---- goals and money
export const goalPct = g => g.steps.length ? Math.round(100 * g.steps.filter(s => s.done).length / g.steps.length) : g.pct || 0;
const sum = list => Math.round(list.reduce((n, m) => n + m.amount, 0) * 100) / 100;
export function monthMoney(money, month) {
  const list = money.filter(m => m.date.startsWith(month));
  const out = list.filter(m => !m.income);
  return {
    list: list.sort((a, b) => b.date.localeCompare(a.date)),
    spent: sum(out), income: sum(list.filter(m => m.income)),
    byCategory: CATEGORIES.map(c => ({ name: c, amount: sum(out.filter(m => m.cat === c)) })).filter(c => c.amount).sort((a, b) => b.amount - a.amount)
  };
}
export const shiftMonth = (month, n) => { const [y, m] = month.split('-').map(Number); return day(new Date(y, m - 1 + n, 1)).slice(0, 7); };
export function perDayLeft(budget, spent, today) {
  const d = toDate(today);
  const left = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate() - d.getDate() + 1;
  return { left: budget - spent, days: left, perDay: Math.max(0, Math.floor((budget - spent) / left)) };
}
export const focusOn = (sessions, s) => sessions.filter(x => x.date === s).reduce((n, x) => n + x.min, 0);

// ---- weekly review
export function review(data, start, today) {
  const end = addDays(start, 6);
  const inWeek = s => s && s >= start && s <= end;
  let planned = 0, kept = 0;
  for (const h of data.habits) for (let s = start; s <= end && s <= today; s = addDays(s, 1)) {
    if (s < (h.created || start) && !h.days.includes(s)) continue;
    if (h.days.includes(s)) { planned++; kept++; } else if (plannedOn(h, s) && s < today) planned++;
  }
  const moods = data.journal.filter(j => inWeek(j.date) && j.mood).map(j => j.mood);
  return {
    start, end,
    done: data.tasks.filter(t => t.done && inWeek(t.doneOn)).length,
    focus: data.sessions.filter(s => inWeek(s.date)).reduce((n, s) => n + s.min, 0),
    spent: sum(data.money.filter(m => !m.income && inWeek(m.date))),
    habits: planned ? Math.round(100 * kept / planned) : null,
    mood: moods.length ? Math.round(10 * moods.reduce((a, b) => a + b, 0) / moods.length) / 10 : null
  };
}

// ---- calendar file, so the phone's own calendar does the reminding
export function calendarFile(items, stamp = new Date()) {
  const esc = s => s.replace(/[\\;,]/g, c => '\\' + c).replace(/\r?\n/g, '\\n');
  const fold = line => { const out = []; let cur = '', size = 0; for (const c of line) { const n = new TextEncoder().encode(c).length; if (size + n > 74) { out.push(cur); cur = ' '; size = 1; } cur += c; size += n; } out.push(cur); return out.join('\r\n'); };
  const rule = { daily: 'FREQ=DAILY', weekdays: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR', weekly: 'FREQ=WEEKLY', monthly: 'FREQ=MONTHLY' };
  const now = stamp.toISOString().replace(/[-:]|\.\d+/g, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//LifeOS//EN'];
  for (const t of items) {
    const d = t.date.replace(/-/g, '');
    lines.push('BEGIN:VEVENT', `UID:${t.id}@lifeos`, `DTSTAMP:${now}`);
    if (t.time) lines.push(`DTSTART:${d}T${t.time.replace(':', '')}00`, 'DURATION:PT30M');
    else lines.push(`DTSTART;VALUE=DATE:${d}`);
    if (t.repeat) lines.push('RRULE:' + rule[t.repeat]);
    lines.push('SUMMARY:' + esc(t.text), 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(t.text), t.time ? 'TRIGGER:-PT15M' : 'TRIGGER:-PT12H', 'END:VALARM', 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
