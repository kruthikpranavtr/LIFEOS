import { S, load, undo, onChange, replace, blank } from './store.js';
import { h, icon } from './ui.js';
import * as p from './pages.js';
import { quickBar } from './quickbar.js';
import { tick } from './timer.js';
import { day } from './core.js';

const PAGES = { today: ['Today', p.todayPage], tasks: ['Tasks', p.tasks], study: ['Study', p.study], money: ['Money', p.money], habits: ['Habits', p.habits], goals: ['Goals', p.goals], journal: ['Journal', p.journal], review: ['Review', p.reviewPage], settings: ['Settings', p.settings] };
const FRONT = ['today', 'tasks', 'study', 'money']; // the rest sit under More on a phone
const main = document.querySelector('main'), nav = document.querySelector('nav'), notes = document.querySelector('#notes');
const here = () => { const k = location.hash.slice(1); return PAGES[k] ? k : 'today'; };
let shown = null, date = day(), toastTimer;

function paint() {
  const page = here(), moved = page !== shown, key = document.activeElement?.dataset?.k, caret = document.activeElement?.selectionStart, open = [...main.querySelectorAll('details[open]')].length > 0;
  const theme = S.data.settings.theme;
  if (theme === 'system') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = theme;
  nav.replaceChildren(h('ul', {}, Object.entries(PAGES).map(([k, [name]]) => h('li', { class: FRONT.includes(k) ? null : 'back' }, h('a', { href: '#' + k, 'aria-current': k === page ? 'page' : null }, icon(k), h('span', {}, name)))),
    h('li', { class: 'more' }, h('button', { type: 'button', class: FRONT.includes(page) ? null : 'on', 'aria-haspopup': 'dialog', onclick: more }, icon('more'), h('span', {}, 'More')))));
  main.replaceChildren(...[
    S.problem ? h('p', { class: 'notice strong', role: 'alert' }, S.problem) : null,
    S.data.sample ? h('p', { class: 'notice' }, 'You are looking at sample data. ', h('button', { type: 'button', onclick: () => replace({ ...blank(), settings: { ...blank().settings, theme } }) }, 'Clear it and start mine')) : null,
    ...PAGES[page][1]()].flat(9).filter(Boolean));
  if (open) main.querySelector('details')?.setAttribute('open', '');
  if (moved) { shown = page; scrollTo(0, 0); }
  if (key) { const e = document.querySelector(`[data-k="${CSS.escape(key)}"]`); if (e) { e.focus({ preventScroll: true }); if (caret !== undefined && caret !== null) try { e.setSelectionRange(caret, caret); } catch (x) { /* not a text box */ } } }
  clearTimeout(toastTimer);
  if (S.undo) { notes.replaceChildren(h('span', {}, S.undo.text), h('button', { type: 'button', onclick: undo }, 'Undo')); notes.hidden = false; toastTimer = setTimeout(() => { notes.hidden = true; }, 7000); } else notes.hidden = true;
  tick();
}
function sheet(label, ...kids) {
  const d = h('dialog', { class: 'sheet', 'aria-label': label, onclick: e => { if (e.target === d) d.close(); } }, h('div', {}, kids));
  d.addEventListener('close', () => d.remove()); document.body.append(d); d.showModal(); return d;
}
function more() { const d = sheet('More pages', h('ul', { class: 'more-list' }, Object.entries(PAGES).filter(([k]) => !FRONT.includes(k)).map(([k, [name]]) => h('li', {}, h('a', { href: '#' + k, onclick: () => d.close() }, icon(k), name))))); }
function add() { const d = sheet('Add anything', h('h2', {}, 'Add anything'), quickBar(() => d.close())); d.querySelector('input').focus(); d.addEventListener('close', paint); }

document.querySelector('#add').addEventListener('click', add);
addEventListener('keydown', e => { if (e.key === 'n' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target.closest('input,textarea,select,dialog')) { e.preventDefault(); add(); } });
addEventListener('hashchange', () => { S.undo = null; paint(); main.querySelector('h1')?.focus({ preventScroll: true }); });
addEventListener('repaint', paint);
addEventListener('beforeinstallprompt', e => { e.preventDefault(); p.app.install = e; if (here() === 'settings') paint(); });
const newDay = () => { if (day() !== date) { date = day(); if (!document.querySelector('dialog[open]')) paint(); } p.moveNeedle(); };
document.addEventListener('visibilitychange', () => { if (!document.hidden) { newDay(); tick(); } });
setInterval(tick, 500); setInterval(newDay, 20000);
onChange(paint); load(); paint();
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
