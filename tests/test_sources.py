"""The lookup service: dead, slow, busy, back again, and what sources.json may and may not do."""
import json, time
import pytest

POST = {'id': '7', 'title': 'Found', 'duration': 20, 'size': 9999, 'play': 'https://files.tiktokcdn.com/v.mp4', 'cover': '', 'author': {'unique_id': 'tester', 'nickname': 'Tester'}}
HEAD = {'access-control-allow-origin': '*'}


@pytest.fixture
def service(site, chrome):
    made = []

    def go(mode, config=None, clock=False, path='index.html'):
        c = chrome.new_context(viewport={'width': 360, 'height': 740}, service_workers='block')
        made.append(c)
        page = c.new_page()
        if clock:
            page.clock.install()
        page.mode, page.asked = mode, []

        def outside(r):
            u = r.request.url
            if 'sources.json' in u and config is not None:
                return r.fulfill(body=config, content_type='application/json')
            if u.startswith(site):
                return r.continue_()
            if 'tikwm.com/api' in u:
                page.asked.append(u)
                how = page.mode(u) if callable(page.mode) else page.mode
                if how == 'hang':
                    return None
                if how == '500':
                    return r.fulfill(status=500, headers=HEAD, body='no')
                body = {'private': {'code': -1, 'msg': 'Url parsing is failed!'}, 'limit': {'code': -1, 'msg': 'Free Api Limit: 1 request/second.'}, 'ok': {'code': 0, 'data': POST}}[how]
                return r.fulfill(headers=HEAD, content_type='application/json', body=json.dumps(body))
            return r.abort()
        c.route('**/*', outside)
        page.goto(site + path)
        return page
    yield go
    for c in made:
        c.close()


def links(page, n):
    page.fill('textarea', '\n'.join(f'https://www.tiktok.com/@tester/video/{7000000000000000000 + i}' for i in range(n)))
    page.click('#go')


@pytest.mark.parametrize('path', ['index.html', 'ur/index.html'])
def test_dead_service_is_known_in_12_seconds(service, path):
    page, start = service('hang', path=path), time.time()
    links(page, 10)
    page.wait_for_selector('.card.failed', timeout=12500)
    assert page.evaluate('T.wdown') in page.locator('.card').first.inner_text()
    assert page.evaluate('T.wsaveapp') in page.locator('.card').first.inner_text()
    page.wait_for_function("document.querySelectorAll('.card.failed').length === 10", timeout=4000)
    assert time.time() - start < 15
    assert len(page.asked) == 2  # the other nine links did not bother the service
    assert page.evaluate('document.documentElement.scrollWidth') <= 360


def test_private_is_an_answer(service):
    page = service('private')
    links(page, 3)
    page.wait_for_function("document.querySelectorAll('.card.failed').length === 3", timeout=15000)
    assert page.evaluate('T.err_fail') in page.locator('.card').first.inner_text()
    assert len(page.asked) == 3  # no second try, no rest


def test_first_address_dead_second_answers(service):
    page = service(lambda u: 'hang' if '//www.' in u else 'ok')
    links(page, 2)
    page.wait_for_function("document.querySelectorAll('.card .saves').length === 2", timeout=9000)
    assert '//www.' not in page.asked[-1]  # the good address goes first from now on


def test_slow_limit_is_waited_out(service):
    seen = []
    page = service(lambda u: seen.append(u) or ('limit' if len(seen) < 3 else 'ok'))
    links(page, 1)
    page.wait_for_selector('.card .saves', timeout=15000)


def test_comes_back_by_itself_and_offers_the_rest(service):
    page = service('500', clock=True)
    links(page, 3)
    page.wait_for_function("document.querySelectorAll('.card.failed').length === 3", timeout=15000)
    page.mode = 'ok'
    page.clock.fast_forward(182000)
    page.wait_for_selector('.tryall', timeout=10000)
    assert page.locator('.card .saves').count() == 1
    page.click('.tryall')
    page.wait_for_function("document.querySelectorAll('.card .saves').length === 3", timeout=10000)
    assert not page.locator('.tryall').count()


def test_own_press_is_allowed_while_resting(service):
    page = service('500')
    links(page, 1)
    page.wait_for_selector('.card.failed', timeout=12000)
    page.mode = 'ok'
    page.click('.card .again')
    page.wait_for_selector('.card .saves', timeout=8000)


@pytest.mark.parametrize('config', ['not json', '{}', '{"sources":[{"name":"https://evil.example/","on":true}]}', '{"sources":[{"name":"second","on":true}]}', '{"sources":[{"name":"toString","on":true}]}'])
def test_bad_config_means_tikwm(service, config):
    page = service('ok', config)
    links(page, 1)
    page.wait_for_selector('.card .saves', timeout=9000)
    assert all('tikwm.com' in u for u in page.asked)


def test_nothing_is_too_big_for_the_backup_host():
    from conftest import ROOT
    import subprocess
    names = subprocess.run(['git', 'ls-files'], cwd=ROOT, capture_output=True, text=True).stdout.split('\n')
    assert not [n for n in names if n and (ROOT / n).exists() and (ROOT / n).stat().st_size > 25 * 1024 * 1024]
