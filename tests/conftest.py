"""Serves the site locally, answers for TikWM with our own small videos, and opens real Chrome."""
import functools, http.server, json, threading
from pathlib import Path
import pytest
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
MEDIA = ROOT / 'tests' / 'media'
LINK = 'https://www.tiktok.com/@tester/video/7000000000000000001'


class Quiet(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.mjs': 'text/javascript', '.js': 'text/javascript', '.wasm': 'application/wasm'}

    def log_message(self, *a):
        pass


@pytest.fixture(scope='session')
def site():
    s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=s.serve_forever, daemon=True).start()
    yield f'http://127.0.0.1:{s.server_port}/'
    s.shutdown()


@pytest.fixture(scope='session')
def chrome():
    with sync_playwright() as p:
        b = p.chromium.launch(channel='chrome')
        yield b
        b.close()


@pytest.fixture
def find(site, chrome):
    """find(media, caption, path) opens a page, pastes a link and returns the page with the result on it."""
    made = []

    def go(media='speech.mp4', caption='', path=''):
        c = chrome.new_context(viewport={'width': 360, 'height': 740}, service_workers='block')
        made.append(c)
        page = c.new_page()
        page.hosts = set()
        page.problems = []
        page.on('pageerror', lambda e: page.problems.append(str(e)))
        page.on('console', lambda m: page.problems.append(m.text) if 'Content Security Policy' in m.text else None)
        page.on('request', lambda r: page.hosts.add(r.url.split('/')[2]) if r.url.startswith('http') else None)

        def outside(route):
            url = route.request.url
            head = {'access-control-allow-origin': '*'}
            if 'tikwm.com/api' in url:
                data = {'id': '7000000000000000001', 'title': caption, 'duration': 20, 'size': (MEDIA / media).stat().st_size,
                        'play': 'https://files.tiktokcdn.com/v.mp4', 'cover': '', 'author': {'unique_id': 'tester', 'nickname': 'Tester'}}
                return route.fulfill(headers=head, content_type='application/json', body=json.dumps({'code': 0, 'data': data}))
            if 'v.mp4' in url:
                return route.fulfill(headers=head, content_type='video/mp4', body=(MEDIA / media).read_bytes())
            if url.startswith(site) or 'huggingface.co' in url or '.hf.co' in url:
                return route.continue_()
            return route.abort()

        c.route('**/*', outside)
        page.goto(site + path + 'index.html')
        page.fill('textarea', LINK)
        page.click('#go')
        page.wait_for_selector('.main .extra', timeout=20000)
        return page

    yield go
    for c in made:
        c.close()
