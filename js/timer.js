// Focus timer. Only the end time is stored, so it stays right after a reload or a sleeping phone.
import { S, change, load } from './store.js';
import { h, section } from './ui.js';
import { day } from './core.js';
let sound = null, chosen = null;
const face = text => { const [m, s] = text.split(':'); return [m, h('i', {}, ':'), s]; };
const show = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const left = t => t.left ?? t.end - Date.now();

function start(min, rest, subject) {
  try { sound = sound || new AudioContext(); sound.resume(); } catch (e) { /* no sound on this device */ }
  change(d => { d.timer = { end: Date.now() + min * 60000, min, rest, subject: subject || null, left: null }; });
}
function ring() {
  if (!sound || sound.state !== 'running') return;
  [0, 0.35, 0.7].forEach((at, i) => { const o = sound.createOscillator(), g = sound.createGain(); o.frequency.value = [523, 659, 784][i]; g.gain.setValueAtTime(0.2, sound.currentTime + at); g.gain.exponentialRampToValueAtTime(0.001, sound.currentTime + at + 0.3); o.connect(g).connect(sound.destination); o.start(sound.currentTime + at); o.stop(sound.currentTime + at + 0.32); });
}
const keep = (d, t, min, end) => { const id = 's' + Math.round(t.end); if (min >= 1 && !d.sessions.some(x => x.id === id)) d.sessions.push({ id, date: day(new Date(end)), min, subject: t.subject }); };
export function tick() {
  let t = S.data.timer;
  const c = document.querySelector('#clock');
  if (!t) { if (document.title !== 'LifeOS') document.title = 'LifeOS'; return; }
  if (t.left === null && t.end <= Date.now()) {
    load(); t = S.data.timer; // another open tab may have finished it already
    if (!t || t.left !== null || t.end > Date.now()) { dispatchEvent(new Event('repaint')); return; }
    change(d => { d.timer = null; if (!t.rest) keep(d, t, t.min, t.end); }, t.rest ? 'Rest is over' : `${t.min} minutes of study saved`);
    ring(); return;
  }
  const text = show(left(t));
  if (c && c.textContent !== text) c.replaceChildren(...face(text));
  document.title = `${text} ${t.rest ? 'rest' : 'focus'} - LifeOS`;
}
export function timerCard() {
  const t = S.data.timer, s = S.data.settings, subs = S.data.subjects;
  if (chosen && !subs.some(x => x.id === chosen)) chosen = null;
  const stop = () => change(d => { const q = d.timer; if (q && !q.rest) keep(d, q, Math.floor(q.min - left(q) / 60000), Date.now()); d.timer = null; });
  const name = t && subs.find(x => x.id === t.subject)?.text;
  return section('Focus timer', null, h('div', { class: 'timer' },
    h('p', { class: 'clock', id: 'clock', role: 'timer' }, face(show(t ? left(t) : s.focus * 60000))),
    h('p', { class: 'muted' }, t ? (t.rest ? 'Rest' : name || 'Study') + (t.left !== null ? ', paused' : '') : `${s.focus} minutes of study, then ${s.rest} of rest`),
    !t && subs.length ? h('label', { class: 'field' }, h('span', {}, 'Subject'), h('select', { 'data-k': 'timer-s', onchange: e => { chosen = e.target.value || null; } }, h('option', { value: '' }, 'Any'), subs.map(x => h('option', { value: x.id, selected: x.id === chosen }, x.text)))) : null,
    h('div', { class: 'row' }, t ? [
      h('button', { type: 'button', class: 'main', 'data-k': 'timer-go', onclick: () => change(d => { const q = d.timer; if (q.left === null) q.left = Math.max(1000, q.end - Date.now()); else { q.end = Date.now() + q.left; q.left = null; } }) }, t.left === null ? 'Pause' : 'Continue'),
      h('button', { type: 'button', onclick: stop }, t.rest ? 'End rest' : 'Stop and save')] : [
      h('button', { type: 'button', class: 'main', 'data-k': 'timer-go', onclick: () => start(s.focus, false, chosen) }, 'Start studying'), h('button', { type: 'button', onclick: () => start(s.rest, true) }, 'Rest')])));
}
