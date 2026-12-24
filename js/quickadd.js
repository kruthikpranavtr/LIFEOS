// Turns one typed line into a task, expense, habit or journal note.
// Understands English, Tanglish and Tamil: "naalaiku 5 maniku DBMS assignment", "நாளைக்கு 5 மணிக்கு", "tea 20 rs".
import { day, clock, addDays, weekday, isDay } from './core.js';

const words = (list, flags = 'iu') => new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])(?:${list})(?![\\p{L}\\p{M}\\p{N}])`, flags);
const TODAY = words("today|tonight|innaiku|innaikku|inaiku|innaki|indru|இன்று|இன்னைக்கு|இன்னிக்கு");
const AFTER = words("day after tomorrow|naalai ?marunaal|naala(?:iku|nniku|naiku)? kazhichu|naalanaiku|நாளை மறுநாள்|நாளைக்கு மறுநாள்|நாளன்னைக்கு");
const TOMORROW = words("tomorrow|tmrw|tmr|naalaiku|naalaikku|nalaiku|nalaikku|naalaki|naalai|நாளைக்கு|நாளை");
const WEEK = [
  "sunday|gnayiru|nyayiru|gnayitru ?kizhamai|ஞாயிற்றுக்கிழமை|ஞாயிறு", "monday|thingal|thingat ?kizhamai|திங்கட்கிழமை|திங்கள்",
  "tuesday|sevvai|செவ்வாய்க்கிழமை|செவ்வாய்", "wednesday|budhan|pudhan|புதன்கிழமை|புதன்", "thursday|viyazhan|viyalan|வியாழக்கிழமை|வியாழன்",
  "friday|velli|வெள்ளிக்கிழமை|வெள்ளி", "saturday|sani|சனிக்கிழமை|சனி"];
const SHORT = ['sun', 'mon', 'tue|tues', 'wed', 'thu|thur|thurs', 'fri', 'sat'];
const MON = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
const monthNo = s => ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf(s.slice(0, 3).toLowerCase()) + 1;
const MORNING = words("in the morning|morning|kaalaila|kalaila|kaalai|காலையில்|காலைல|காலை");
const EVENING = words("in the (?:evening|afternoon)|evening|afternoon|saayangalam|sayangalam|saayandhiram|sayandhiram|madhiyam|mathiyam|மாலையில்|மாலை|சாயங்காலம்|மதியம்");
const NIGHT = words("at night|night|raathiri|rathiri|raatri|இரவு|ராத்திரி|நைட்");
const HOUR = "maniku|manikku|manikki|mani|மணிக்கு|மணி|o'?clock";
const INCOME = words("got|received|income|salary|stipend|earned|credited|varavu|vandhuchu|வரவு|வந்துச்சு|சம்பளம்");
const SPENT = words("spent|paid|bought|selavu|selavachu|vaanginen|செலவு|வாங்கினேன்");
const CATS = [
  ['Food', "tea|coffee|lunch|dinner|breakfast|snacks?|food|meals?|juice|biryani|briyani|parotta|dosa|idli|hotel|canteen|mess|saapadu|sapadu|tiffin|டீ|காபி|சாப்பாடு|டிபன்|பிரியாணி"],
  ['Travel', "bus|petrol|diesel|auto|train|cab|uber|ola|rapido|ticket|parking|பஸ்|பெட்ரோல்|ஆட்டோ"],
  ['Study', "books?|xerox|print(?:out)?s?|pens?|notebook|fees?|exam|course|புத்தகம்|பீஸ்"],
  ['Phone', "recharge|mobile|wifi|internet|data pack|ரீசார்ஜ்"], ['Fun', "movie|cinema|game|cricket|turf|gift|party|படம்"]];

export const guessCategory = s => (CATS.find(([, w]) => words(w).test(s)) || ['Other'])[0];

export function parse(input, now = new Date()) {
  let text = ' ' + input.replace(/\s+/g, ' ').trim() + ' ';
  const today = day(now);
  const take = re => { const m = text.match(re); if (m) text = text.slice(0, m.index) + ' ' + text.slice(m.index + m[0].length); return m; };
  const tidy = () => {
    let s = text.replace(/\s+/g, ' ').trim(), old;
    do { old = s; s = s.replace(/^(?:remind me(?: to)?|on|at|by|to)(?=\s)/i, '').replace(/\s(?:on|at|by|for|from|in|every)$/i, '').replace(/^[\s,.:;-]+|[\s,:;-]+$/g, ''); } while (s !== old);
    return s;
  };

  const kind = take(/^\s*(habit|note|journal|goal)\s*:\s*/i);
  if (kind) { const k = kind[1].toLowerCase(); return { type: k === 'note' ? 'journal' : k, text: tidy(), date: today }; }

  // ---- money. "Pay 500 rs fees tomorrow" is still to be done, so it stays a task.
  const NUM = '(\\d[\\d,]*(?:\\.\\d{1,2})?)';
  const before = text;
  let cash = take(new RegExp(`(?:₹|(?<![\\p{L}])rs\\.?)\\s*${NUM}`, 'iu')) || take(new RegExp(`(?<![\\d.:/-])${NUM}\\s*(?:rs|rupees?|rubai|roobai|ruba|ரூபாய்|ரூபா|ரூ|₹)(?![\\p{L}\\p{M}])`, 'iu'));
  if (!cash && (SPENT.test(text) || words('income|salary|stipend|varavu').test(text))) cash = take(new RegExp(`(?<![\\d.:/-])${NUM}(?![\\d:/-]|\\s*(?:am|pm|${HOUR}))`, 'iu'));
  const amount = cash ? Number(cash[1].replace(/,/g, '')) : 0;
  if (cash && amount > 0) {
    const income = !SPENT.test(text) && INCOME.test(text);
    let date = today;
    if (take(words("yesterday|nethu|nethiku|நேற்று|நேத்து"))) date = addDays(today, -1);
    const future = TOMORROW.test(text) || AFTER.test(text) || WEEK.some(w => words(w).test(text)) || words('pay|kattanum|கட்டணும்').test(text);
    if (!future) {
      take(TODAY); take(SPENT); take(words('got|received|earned|credited|varavu|vandhuchu|வந்துச்சு|வரவு'));
      const name = tidy().replace(/^(?:for|from)\s+/i, '');
      return { type: 'money', text: name || (income ? 'Income' : 'Expense'), amount, income, cat: income ? 'Other' : guessCategory(name), date };
    }
  }
  text = before;

  const out = { type: 'task', text: '', date: null, time: null, priority: 0, repeat: null };
  if (take(words('urgent|mukkiyam|romba mukkiyam|important|முக்கியம்|அவசரம்')) || take(/\s!{2,}(?=\s)/)) out.priority = 2;
  else if (take(/\s!(?=\s)/)) out.priority = 1;

  // ---- repeat
  let wd = null;
  const weekdayIn = prefix => { for (let i = 0; i < 7; i++) if (take(words(`${prefix}(?:${WEEK[i]}${prefix ? '|' + SHORT[i] : ''})s?`))) return i; return null; };
  if (take(words("every ?day|daily|dhinamum|thinamum|dinamum|தினமும்|தினம்"))) out.repeat = 'daily';
  else if (take(words('every weekday|weekdays'))) out.repeat = 'weekdays';
  else if (take(words('every month|monthly|maasam maasam|மாதம்தோறும்'))) out.repeat = 'monthly';
  else if ((wd = weekdayIn('(?:every|each|ovvoru|ஒவ்வொரு) ')) !== null) out.repeat = 'weekly';
  else if (take(words('every week|weekly|vaaram vaaram|வாராவாரம்'))) out.repeat = 'weekly';

  // ---- date
  let m;
  if (take(AFTER)) out.date = addDays(today, 2);
  else if (take(TOMORROW)) out.date = addDays(today, 1);
  else if ((m = text.match(/(?<!\p{L})tonight(?!\p{L})/iu)) || TODAY.test(text)) { take(TODAY); out.date = today; if (m) text += ' night '; }
  else if ((m = take(/(?<!\p{L})in (\d{1,3}) days?(?!\p{L})/iu)) || (m = take(/(?<!\d)(\d{1,3}) (?:naal|naalla|naal la|நாளில்|நாள்ல)(?![\p{L}\p{M}])/iu))) out.date = addDays(today, Number(m[1]));
  else if (take(words('next week|adutha vaaram|அடுத்த வாரம்'))) out.date = addDays(today, 7);
  else {
    const year = now.getFullYear();
    const pick = (d, mo, y) => {
      const mk = yy => `${yy}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      if (y) { const s = mk(y < 100 ? 2000 + y : y); return isDay(s) ? s : null; }
      const s = mk(year); if (isDay(s) && s >= today) return s;
      return isDay(mk(year + 1)) ? mk(year + 1) : null;
    };
    const tries = [
      [new RegExp(`(?<![\\d:.])(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MON})(?:\\s+(\\d{4}))?(?!\\p{L})`, 'iu'), x => pick(+x[1], monthNo(x[2]), +x[3])],
      [new RegExp(`(?<!\\p{L})(${MON})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?(?![\\p{L}\\d:])`, 'iu'), x => pick(+x[2], monthNo(x[1]), +x[3])],
      [/(?<![\d/-])(\d{4})-(\d{2})-(\d{2})(?![\d/-])/, x => pick(+x[3], +x[2], +x[1])],
      [/(?<![\d/-])(\d{1,2})[/-](\d{1,2})(?:[/-](\d{4}|\d{2}))?(?![\d/-])/, x => pick(+x[1], +x[2], +x[3])]];
    for (const [re, f] of tries) { const x = text.match(re); const s = x && f(x); if (s) { take(re); out.date = s; break; } }
    if (!out.date && wd === null) { wd = weekdayIn('(?:on|next|this|adutha|indha|அடுத்த) '); if (wd === null) wd = weekdayIn(''); }
  }
  if (wd !== null && !out.date) { const ahead = (wd - weekday(today) + 7) % 7; out.date = addDays(today, ahead || (out.repeat ? 0 : 7)); }

  // ---- time
  let h = null, min = 0, half = null;
  if ((m = take(/(?<![\d.:/-])(\d{1,2})[:.](\d{2})\s*(am|pm)(?!\p{L})/iu)) || (m = take(/(?<![\d.:/-])(\d{1,2})()\s*(am|pm)(?!\p{L})/iu))) { h = +m[1]; min = +m[2] || 0; half = m[3].toLowerCase(); }
  else if ((m = take(new RegExp(`(?<![\\d.:/-])(\\d{1,2})(?:[:.](\\d{2}))?\\s*(?:${HOUR})(?![\\p{L}\\p{M}])`, 'iu'))) || (m = take(/(?<![\d.:/-])(\d{1,2}):(\d{2})(?![\d:])/)) || (m = take(/(?<!\p{L})at (\d{1,2})()(?![\p{L}\d:./%-]| ?%)/iu))) { h = +m[1]; min = +m[2] || 0; }
  else if ((m = text.match(new RegExp(`(${MORNING.source}|${EVENING.source}|${NIGHT.source}) (\\d{1,2})(?![\\d\\p{L}:./%-])(?= $|\\s)`, 'iu')))) { h = +m[2]; text = text.replace(m[0], m[1] + ' '); }
  if (h !== null) {
    if (half) { if (h < 1 || h > 12) h = null; else h = h % 12 + (half === 'pm' ? 12 : 0); }
    else if (h <= 12) {
      if (take(MORNING)) h %= 12;
      else if (take(EVENING)) h = h % 12 + 12;
      else if (take(NIGHT)) { if (h === 12) { h = 23; min = 59; } else if (h >= 6) h += 12; }
      else if (h >= 1 && h <= 6) h += 12; // "5 maniku" alone means the evening
    }
    if (h !== null && h < 24 && min < 60) {
      out.time = `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
      if (!out.date) out.date = out.time > clock(now) ? today : addDays(today, 1);
    }
  } else take(/ night $/);
  if (out.repeat && !out.date) out.date = today;
  if (out.repeat === 'weekdays') while ([0, 6].includes(weekday(out.date))) out.date = addDays(out.date, 1);
  out.text = tidy() || input.trim();
  return out;
}
