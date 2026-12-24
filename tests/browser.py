"""Clicks through LifeOS in a real browser. Run: python3 tests/browser.py (needs playwright and Chrome)."""
import http.server, json, os, threading, functools, sys
from playwright.sync_api import sync_playwright, expect
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=root))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_port}/'
errors = []
def data(pg): return json.loads(pg.evaluate("localStorage.getItem('lifeos-v2')") or '{}')
def add(pg, line):
    pg.get_by_label('Add anything').fill(line); pg.keyboard.press('Enter')
def new(b, when='2026-12-24T10:00:00+05:30', hold=False, **k):
    cx = b.new_context(timezone_id='Asia/Kolkata', viewport={'width': 375, 'height': 780}, **k); pg = cx.new_page()
    pg.on('pageerror', lambda e: errors.append(str(e))); pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    if when: pg.clock.install(time=when)
    if hold: pg.clock.pause_at(when.replace(':00+', ':01+'))
    return cx, pg
def test_quick_add(b):
    cx, pg = new(b); pg.goto(URL)
    pg.get_by_label('Add anything').press_sequentially('நாளைக்கு 5 மணிக்கு DBMS assignment')
    expect(pg.locator('.says p')).to_have_text('DBMS assignment, Tomorrow, 5 pm'); pg.keyboard.press('Enter')
    t = data(pg)['tasks'][0]; assert (t['date'], t['time']) == ('2026-12-25', '17:00')
    assert pg.evaluate("document.activeElement.dataset.k") == 'quick', 'focus stays for the next line'
    add(pg, 'tea 20 rs'); m = data(pg)['money'][0]; assert (m['amount'], m['cat']) == (20, 'Food')
    add(pg, '<img src=x onerror=alert(1)>'); expect(pg.locator('main img')).to_have_count(0)
    pg.get_by_label('Add anything').fill('buy 2 pens tomorrow'); pg.get_by_role('button', name='Habit').click(); pg.locator('.quick button.main').click()
    assert data(pg)['habits'][0]['text'] == 'buy 2 pens tomorrow'
    pg.get_by_label('Add anything').fill('lunch'); pg.get_by_role('button', name='Expense').click(); pg.locator('.quick button.main').click()
    pg.get_by_label('Amount (₹)').fill('80'); pg.get_by_role('button', name='Save').click(); assert data(pg)['money'][1]['amount'] == 80
    pg.reload(); assert len(data(pg)['tasks']) == 2; cx.close()
def test_repeat_undo(b):
    cx, pg = new(b); pg.goto(URL + '#tasks'); add(pg, 'every day water plants')
    pg.get_by_role('checkbox', name='water plants').click(); d = data(pg)['tasks']; assert [x['date'] for x in d] == ['2026-12-25', '2026-12-24'] and d[1]['done']
    pg.get_by_role('button', name='Undo').click(); d = data(pg)['tasks']; assert len(d) == 1 and not d[0]['done']
    pg.get_by_role('button', name='Edit water plants').click(); pg.get_by_label('Date').fill(''); pg.get_by_role('button', name='Save').click()
    expect(pg.locator('.problem')).to_contain_text('Choose a date'); pg.get_by_role('button', name='Cancel').click()
    pg.get_by_role('button', name='Edit water plants').click(); pg.get_by_role('button', name='Delete').click(); assert data(pg)['tasks'] == []
    pg.get_by_role('button', name='Undo').click(); assert len(data(pg)['tasks']) == 1; cx.close()
def test_midnight(b):
    cx, pg = new(b, '2026-12-24T23:59:00+05:30'); pg.goto(URL); add(pg, 'late work today'); expect(pg.locator('h1')).to_have_text('24 December')
    pg.clock.run_for(90000); expect(pg.locator('h1')).to_have_text('25 December'); expect(pg.locator('mark')).to_have_text('Late'); cx.close()
def test_old_version(b):
    cx, pg = new(b); pg.goto(URL); pg.evaluate("""localStorage.setItem('lifeos-v1', JSON.stringify({tasks:[{text:'From before',date:'2026-12-01'}],habits:[],goals:[{text:'CGPA',pct:40}],money:[],journal:[]}))"""); pg.reload()
    pg.goto(URL + '#tasks'); expect(pg.get_by_text('From before')).to_be_visible(); expect(pg.locator('mark')).to_have_count(0); cx.close()
def test_timer(b):
    cx, pg = new(b, hold=True); pg.goto(URL + '#study'); pg.get_by_role('button', name='Start studying').click(); pg.clock.run_for(60000); expect(pg.locator('#clock')).to_have_text('24:00')
    pg.get_by_role('button', name='Pause').click(); pg.clock.run_for(300000); expect(pg.locator('#clock')).to_have_text('24:00'); pg.get_by_role('button', name='Continue').click()
    pg.reload(); expect(pg.locator('#clock')).to_have_text('24:00'); pg.clock.run_for(24 * 60000 + 1000)
    s = data(pg)['sessions']; assert len(s) == 1 and s[0]['min'] == 25, s
    pg.get_by_role('button', name='Start studying').click(); pg.clock.run_for(10 * 60000 + 500); pg.get_by_role('button', name='Stop and save').click(); assert [x['min'] for x in data(pg)['sessions']] == [25, 10]; cx.close()
def test_study_goals_habits(b):
    cx, pg = new(b); pg.goto(URL + '#study'); pg.get_by_role('button', name='Add subject').click(); pg.get_by_role('textbox', name='Subject').fill('DBMS'); pg.get_by_label('Classes attended').fill('31'); pg.get_by_label('Classes held so far').fill('30'); pg.get_by_role('button', name='Save').click()
    expect(pg.locator('.problem')).to_contain_text('cannot be more'); pg.get_by_label('Classes held so far').fill('41'); pg.get_by_role('button', name='Save').click(); expect(pg.locator('.subject')).to_contain_text('Do not miss the next class')
    pg.get_by_role('button', name='Missed, DBMS').click(); expect(pg.locator('.subject')).to_contain_text('Attend the next 2 classes')
    pg.goto(URL + '#goals'); pg.get_by_role('button', name='New goal').click(); pg.get_by_label('Goal', exact=True).fill('Portfolio'); pg.get_by_role('button', name='Save').click()
    for s in ('One', 'Two'): pg.get_by_label('New step for Portfolio').fill(s); pg.keyboard.press('Enter')
    pg.get_by_role('checkbox', name='One').click(); expect(pg.locator('.goal')).to_contain_text('50%')
    pg.goto(URL + '#habits'); pg.get_by_role('button', name='New habit').click(); pg.get_by_label('Habit', exact=True).fill('Read'); pg.get_by_role('button', name='Save').click()
    for n in ('Yesterday', 'Today'): pg.get_by_role('button', name=f'{n}, Read').click()
    expect(pg.locator('.figures')).to_contain_text('2 days'); cx.close()
def test_backup(b):
    cx, pg = new(b, accept_downloads=True); pg.goto(URL); pg.get_by_role('button', name='Show sample data').click(); before = data(pg); pg.goto(URL + '#settings')
    with pg.expect_download() as d: pg.get_by_role('button', name='Save a backup').click()
    path = d.value.path(); pg.get_by_role('button', name='Delete everything').click(); pg.locator('dialog').get_by_role('button', name='Delete everything').click(); assert data(pg)['tasks'] == []
    pg.locator('input[type=file]').set_input_files({'name': 'x.json', 'mimeType': 'application/json', 'buffer': b'{"hello":1}'}); expect(pg.get_by_role('alert')).to_contain_text('not a LifeOS backup')
    pg.locator('input[type=file]').set_input_files({'name': 'b.json', 'mimeType': 'application/json', 'buffer': open(path, 'rb').read()}); expect(pg.get_by_text('sample data')).to_be_visible(); assert data(pg) == before
    with pg.expect_download() as d: pg.get_by_role('button', name='dates to the calendar').click()
    assert 'BEGIN:VCALENDAR' in open(d.value.path()).read(); cx.close()
def test_two_tabs_offline(b):
    cx, pg = new(b, None); pg.goto(URL); pg.evaluate('navigator.serviceWorker.ready.then(()=>1)'); two = cx.new_page(); two.goto(URL); add(pg, 'seen in both'); expect(two.get_by_text('seen in both')).to_be_visible()
    pg.reload(); cx.set_offline(True); pg.goto(URL + '?x=1#tasks'); expect(pg.get_by_text('seen in both')).to_be_visible(); cx.close()
def test_every_page_fits(b):
    for w in (320, 375, 768, 1280):
        cx, pg = new(b); pg.set_viewport_size({'width': w, 'height': 800}); pg.goto(URL); pg.get_by_role('button', name='Show sample data').click()
        for k in 'today tasks study money habits goals journal review settings'.split():
            pg.goto(URL + '#' + k); over = pg.evaluate('document.documentElement.scrollWidth-innerWidth'); assert over <= 0, (w, k, over)
        if w < 800: pg.get_by_role('button', name='More').click(); pg.locator('dialog').get_by_role('link', name='Journal').click(); expect(pg.locator('h1')).to_have_text('Journal')
        cx.close()
def test_blocked_storage(b):
    cx, pg = new(b); pg.add_init_script("Storage.prototype.setItem=()=>{throw new Error('full')}"); pg.goto(URL); add(pg, 'x'); expect(pg.get_by_role('alert')).to_contain_text('not saving'); cx.close()
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--no-sandbox']); bad = 0
    for name, f in list(globals().items()):
        if name.startswith('test_'):
            errors.clear()
            try: f(b); assert not errors, errors; print('ok  ', name)
            except Exception as e: bad += 1; print('FAIL', name, str(e)[:700])
    sys.exit(bad)
