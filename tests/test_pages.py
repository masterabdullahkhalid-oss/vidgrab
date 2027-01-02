"""Every kind of page: accessibility, width, size, unknown hosts, keyboard, offline, service down, dates."""
import gzip, json, re
from pathlib import Path
import pytest
from conftest import LINK, ROOT

AXE = (ROOT / 'tests/tools/axe-4.14.1.min.js').read_text(encoding='utf-8')
PAGES = ['', 'ur/', 'apps/', 'credits.html', 'mp3/', 'guide/tiktok-video-to-text/', 'my-tiktok/', 'ur/my-tiktok/']
# Who a page may talk to by itself, before anybody presses anything.
HOSTS = {'gc.zgo.at', 'kmtech.goatcounter.com', 'pagead2.googlesyndication.com', 'www.cloudflare.com'}
CATALOG = {'raw.githubusercontent.com', 'cdn.jsdelivr.net', 'api.github.com'}  # the list of apps, only on the apps page
# gzip -9 sizes of V=54 (the live version before stage 1); a page or script may grow by 15 KB in all, not more.
V54 = {'index.html': 23657, 'ur/index.html': 23650, 'app.js': 18677, 'sources.js': 0, 'apps/index.html': 26068, 'apps/apps.js': 4314}


@pytest.fixture
def visit(site, chrome):
    made = []

    def go(path='', outside=None, **options):
        c = chrome.new_context(**{'viewport': {'width': 360, 'height': 740}, 'service_workers': 'block', **options})
        made.append(c)
        page = c.new_page()
        page.hosts, page.problems = set(), []
        page.on('pageerror', lambda e: page.problems.append(str(e)))
        page.on('request', lambda r: page.hosts.add(r.url.split('/')[2]) if r.url.startswith('http') else None)
        c.route(lambda u: not u.startswith(site), outside or (lambda r: r.abort()))
        page.goto(site + path)
        return page
    yield go
    for c in made:
        c.close()


@pytest.mark.parametrize('look', ['light', 'dark'])
@pytest.mark.parametrize('path', PAGES)
def test_page_is_open_to_all(visit, site, path, look):
    page = visit(path, color_scheme=look, reduced_motion='reduce', bypass_csp=True)
    page.wait_for_timeout(300)
    assert page.evaluate('document.documentElement.scrollWidth') <= 360
    page.evaluate(AXE)
    found = page.evaluate("axe.run({runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}).then(r=>r.violations.map(v=>v.id+': '+v.nodes.slice(0,3).map(n=>n.target).join(' | ')))")
    assert not found, found
    assert page.hosts - {site.split('/')[2]} <= HOSTS | (CATALOG if path == 'apps/' else set())
    assert not page.problems, page.problems


def test_names_match_what_is_seen(visit):
    # With motion allowed: without it the Pause button of /apps/ is not there.
    page = visit('apps/', bypass_csp=True)
    page.wait_for_selector('.pz', state='visible')
    page.evaluate(AXE)
    found = page.evaluate("axe.run({runOnly:{type:'rule',values:['label-content-name-mismatch']}}).then(r=>r.violations.flatMap(v=>v.nodes.map(n=>v.id+': '+n.target)))")
    assert not found, found


@pytest.mark.parametrize('name', V54)
def test_size_budget(name):
    now = len(gzip.compress((ROOT / name).read_bytes().replace(b'\r\n', b'\n'), 9))
    assert now <= V54[name] + 15 * 1024 * (.5 if name in ('index.html', 'app.js') else 1)


def test_keyboard_only(find):
    page = find()
    page.locator('.extra button', has_text=page.evaluate('T.words')).first.focus()
    page.keyboard.press('Enter')
    page.wait_for_selector('.words select')
    boxes = page.locator('.words button, .words select')
    for i in range(boxes.count()):
        assert boxes.nth(i).evaluate('b => b.offsetHeight') >= 44
    page.locator('.words select').first.focus()
    page.keyboard.press('Tab')
    page.keyboard.press('Tab')
    assert page.evaluate("document.activeElement === document.querySelector('.words button')")


@pytest.mark.parametrize('path,look', [('', 'light'), ('', 'dark'), ('ur/', 'light')])
def test_open_panels_are_accessible(find, path, look):
    page = find(path=path)
    page.emulate_media(color_scheme=look, reduced_motion='reduce')
    page.evaluate("d => { document.documentElement.dataset.theme = d; }", look)
    for name, wait in (('words', '#wifi:not([hidden])'), ('wstatus', '.status .saves button')):
        page.locator('.extra button', has_text=page.evaluate('T.' + name)).first.click()
        page.wait_for_selector(wait)
    assert '66 MB' in page.locator('#wifi').inner_text()
    page.locator('.words select').nth(1).select_option('base')
    page.wait_for_function("document.querySelector('#wifi').textContent.includes('102')")
    page.wait_for_timeout(600)
    assert page.evaluate('document.documentElement.scrollWidth') <= 360
    page.evaluate(AXE)
    found = page.evaluate("axe.run('.main',{runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}).then(r=>r.violations.map(v=>v.id+': '+v.nodes.slice(0,3).map(n=>n.target).join(' | ')))")
    assert not found, found


def test_service_down_is_said(visit):
    page = visit('index.html')
    page.fill('textarea', LINK)
    page.click('#go')
    page.wait_for_function('document.body.innerText.includes(T.err_net) || document.body.innerText.includes(T.wdown) || document.body.innerText.includes(T.err_busy) || document.body.innerText.includes(T.err_fail)', timeout=40000)
    assert page.locator('#go').is_enabled()


def test_opens_offline_after_a_visit(visit):
    page = visit('index.html', service_workers='allow')
    page.set_default_timeout(10000)
    # The page registers it on https only, so here we do it ourselves.
    page.evaluate("navigator.serviceWorker.register('/sw.js').then(() => navigator.serviceWorker.ready).then(() => 1)")
    page.reload()
    page.wait_for_function("caches.match(location.href).then(r => !!r)")
    page.context.set_offline(True)
    page.reload()
    assert page.locator('#go').is_visible()


def test_sitemap_dates_match_the_pages():
    known = json.loads((ROOT / 'page_dates.json').read_text(encoding='utf-8'))
    rows = re.findall(r'<loc>https://vidgrabweb\.com/(.*?)</loc><lastmod>(.*?)</lastmod>', (ROOT / 'sitemap.xml').read_text(encoding='utf-8'))
    assert len(rows) > 200
    for path, day in rows:
        file = path + 'index.html' if path.endswith('/') or not path else path
        assert (ROOT / file).exists() and known[file][1] == day


def test_credits_name_everything_in_vendor():
    text = (ROOT / 'credits.html').read_text(encoding='utf-8')
    for d in (ROOT / 'vendor').iterdir():
        if d.is_dir():
            assert f'vendor/{d.name}/LICENSE' in text, d.name


def test_vendor_files_are_untouched():
    import hashlib
    for row in (ROOT / 'vendor/SHA256SUMS').read_text().split('\n'):
        if row.strip():
            want, name = row.split(' *')
            assert hashlib.sha256((ROOT / 'vendor' / name.strip()).read_bytes()).hexdigest() == want
