'use strict';
// The ringtone cutter: a wave picture, two sliders, and a WAV file. Loaded only when somebody opens it (from a saved post or from Studio).
let audio, playing;
function hush() { if (playing) { playing.onended = null; try { playing.stop(); } catch { /* already over */ } playing.done(); playing = null; } }

function wav(buf, from, to) {
  const rate = buf.sampleRate, ch = Math.min(2, buf.numberOfChannels), a = Math.floor(from * rate), n = Math.min(buf.length, Math.floor(to * rate)) - a;
  const v = new DataView(new ArrayBuffer(44 + n * ch * 2)), text = (p, s) => [...s].forEach((c, i) => v.setUint8(p + i, c.charCodeAt(0)));
  text(0, 'RIFF'); v.setUint32(4, 36 + n * ch * 2, true); text(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * ch * 2, true); v.setUint16(32, ch * 2, true); v.setUint16(34, 16, true); text(36, 'data'); v.setUint32(40, n * ch * 2, true);
  const data = [...Array(ch).keys()].map(i => buf.getChannelData(i)), up = rate * .01, down = Math.min(n / 4, rate * .4);
  for (let i = 0, p = 44; i < n; i++) {
    const soft = Math.min(1, i / up, (n - i) / down); // no click at the start, a short fade at the end
    for (const d of data) { v.setInt16(p, Math.max(-1, Math.min(1, d[a + i] * soft)) * 32767, true); p += 2; }
  }
  return new Blob([v.buffer], { type: 'audio/wav' });
}

function wave(c, buf, from, to) {
  const w = c.width = c.clientWidth * 2, h = c.height = c.clientHeight * 2, g = c.getContext('2d'), d = buf.getChannelData(0), bars = Math.floor(w / 10), step = Math.floor(d.length / bars), css = getComputedStyle(c);
  let top = .01;
  const peaks = Array.from({ length: bars }, (_, i) => { let m = 0; for (let k = i * step; k < (i + 1) * step; k += 16) m = Math.max(m, Math.abs(d[k])); top = Math.max(top, m); return m; });
  peaks.forEach((m, i) => {
    const t = i / bars * buf.duration, y = Math.max(4, m / top * h * .94);
    g.fillStyle = css.getPropertyValue(t >= from && t <= to ? '--red' : '--line');
    g.fillRect(i * 10, (h - y) / 2, 6, y);
  });
}

async function cutter(card, name, urls, again, b) {
  const main = card.querySelector('.main'), open = card.querySelector('.cutter');
  if (open) { hush(); open.remove(); b.setAttribute('aria-expanded', 'false'); return; }
  if (b.disabled) return;
  audio ||= new (window.AudioContext || window.webkitAudioContext)();
  b.disabled = true;
  const label = b.lastChild;
  let buf;
  try {
    const blob = await getBlob(urls, p => { label.textContent = T.cut + (p ? ` ${p}%` : '…'); }, again);
    buf = await audio.decodeAudioData(await blob.arrayBuffer());
  } catch { /* told below */ }
  b.disabled = false;
  label.textContent = T.cut;
  if (!buf) { say(T.err_net, true); return; }
  b.setAttribute('aria-expanded', 'true');
  const box = el('div', 'panel cutter'), c = el('canvas', 'wave'), end = Math.floor(buf.duration * 10) / 10;
  const slider = (text, value) => {
    const row = el('label', 'slide'), r = el('input'), o = el('output');
    r.type = 'range'; r.min = 0; r.max = end; r.step = .1; r.value = value;
    row.append(el('span', '', text), r, o);
    r.show = () => { o.textContent = clock(+r.value) + '.' + Math.round(r.value * 10) % 10; r.setAttribute('aria-valuetext', o.textContent); };
    return row;
  };
  const a = slider(T.from, 0), z = slider(T.to, Math.min(end, 29)), from = a.children[1], to = z.children[1], least = Math.min(1, end);
  const draw = () => { from.show(); to.show(); wave(c, buf, +from.value, +to.value); };
  from.addEventListener('input', () => { if (+from.value > to.value - least) from.value = to.value - least; hush(); draw(); });
  to.addEventListener('input', () => { if (+to.value < +from.value + least) to.value = +from.value + least; hush(); draw(); });
  const row = el('div', 'saves'), listen = el('button', 'save', '▶ ' + T.listen), keep = el('button', 'save main1', T.savecut);
  listen.type = keep.type = 'button';
  listen.addEventListener('click', async () => {
    if (playing?.box === box) { hush(); return; }
    hush();
    await audio.resume();
    const s = playing = audio.createBufferSource();
    s.box = box; s.buffer = buf; s.connect(audio.destination);
    s.done = () => { listen.textContent = '▶ ' + T.listen; };
    s.onended = hush;
    s.start(0, +from.value, to.value - from.value);
    listen.textContent = '■ ' + T.listen;
  });
  keep.addEventListener('click', () => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(wav(buf, +from.value, +to.value));
    link.download = name + '-ringtone.wav';
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    keep.textContent = T.savecut + ' ✓';
    say(T.saved);
    hearts(keep); remember(card); offerApp(card);
  });
  row.append(keep, listen);
  box.append(c, a, z, row);
  main.querySelector('.extra').after(box);
  draw();
}
