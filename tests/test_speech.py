"""The speech reader: right language, own library, run again without a second download."""
import pytest


def panel(page):
    page.locator('.extra button', has_text=page.evaluate('T.words')).first.click()
    page.wait_for_selector('.words select')
    return page.locator('.words')


@pytest.mark.parametrize('path,want', [('', 'en'), ('ur/', 'ur'), ('roman-urdu/', 'ur'), ('fil/', 'fil'), ('zh-tw/', 'zh-Hant')])
def test_page_language_is_offered_first(find, path, want):
    assert panel(find(path=path)).locator('select').first.input_value() == want


def test_codes_for_whisper(find):
    page = find()
    panel(page)
    assert page.evaluate("['fil','zh-Hant','ur-Latn','hi'].map(whisperCode)") == ['tl', 'zh', 'ur', 'hi']


def test_reads_again_in_another_language_without_download(find):
    page = find()
    box = panel(page)
    files = []
    page.on('request', lambda r: files.append(r.url) if 'v.mp4' in r.url or '.onnx' in r.url else None)
    go = box.locator('button').first
    go.click()
    page.wait_for_selector('.words .said', timeout=240000)
    first = box.locator('.said').inner_text()
    assert 'chicken' in first.lower()
    files.clear()
    box.locator('select').first.select_option('ur')
    go.click()
    page.wait_for_selector('.words .said[lang=ur]', timeout=120000)
    assert box.locator('.said').inner_text() != first
    assert not files
    assert not any('jsdelivr' in h for h in page.hosts)
    assert not page.problems, page.problems
