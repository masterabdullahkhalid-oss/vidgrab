"""/studio/: the visitor's own video, edited in the browser. Every result is read back with ffprobe, and nothing leaves the page."""
import json, subprocess
from pathlib import Path
import pytest
from playwright.sync_api import expect

MEDIA = Path(__file__).resolve().parent / 'media'


def probe(f):
    p = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'stream=codec_type,codec_name,width,height:format=duration', '-of', 'json', str(f)], capture_output=True, text=True, check=True)
    d = json.loads(p.stdout)
    return {s['codec_type']: s for s in d['streams']}, float(d['format']['duration'])


@pytest.fixture
def studio(site, chrome, tmp_path):
    made = []

    def go(path='studio/', media='speech.mp4', **options):
        c = chrome.new_context(**{'viewport': {'width': 360, 'height': 740}, 'service_workers': 'block', 'accept_downloads': True, **options})
        made.append(c)
        page = c.new_page()
        page.out, page.problems = [], []
        page.on('request', lambda r: page.out.append(r.url) if r.url.startswith('http') and not r.url.startswith(site) else None)
        page.on('pageerror', lambda e: page.problems.append(str(e)))
        page.on('console', lambda m: page.problems.append(m.text) if m.type == 'error' else None)
        page.goto(site + path)
        if media:
            page.set_input_files('#file', str(MEDIA / media))
            page.wait_for_selector('#work:not([hidden])', timeout=20000)
        return page
    yield go
    for c in made:
        c.close()


def tool(page, name):
    page.locator('#tools button', has_text=name).first.click()


def saved(page, tmp_path, name, click='.panel .result ~ .saves .main1', wait=60000):
    """Waits for the result of a tool, presses Save, and gives the file."""
    page.wait_for_selector('.panel .result', timeout=wait)
    with page.expect_download() as d:
        page.click(click)
    out = tmp_path / name
    d.value.save_as(out)
    return out


def test_page_is_quiet(studio):
    page = studio(media=None)
    assert page.locator('h1').inner_text() == 'Studio'
    assert page.locator('#tools button').count() == 10
    assert page.locator('#tools button:not([disabled])').count() == 1   # only the text tool before a video is open
    assert page.out == [] and page.problems == []


def test_open_shows_facts_and_unlocks_tools(studio):
    page = studio()
    assert '·' in page.locator('#info').inner_text()
    assert page.locator('#tools button:not([disabled])').count() >= 8
    assert page.out == [] and page.problems == []


def test_bad_file_is_told(studio, tmp_path):
    (tmp_path / 'x.mp4').write_bytes(b'not a video at all')
    page = studio(media=None)
    page.set_input_files('#file', str(tmp_path / 'x.mp4'))
    expect(page.locator('#note')).not_to_be_empty()
    assert page.locator('#work').is_hidden() and 'MP4' in page.locator('#note').inner_text()


def test_trim_then_undo(studio, tmp_path):
    page = studio()
    tool(page, 'Trim')
    page.locator('.panel input[type=range]').nth(1).evaluate("r => { r.value = 3; r.dispatchEvent(new Event('input')); }")
    page.click('.panel .main1')
    out = saved(page, tmp_path, 't.mp4')
    s, long = probe(out)
    assert 2.5 < long < 3.6 and 'video' in s
    first = page.locator('#info').inner_text()
    page.click('.panel .result ~ .saves .save:not(.main1)')   # keep editing this result
    expect(page.locator('#undo')).to_be_enabled()
    assert page.locator('#info').inner_text() != first
    page.click('#undo')
    assert page.locator('#info').inner_text() == first and page.locator('#undo').is_disabled()


def test_mute_removes_the_sound_and_keeps_the_picture(studio, tmp_path):
    page = studio()
    tool(page, 'Remove sound')
    page.click('.panel .main1')
    s, _ = probe(saved(page, tmp_path, 'm.mp4'))
    assert 'audio' not in s and s['video']['codec_name'] == 'h264'


def test_sound_is_m4a_without_picture(studio, tmp_path):
    page = studio()
    tool(page, 'Save the sound')
    page.click('.panel .main1')
    s, long = probe(saved(page, tmp_path, 's.m4a'))
    assert 'video' not in s and s['audio']['codec_name'] == 'aac' and long > 3


@pytest.mark.parametrize('shape,size', [('9:16', (720, 1280)), ('1:1', (720, 720)), ('16:9', (1280, 720))])
def test_shape(studio, tmp_path, shape, size):
    page = studio()
    tool(page, 'Change shape')
    page.locator('.panel select').first.select_option(label=shape)
    page.click('.panel .main1')
    s, _ = probe(saved(page, tmp_path, 'sh.mp4'))
    assert (s['video']['width'], s['video']['height']) == size


def test_compress_fits_under_the_wanted_size(studio, tmp_path):
    page = studio()
    tool(page, 'Make smaller')
    page.fill('.panel input[type=number]', '1')
    page.click('.panel .main1')
    out = saved(page, tmp_path, 'c.mp4')
    assert out.stat().st_size <= 1048576 * 1.03 and probe(out)[1] > 3


def test_split_for_status_and_gif_use_the_open_video(studio, tmp_path):
    page = studio()
    tool(page, 'WhatsApp')
    page.wait_for_selector('.panel .saves .film')
    with page.expect_download() as d:
        page.locator('.panel .saves .film').first.click()
    out = tmp_path / 'p.mp4'; d.value.save_as(out)
    assert probe(out)[1] > 2
    tool(page, 'GIF')
    page.wait_for_selector('.panel .gifview')
    with page.expect_download() as d:
        page.click('.panel .main1')
    out = tmp_path / 'g.gif'; d.value.save_as(out)
    assert out.read_bytes()[:6] == b'GIF89a'


def test_ringtone_and_speech_panels_open(studio):
    page = studio()
    tool(page, 'Ringtone') if page.locator('#tools button', has_text='Ringtone').count() else page.locator('#tools button').nth(8).click()
    page.wait_for_selector('.panel canvas.wave')
    page.locator('#tools button').nth(6).click()
    page.wait_for_selector('.panel.words')
    assert page.problems == []


def test_stylish_text_in_six_styles_also_urdu(studio, tmp_path):
    page = studio(media=None)
    tool(page, 'Stylish text')
    for text in ['Hello 😀 VidGrab', 'اردو متن کے ساتھ 😀']:
        page.fill('.panel textarea', text)
        for i in range(6):
            page.locator('.panel .styles button').nth(i).click()
            h = page.evaluate("document.querySelector('canvas.textview').height")
            assert h > 100
        with page.expect_download() as d:
            page.click('.panel .main1')
        out = tmp_path / 'text.png'; d.value.save_as(out)
        assert out.read_bytes()[:4] == b'\x89PNG' and out.stat().st_size > 3000
    assert page.problems == []


def test_links_from_other_sites_are_refused_in_plain_words(studio):
    page = studio(media=None)
    page.evaluate("""() => { const d = new DataTransfer(); d.setData('text', 'https://www.instagram.com/reel/abc/'); document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true })); }""")
    assert 'not fetched' in page.locator('#note').inner_text()


def test_urdu_page_reads_right_to_left(studio):
    page = studio('ur/studio/', media=None)
    assert page.evaluate("document.documentElement.dir") == 'rtl' and page.locator('h1').inner_text() == 'اسٹوڈیو'


def test_a_saved_video_arrives_from_the_tool_page(studio, site):
    page = studio('', media=None)   # the home page, where IndexedDB is the same origin
    page.evaluate("""async () => {
      const blob = await (await fetch('tests/media/speech.mp4')).blob();
      const db = await new Promise((ok, no) => { const r = indexedDB.open('vg-studio', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => ok(r.result); r.onerror = no; });
      await new Promise(ok => { const t = db.transaction('f', 'readwrite'); t.objectStore('f').put({ blob, name: 'saved' }, 'in'); t.oncomplete = ok; });
      db.close();
    }""")
    page.problems.clear()   # the home page may ask for an icon that is not there when served from a folder
    page.goto(site + 'studio/#in')
    page.wait_for_selector('#work:not([hidden])', timeout=20000)
    assert page.locator('#info').inner_text().startswith('0:06') and '#in' not in page.url
    page.reload()
    assert page.locator('#work').is_hidden()   # taken out of storage: nothing is kept
    assert page.problems == [], page.problems
