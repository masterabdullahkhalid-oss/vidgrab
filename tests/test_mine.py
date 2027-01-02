"""/my-tiktok/: reads invented data files, shows right answers, and lets nothing out."""
import io, json, re, struct, zipfile, zlib
import pytest

SECRET = 'SECRETWORD'
EVIL = '<img src=x onerror=window.hacked=1>'
OWN = [{'Date': '2026-03-0%d 10:00:00' % (i + 1), 'Link': 'https://www.tiktokv.com/share/video/70000000000000000%02d/' % i} for i in range(3)]


def old_shape():
    return {
        'Profile': {'Profile Information': {'ProfileMap': {'userName': 'my.name', 'emailAddress': SECRET, 'telephoneNumber': SECRET}}},
        'Activity': {
            'Follower List': {'FansList': [{'Date': '2026-01-02 03:04:05', 'UserName': n} for n in ('ann', 'bob', EVIL, '=cmd')]},
            'Following List': {'Following': [{'Date': '2026-01-02 03:04:05', 'UserName': n} for n in ('ann', 'zoe', 'yan')]},
            'Like List': {'ItemFavoriteList': [{'date': '2026-02-0%d 10:00:00' % (i + 1), 'link': 'https://www.tiktokv.com/share/video/71000000000000000%02d/' % i} for i in range(5)] + [{'date': '2026-02-09 10:00:00', 'link': 'javascript:alert(1)'}]},
            'Favorite Videos': {'FavoriteVideoList': None},
            'Video Browsing History': {'VideoList': [{'Date': '2026-05-01 10:00:%02d' % s, 'Link': 'x'} for s in (0, 30)] + [{'Date': '2026-05-01 12:00:00', 'Link': 'x'}]},
            'Login History': {'LoginHistoryList': [{'IP': SECRET}]}, 'Search History': {'SearchList': [{'SearchTerm': SECRET}]}},
        'Direct Messages': {'Chat History': {'ChatHistory': {SECRET: [{'Content': SECRET, 'Following': [{'UserName': SECRET}]}]}}},
        'Video': {'Videos': {'VideoList': OWN}},
        'Comment': {'Comments': {'CommentsList': [{'date': '2026-05-01 10:00:00', 'comment': SECRET}]}}}


def new_shape():
    o = old_shape()
    a = o['Activity']
    return {'Profile And Settings': {**o['Profile'], 'Follower': a['Follower List'], 'Following': a['Following List']},
            'Your Activity': {'Watch History': a['Video Browsing History'], 'Login History': a['Login History']},
            'Likes and Favorites': {'Like List': a['Like List'], 'Favorite Videos': a['Favorite Videos']},
            'Post': {'Posts': o['Video']['Videos']}, 'Comment': o['Comment'], 'Direct Message': o['Direct Messages']}


def zipped(data, name='user_data_tiktok.json', way=zipfile.ZIP_DEFLATED):
    b = io.BytesIO()
    with zipfile.ZipFile(b, 'w', way) as z:
        z.writestr('readme.html', 'x')
        z.writestr(name, data)
    return b.getvalue()


@pytest.fixture
def mine(site, chrome):
    made = []

    def go(path='my-tiktok/', **options):
        c = chrome.new_context(**{'viewport': {'width': 360, 'height': 740}, 'service_workers': 'block', 'timezone_id': 'UTC', 'accept_downloads': True, **options})
        made.append(c)
        page = c.new_page()
        page.out, page.problems = [], []
        page.on('request', lambda r: page.out.append(r.url) if r.url.startswith('http') and not r.url.startswith(site) else None)
        page.on('pageerror', lambda e: page.problems.append(str(e)))
        page.on('console', lambda m: page.problems.append(m.text) if m.type == 'error' else None)
        page.goto(site + path)
        return page
    yield go
    for c in made:
        c.close()


def give(page, data, name='user_data_tiktok.json'):
    raw = data if isinstance(data, bytes) else json.dumps(data).encode()
    page.set_input_files('#file', {'name': name, 'mimeType': 'application/octet-stream', 'buffer': raw})


def counts(page):
    return [int(x) for x in page.locator('.mpick b').all_inner_texts()]


def tab(page, name):
    page.locator('.mtabs button', has_text=page.evaluate(f"JSON.parse(document.getElementById('words').textContent).{name}")).click()


@pytest.mark.parametrize('data', [old_shape(), new_shape(), zipped(json.dumps(old_shape())), zipped(json.dumps(new_shape()), way=zipfile.ZIP_STORED)], ids=['old', 'new', 'zip', 'stored'])
def test_who_does_not_follow_back(mine, data):
    page = mine()
    give(page, data, 'data.zip' if isinstance(data, bytes) else 'data.json')
    page.wait_for_selector('.mlist')
    assert counts(page) == [2, 3, 1]
    assert page.locator('.mlist bdi').all_inner_texts() == ['@zoe', '@yan']
    page.locator('.mpick button').nth(1).click()
    assert EVIL in page.locator('.mlist').inner_text()  # shown as plain text
    page.fill('input[type=search]', '@BO')
    assert page.locator('.mlist bdi').all_inner_texts() == ['@bob']
    assert page.evaluate('window.hacked') is None
    assert not page.out and not page.problems, (page.out, page.problems)


def test_private_parts_are_never_kept(mine):
    page = mine()
    give(page, old_shape())
    page.wait_for_selector('.mlist')
    for t in ('people', 'library', 'backup', 'year'):
        tab(page, t)
        assert SECRET not in page.content()
    assert SECRET not in json.dumps(page.evaluate('MyData.pick(%s)' % json.dumps(old_shape())))
    assert page.evaluate('localStorage.length') == 0


def test_page_cannot_send_anything(mine, site):
    page = mine()
    assert page.evaluate("fetch('https://example.com/').then(() => 'out', () => 'blocked')") == 'blocked'
    assert page.evaluate("new Promise(r => { const i = new Image(); i.onload = () => r('out'); i.onerror = () => r('blocked'); i.src = 'https://example.com/a.png'; })") == 'blocked'
    assert not page.locator('iframe, .ad, ins').count()


def test_library_filters_and_csv(mine):
    page = mine()
    give(page, old_shape())
    page.wait_for_selector('.mlist')
    tab(page, 'library')
    assert counts(page) == [6, 0]
    assert not page.locator('a[href^="javascript"]').count()
    page.locator('input[type=date]').nth(0).fill('2026-02-02')
    page.locator('input[type=date]').nth(1).fill('2026-02-04')
    assert page.locator('.mlist li').count() == 3
    with page.expect_download() as d:
        page.locator('.mbody .saves button').first.click()
    assert len(open(d.value.path(), encoding='utf-8-sig').read().strip().split('\n')) == 4


def test_csv_cannot_run_formulas(mine):
    assert mine().evaluate("MyData.csv([['=1+1', '-2', 'a\"b']])") == '\ufeff"\'=1+1","\'-2","a""b"'


def test_backup_hands_links_to_the_100_link_tool(mine):
    many = old_shape()
    many['Video']['Videos']['VideoList'] = [{'Date': '2026-03-01 10:00:00', 'Link': f'https://www.tiktokv.com/share/video/{7000000000000000000 + i}/'} for i in range(130)]
    page = mine()
    give(page, many)
    page.wait_for_selector('.mlist')
    tab(page, 'backup')
    links = page.locator('.mbody a.save')
    assert links.count() == 2
    with page.context.expect_page() as p:
        links.nth(1).click()
    home = p.value
    home.wait_for_function("document.querySelectorAll('.card').length === 30")
    assert '@my.name/video/' in home.locator('textarea').input_value()
    assert 'my-tiktok' not in home.url and '#' not in home.url


def test_direct_addresses_are_offered_as_links(mine):
    d = old_shape()
    d['Video']['Videos']['VideoList'] = [{'Date': '2026-03-01 10:00:00', 'Link': 'https://v16m.tiktokcdn.com/abc/?x=1'}, {'Date': '2026-03-01 10:00:00', 'Link': 'https://evil.example/a'}]
    page = mine()
    give(page, d)
    page.wait_for_selector('.mlist')
    tab(page, 'backup')
    assert page.locator('.mlist a').count() == 1


def test_list_for_next_time_is_a_file(mine, tmp_path):
    page = mine()
    give(page, old_shape())
    page.wait_for_selector('.mlist')
    with page.expect_download() as d:
        page.locator('.mbody .saves').last.locator('button').nth(1).click()
    kept = tmp_path / 'list.json'
    d.value.save_as(kept)
    later = old_shape()
    later['Activity']['Follower List']['FansList'] = [{'Date': '2026-01-02 03:04:05', 'UserName': n} for n in ('Ann', 'new.one')]
    for older in (kept.read_bytes(), json.dumps(old_shape()).encode(), zipped(json.dumps(new_shape()))):
        give(page, later)
        page.wait_for_selector('#pick:enabled')
        page.wait_for_selector('.mpick button:nth-child(4)', state='detached')
        page.set_input_files('#older', {'name': 'older', 'mimeType': 'application/octet-stream', 'buffer': older})
        page.wait_for_selector('.mpick button:nth-child(5)')
        assert counts(page) == [3, 1, 2, 1, 1]
        assert '@bob' in page.locator('.mlist').inner_text()
    page.click('#wipe')
    assert page.evaluate('localStorage.length') == 0 and not page.locator('.mlist').count()


def test_private_bytes_are_stepped_over(mine):
    """Messages, logins and contact data are not even turned into text."""
    page = mine()
    page.evaluate("""() => { window.read = ''; const d = TextDecoder.prototype.decode, p = JSON.parse;
        TextDecoder.prototype.decode = function (...a) { const s = d.apply(this, a); window.read += s; return s; };
        JSON.parse = function (s, ...a) { window.read += s; return p.call(this, s, ...a); }; }""")
    for shape in (old_shape(), new_shape()):
        page.evaluate("document.getElementById('out').replaceChildren()")
        give(page, zipped(json.dumps(shape)), 'a.zip')
        page.wait_for_selector('.mlist')
    told = page.evaluate('window.read')
    assert 'zoe' in told and SECRET not in told


def test_light_and_dark_button(mine):
    page = mine()
    seen = []
    for _ in range(2):
        page.click('#theme')
        seen.append(page.evaluate('document.documentElement.dataset.theme'))
    assert seen == ['dark', 'light']


def test_year_numbers_and_picture(mine):
    page = mine()
    y = page.evaluate('MyData.pick(%s).then(d => MyData.year(d, 2026))' % json.dumps(old_shape()))
    assert (y['history'], y['likes'], y['favs'], y['posts'], y['top']) == (3, 6, 0, 3, 4)
    assert abs(y['hours'] - 70 / 3600) < 1e-6  # 30 seconds, and twice 20
    give(page, old_shape())
    page.wait_for_selector('.mlist')
    tab(page, 'year')
    with page.expect_download() as d:
        page.locator('.mbody .saves button').first.click()
    raw = open(d.value.path(), 'rb').read()
    assert struct.unpack('>II', raw[16:24]) == (1080, 1920) and len(raw) > 20000


def bomb():
    """A ZIP that says 1 KB and holds 400 MB."""
    c = zlib.compressobj(9, zlib.DEFLATED, -15)
    packed = b''.join(c.compress(b' ' * 10_000_000) for _ in range(40)) + c.flush()
    name = b'a.json'
    local = struct.pack('<IHHHHHIIIHH', 0x04034b50, 20, 0, 8, 0, 0, 0, len(packed), 1000, len(name), 0) + name + packed
    central = struct.pack('<IHHHHHHIIIHHHHHII', 0x02014b50, 20, 20, 0, 8, 0, 0, 0, len(packed), 1000, len(name), 0, 0, 0, 0, 0, 0) + name
    return local + central + struct.pack('<IHHHHIIH', 0x06054b50, 0, 0, 1, 1, len(central), len(local), 0)


@pytest.mark.parametrize('data,name,said', [
    (b'hello', 'a.json', 'kind'), (b'', 'a.json', 'kind'), (b'PK\x03\x04broken', 'a.zip', 'kind'), (b'{"Following": [{"UserName": "a"} {"UserName": "b"}]}', 'a.json', 'kind'), (b'{"Following": [', 'a.json', 'kind'), (b'{"Activity": {"Follower List": {"FansList": [{"Date"', 'a.json', 'kind'), (b'Date: 2026', 'Following.txt', 'txt'),
    (zipped('x', 'Following.txt'), 'a.zip', 'txt'), ({'a': 1}, 'a.json', 'none'), ([1, 2], 'a.json', 'none'), ('bomb', 'a.zip', 'big')], ids=str)
def test_wrong_files_are_explained(mine, data, name, said):
    page = mine()
    give(page, bomb() if data == 'bomb' else data, name)
    page.wait_for_function("t => document.getElementById('said').textContent === JSON.parse(document.getElementById('words').textContent)[t]", arg=said, timeout=30000)
    assert page.locator('#pick').is_enabled()
    assert not page.problems, page.problems


def test_large_file_does_not_freeze_the_page(mine):
    row = '{"Date":"2026-%02d-02 03:04:05","Link":"https://www.tiktokv.com/share/video/7000000000000000001/"}'
    talk = '{"Content":"hello \\"you\\" "},' * 1000
    big = ('{"Direct Message":{"ChatHistory":[' + talk * 1000 + '{}]},"Your Activity":{"Watch History":{"VideoList":[' + ','.join(row % (1 + i % 12) for i in range(200000)) + ']}},"Following":[{"UserName":"zoe"}]}').encode()
    page = mine()
    page.evaluate("() => { window.long = 0; new PerformanceObserver(l => { for (const e of l.getEntries()) window.long = Math.max(window.long, e.duration); }).observe({ entryTypes: ['longtask'] }); }")
    give(page, zipped(big), 'a.zip')
    page.wait_for_selector('.mlist', timeout=30000)
    tab(page, 'year')
    page.wait_for_timeout(100)
    assert page.evaluate('window.long') < 700  # a slow test machine included; about a tenth of it on a desk computer
    assert not page.problems


def test_half_a_file_says_what_is_missing(mine):
    page = mine()
    give(page, {'Activity': {'Follower List': {'FansList': [{'Date': '', 'UserName': 'ann'}]}}})
    page.wait_for_selector('.mlist')
    assert 'Following' in page.locator('.mbody .bad').inner_text()
    for t in ('library', 'backup', 'year'):
        tab(page, t)
    assert not page.problems


def test_reminder(mine):
    page = mine('ur/my-tiktok/')
    with page.expect_download() as d:
        page.click('#remind')
    raw = open(d.value.path(), 'rb').read()
    assert raw.startswith(b'BEGIN:VCALENDAR\r\n') and raw.endswith(b'END:VCALENDAR\r\n')
    assert all(len(x) <= 75 for x in raw.split(b'\r\n'))
    assert 'vidgrabweb.com/ur/my-tiktok/' in raw.decode().replace('\r\n ', '')


@pytest.mark.parametrize('path', ['my-tiktok/', 'ur/my-tiktok/', 'ar/my-tiktok/', 'ru/my-tiktok/', 'es/my-tiktok/', 'hi/my-tiktok/', 'id/my-tiktok/', 'pt/my-tiktok/', 'tr/my-tiktok/', 'roman-urdu/my-tiktok/'])
def test_every_language_fits_and_is_accessible(mine, path):
    from conftest import ROOT
    page = mine(path, bypass_csp=True, reduced_motion='reduce')
    page.click('#demo')
    page.wait_for_selector('.mlist')
    page.evaluate((ROOT / 'tests/tools/axe-4.14.1.min.js').read_text(encoding='utf-8'))
    for look in ('light', 'dark'):
        page.evaluate("d => { document.documentElement.dataset.theme = d; }", look)
        for t in ('people', 'library', 'backup', 'year'):
            tab(page, t)
            assert page.evaluate('document.documentElement.scrollWidth') <= 360, t
            found = page.evaluate("axe.run('main',{runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}).then(r=>r.violations.map(v=>v.id+': '+v.nodes.slice(0,3).map(n=>n.target).join(' | ')))")
            assert not found, (look, t, found)
