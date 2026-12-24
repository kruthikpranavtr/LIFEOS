// Small page helpers. All user text goes in as text, never as HTML.
export function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else if (k === 'value' || k === 'checked' || k === 'selected') e[k] = v;
    else if (k === 'style') for (const [p, x] of Object.entries(v)) e.style.setProperty(p, x);
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat(9).filter(x => x !== null && x !== undefined && x !== false));
  return e;
}
const PATHS = {
  today: 'M3 16h18M5 16v-3M9 16v-5M13 16v-3M17 16v-5M12 4v4', tasks: 'M4 7l2 2 3-4M4 16l2 2 3-4M13 8h7M13 17h7', habits: 'M4 4h4v4H4zM10 4h4v4h-4zM16 4h4v4h-4zM4 10h4v4H4zM10 10h4v4h-4zM4 16h4v4H4z',
  study: 'M12 6c-2-1.5-5-2-8-2v14c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2zM12 6v14', money: 'M7 4h10M7 8.5h10M8 4c7 0 7 9 0 9l7 7', goals: 'M5 21V4M5 5h12l-2.5 4L17 13H5', journal: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3',
  review: 'M4 20h16M6 20v-6M11 20V8M16 20v-9', settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5', more: 'M5 12h.01M12 12h.01M19 12h.01', plus: 'M12 5v14M5 12h14', remove: 'M6 6l12 12M18 6L6 18',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', check: 'M5 12.5l4.5 4.5L19 7', left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', repeat: 'M4 11a7 7 0 0112-4l2 2M18 5v4h-4M20 13a7 7 0 01-12 4l-2-2M6 19v-4h4'
};
export function icon(name) {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'icon'); p.setAttribute('d', PATHS[name]); s.append(p); return s;
}
export const iconButton = (name, label, onclick, key) => h('button', { type: 'button', class: 'icon-btn', 'aria-label': label, title: label, onclick, 'data-k': key }, icon(name));
export const empty = (text, ...more) => h('div', { class: 'empty' }, h('p', {}, text), ...more);
export const section = (title, side, ...kids) => h('section', {}, h('div', { class: 'sec-head' }, h('h2', {}, title), side || null), ...kids);

// One form dialog for every "add" and "edit".
export function ask(title, fields, save, { button = 'Save', remove } = {}) {
  const d = h('dialog', { class: 'sheet', 'aria-label': title });
  const inputs = {};
  const rows = fields.filter(Boolean).map(f => {
    const attrs = { name: f.name, id: 'f-' + f.name, required: f.required, placeholder: f.placeholder, min: f.min, max: f.max, step: f.step, maxlength: f.max === undefined && (!f.type || f.type === 'text') ? 200 : null, inputmode: f.type === 'number' ? 'decimal' : null };
    if (f.type === 'days') {
      const box = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((n, i) => { const v = (i + 1) % 7; return h('label', { class: 'pick' }, h('input', { type: 'checkbox', value: String(v), checked: !f.value.length || f.value.includes(v) }), h('span', {}, n)); });
      inputs[f.name] = { get value() { return box.filter(b => b.firstChild.checked).map(b => Number(b.firstChild.value)); } };
      return h('fieldset', {}, h('legend', {}, f.label), h('div', { class: 'picks' }, box));
    }
    let el;
    if (f.type === 'select') el = h('select', attrs, Object.entries(f.options).map(([v, t]) => h('option', { value: v, selected: v === String(f.value ?? '') }, t)));
    else if (f.type === 'textarea') el = h('textarea', { ...attrs, rows: 5, value: f.value ?? '' });
    else el = h('input', { ...attrs, type: f.type || 'text', value: f.value ?? '', autocomplete: 'off' });
    inputs[f.name] = el;
    return h('div', { class: 'field' }, h('label', { for: attrs.id }, f.label), el, f.hint ? h('small', {}, f.hint) : null);
  });
  const problem = h('p', { class: 'problem', role: 'alert' });
  d.append(h('form', {
    onsubmit: e => {
      e.preventDefault();
      const out = {};
      for (const k in inputs) out[k] = typeof inputs[k].value === 'string' ? inputs[k].value.trim() : inputs[k].value;
      const wrong = fields.filter(Boolean).find(f => f.required && !out[f.name]);
      const message = wrong ? `Fill in "${wrong.label}".` : save(out);
      if (typeof message === 'string') { problem.textContent = message; return; }
      d.close();
    }
  }, h('h2', {}, title), rows, problem,
    h('div', { class: 'row end' }, remove ? h('button', { type: 'button', class: 'quiet push', onclick: () => { d.close(); remove(); } }, 'Delete') : null,
      h('button', { type: 'button', class: 'quiet', onclick: () => d.close() }, 'Cancel'), h('button', { class: 'main' }, button))));
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
  if (matchMedia('(hover: none)').matches) d.querySelector('h2').scrollIntoView(); else d.querySelector('input,textarea,select')?.focus();
  return d;
}
export function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type })), a = h('a', { href: url, download: name });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
}
