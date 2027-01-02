"""WhatsApp status parts: lengths, first picture, sound in step, no quality lost, and every way back when it cannot copy."""
import json, re, shutil, subprocess
import pytest

FF = ['ffmpeg', '-hide_banner', '-nostdin', '-y']
# A white bar and a beep together at every whole second, so sound and picture can be compared.
FLASH = "drawbox=x=0:y=0:w=iw:h=ih/6:c=black:t=fill,drawbox=x=0:y=0:w=iw:h=ih/6:c=white:t=fill:enable='lt(mod(t+0.001,1),0.1)'"
BEEP = "aevalsrc='0.5*sin(2*PI*1000*t)*lt(mod(t,1),0.1)':s=44100"


@pytest.fixture(scope='session')
def made(tmp_path_factory):
    folder = tmp_path_factory.mktemp('media')

    def go(name, size='360x640', long=40, gop=200, sound=True):
        out = folder / (name + '.mp4')
        if not out.exists():
            subprocess.run(FF + ['-v', 'error', '-f', 'lavfi', '-i', f'testsrc2=s={size}:r=25:d={long},{FLASH}'] + (['-f', 'lavfi', '-i', f'{BEEP}:d={long}', '-c:a', 'aac'] if sound else [])
                           + ['-c:v', 'libx264', '-preset', 'veryfast', '-g', str(gop), '-sc_threshold', '0', '-bf', '2', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', str(out)], check=True)
        return out
    return go


CUT = '''async ([each, which]) => {
  await helper('status.js');
  const blob = await (await fetch('https://files.tiktokcdn.com/v.mp4')).blob(), v = document.createElement('video');
  v.src = URL.createObjectURL(blob);
  const long = await new Promise(ok => { v.onloadedmetadata = () => ok(v.duration); });
  const cuts = await statusCuts(blob, each, long), slow = slowPart;
  window.slowly = 0; slowPart = (...a) => { slowly++; return slow(...a); };
  const out = await statusPart(blob, cuts[which], cuts[which + 1], () => {});
  const text = await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.readAsDataURL(out); });
  return { cuts, long, slowly, text };
}'''


def cut(page, each, which, to):
    import base64
    got = page.evaluate(CUT, [each, which])
    to.write_bytes(base64.b64decode(got['text']))
    return got


def facts(f):
    p = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'stream=codec_name,codec_type,start_time,duration:format=duration', '-of', 'json', str(f)], capture_output=True, text=True, check=True)
    d = json.loads(p.stdout)
    return {s['codec_type']: s for s in d['streams']}, float(d['format']['duration'])


def filtered(f, *args):
    return subprocess.run(FF + ['-i', str(f), *args, '-f', 'null', '-'], capture_output=True, text=True).stderr


def in_step(f):
    flash = [float(x) for x in re.findall(r'black_end:([\d.]+)', filtered(f, '-t', '4', '-an', '-vf', 'crop=iw/4:ih/12:0:ih/24,blackdetect=d=0.05:pix_th=0.3'))]
    beep = [float(x) for x in re.findall(r'silence_end: ([\d.]+)', filtered(f, '-t', '4', '-vn', '-af', 'silencedetect=n=-30dB:d=0.2'))]
    pairs = list(zip(flash, beep))[:3]
    return len(pairs) == 3 and all(abs(a - b) < .06 for a, b in pairs), pairs


def same(f, source, start):
    """Likeness of the first five seconds to the source: inf means not one bit of the picture changed."""
    t = subprocess.run(FF + ['-t', '5', '-i', str(f), '-ss', f'{start}', '-t', '5', '-i', str(source), '-lavfi', '[0:v]setpts=N/25/TB[a];[1:v]setpts=N/25/TB[b];[a][b]psnr=shortest=1', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return float(re.search(r'average:([\d.]+|inf)', t)[1])


@pytest.mark.parametrize('name,size,sound', [('tall', '360x640', True), ('wide', '640x360', False)])
def test_copies_at_key_frames_without_loss(find, made, tmp_path, name, size, sound):
    source = made(name, size, sound=sound)
    page, f = find(media=source), tmp_path / 'part.mp4'
    got = cut(page, 20, 1, f)
    a, z = got['cuts'][1:3]
    assert all(0 < y - x <= 20.25 for x, y in zip(got['cuts'], got['cuts'][1:]))
    assert [round(c, 1) for c in got['cuts'][:3]] == [0, 16, 32]  # key frames, every 8 seconds
    assert got['slowly'] == 0
    streams, long = facts(f)
    assert abs(long - (z - a)) < .1
    assert streams['video']['codec_name'] == 'h264' and float(streams['video']['start_time']) < .05
    assert ('audio' in streams) == sound
    assert same(f, source, a) == float('inf')
    if sound:
        ok, seen = in_step(f)
        assert ok, seen
    assert not page.problems, page.problems


@pytest.mark.parametrize('aac', [True, False])
def test_cuts_exactly_where_no_key_frame_helps(find, made, tmp_path, aac):
    source = made('onekey', long=24, gop=9999)
    page, f = find(media=source), tmp_path / 'part.mp4'
    if not aac:  # as in Chrome on Linux
        page.evaluate('delete window.AudioEncoder')
    got = cut(page, 10, 1, f)
    assert got['cuts'][:3] == [0, 10, 20] and got['slowly'] == 0
    assert abs(facts(f)[1] - 10) < .1
    assert same(f, source, 10) > 25
    ok, seen = in_step(f)
    assert ok, seen


def test_old_way_when_the_cutter_cannot_load(find, made, tmp_path):
    page, f = find(media=made('short', long=8)), tmp_path / 'part.mp4'
    page.context.route('**/vendor/mediabunny*/**', lambda r: r.abort())
    got = cut(page, 4, 1, f)
    assert got['cuts'] == [0, 4, pytest.approx(got['long'])] and got['slowly'] == 1
    assert abs(facts(f)[1] - (got['long'] - 4)) < .1


def test_button_saves_a_part(find, made):
    page = find(media=made('tall'), caption='میری ویڈیو')
    page.locator('.extra button', has_text=page.evaluate('T.wstatus')).click()
    page.wait_for_selector('.status .saves button')
    page.locator('.status select').select_option('15')
    page.wait_for_function("document.querySelectorAll('.status .saves button').length > 2")
    with page.expect_download(timeout=20000) as d:
        page.locator('.status .saves button').nth(1).click()
    assert d.value.suggested_filename.endswith('-status-2.mp4')
    assert facts(d.value.path())[1] <= 15.25


def test_broken_video_says_so(find, tmp_path):
    bad = tmp_path / 'bad.mp4'
    bad.write_bytes(b'this is not a video' * 400)
    page = find(media=bad)
    page.locator('.extra button', has_text=page.evaluate('T.wstatus')).click()
    page.wait_for_function("document.body.innerText.includes(T.err_save)", timeout=15000)
    assert not page.locator('.status').count()


def test_exact_length_is_a_choice(find, made):
    page = find(media=made('tall'))
    page.locator('.extra button', has_text=page.evaluate('T.wstatus')).click()
    page.wait_for_selector('.status .saves button')
    assert page.evaluate('T.wshort') in page.locator('.status').inner_text()
    assert '0:00–0:24' in page.locator('.status .saves button').first.inner_text()
    page.locator('.status .exact').click()
    page.wait_for_function("document.querySelector('.status .saves button').textContent.includes('0:30')")
    assert not page.locator('#parthint').is_visible()
    with page.expect_download(timeout=40000) as d:
        page.locator('.status .saves button').nth(1).click()
    assert abs(facts(d.value.path())[1] - 10) < .1
