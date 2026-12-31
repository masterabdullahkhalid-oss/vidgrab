// What is said in a video, as text and subtitles. Everything runs in this browser: the video and
// the text are never sent anywhere. The speech reader (Whisper tiny, by OpenAI, run with
// Transformers.js) is downloaded once and then kept by the browser.
let speech;
function speechReader(note) {
  speech ||= (async () => {
    const { pipeline, env } = await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.1');
    env.allowLocalModels = false;
    const parts = {};
    return pipeline('automatic-speech-recognition', 'Xenova/whisper-tiny', {
      dtype: 'q8', device: 'wasm',
      progress_callback: p => {
        if (p.status !== 'progress' || !p.total) return;
        parts[p.file] = [p.loaded, p.total];
        const all = Object.values(parts), got = all.reduce((s, x) => s + x[0], 0), want = all.reduce((s, x) => s + x[1], 0);
        note(Math.min(99, Math.round(got / want * 100)));
      }
    });
  })();
  speech.catch(() => { speech = null; });
  return speech;
}

// Whisper listens at 16 000 samples a second, in one channel.
async function sixteenK(blob) {
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  let buf;
  try { buf = await ctx.decodeAudioData(await blob.arrayBuffer()); } finally { ctx.close(); }
  const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(buf.duration * 16000)), 16000);
  const src = off.createBufferSource();
  src.buffer = buf; src.connect(off.destination); src.start();
  return (await off.startRendering()).getChannelData(0);
}

const stamp = s => {
  const ms = Math.max(0, Math.round(s * 1000)), two = n => String(n).padStart(2, '0');
  return `${two(Math.floor(ms / 3600000))}:${two(Math.floor(ms / 60000) % 60)}:${two(Math.floor(ms / 1000) % 60)},${String(ms % 1000).padStart(3, '0')}`;
};
function srt(chunks, long) {
  return chunks.filter(c => c.text.trim()).map((c, i) => {
    const [a, z] = c.timestamp, end = z ?? Math.min(long, a + 5);
    return `${i + 1}\n${stamp(a)} --> ${stamp(end)}\n${c.text.trim()}\n`;
  }).join('\n');
}
function keepText(text, filename, b, label) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + text], { type: 'text/plain;charset=utf-8' }));
  a.download = filename;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  b.textContent = label + ' ✓';
  hearts(b); say(T.saved);
}

// The video again, with what is said written on it. Every frame is drawn from the video at its own time,
// so the words stay in step even on a slow phone.
// Three looks for the words on the video. Each is drawn the same way; only the colours change.
const CAP_STYLES = {
  classic: { fill: '#fff', line: 'rgba(0,0,0,.85)', box: '' },
  yellow: { fill: '#ffe14d', line: 'rgba(0,0,0,.9)', box: '' },
  box: { fill: '#fff', line: '', box: 'rgba(0,0,0,.72)' },
};
function caption(g, text, style = 'classic') {
  const s = CAP_STYLES[style] || CAP_STYLES.classic;
  const W = 720, most = 640, size = 44;
  g.font = `800 ${size}px system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", sans-serif`;
  const pieces = [];
  for (const word of text.split(/(\s+)/)) {
    if (g.measureText(word).width <= most) { pieces.push(word); continue; }
    pieces.push(...word); // a long word, or a language without spaces: break it anywhere
  }
  const lines = [''];
  for (const p of pieces) {
    const next = lines[lines.length - 1] + p;
    if (g.measureText(next.trim()).width > most && lines[lines.length - 1].trim()) lines.push(p.trimStart());
    else lines[lines.length - 1] = next;
  }
  const shown = lines.map(l => l.trim()).filter(Boolean).slice(-3), high = size * 1.25, top = 1280 - 190 - shown.length * high;
  g.textAlign = 'center'; g.textBaseline = 'top'; g.lineJoin = 'round';
  if (s.box) { // a rounded dark panel behind the words
    const pad = 20, wide = Math.min(most + pad * 2, Math.max(...shown.map(l => g.measureText(l).width)) + pad * 2);
    g.fillStyle = s.box;
    g.beginPath();
    const bx = (W - wide) / 2, by = top - pad * .6, bh = shown.length * high + pad * .6;
    g.roundRect ? g.roundRect(bx, by, wide, bh, 18) : g.rect(bx, by, wide, bh);
    g.fill();
  }
  g.lineWidth = 9; g.strokeStyle = s.line || 'rgba(0,0,0,0)'; g.fillStyle = s.fill;
  shown.forEach((l, i) => { if (s.line) g.strokeText(l, W / 2, top + i * high); g.fillText(l, W / 2, top + i * high); });
}
async function subtitled(blob, chunks, long, onProgress, style) {
  await helper('clip.js');
  const v = document.createElement('video');
  v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = URL.createObjectURL(blob);
  try {
    await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = no; });
    const seek = t => new Promise(ok => { if (Math.abs(v.currentTime - t) < .001) { ok(); return; } v.onseeked = ok; v.currentTime = t; });
    const k = Math.min(720 / v.videoWidth, 1280 / v.videoHeight), w = v.videoWidth * k, h = v.videoHeight * k, seconds = Math.min(long, v.duration || long);
    return await Clip.make(seconds, async (g, t) => {
      await seek(Math.min(t, Math.max(0, v.duration - .05)));
      g.fillStyle = '#000'; g.fillRect(0, 0, 720, 1280);
      g.drawImage(v, (720 - w) / 2, (1280 - h) / 2, w, h);
      const line = chunks.find(c => t >= c.timestamp[0] && t < (c.timestamp[1] ?? c.timestamp[0] + 5));
      if (line) caption(g, line.text.trim(), style);
    }, async a => {
      const s = a.createBufferSource();
      s.buffer = await a.decodeAudioData(await blob.arrayBuffer());
      s.connect(a.destination); s.start();
    }, onProgress, seconds > 60 ? 15 : 30);
  } finally { URL.revokeObjectURL(v.src); }
}
// The "video with words" controls: a look for the words, a language to put them in, and the button.
// Everything still runs in this browser; the language change uses the on-device translator (Chrome/Edge).
function captionStudio(blob, chunks, long, name) {
  const wrap = el('div', 'capstudio');
  const styleSel = el('select');
  for (const [v, k] of [['classic', 'sclassic'], ['yellow', 'syellow'], ['box', 'sbox']]) { const o = el('option', '', T[k]); o.value = v; styleSel.append(o); }
  const langSel = el('select');
  const orig = el('option', '', T.worig); orig.value = ''; langSel.append(orig);
  const names = new Intl.DisplayNames([document.documentElement.lang === 'ur-Latn' ? 'en' : document.documentElement.lang], { type: 'language' });
  for (const c of TONGUES) { const o = el('option', '', (() => { try { return names.of(c); } catch { return c; } })()); o.value = c; langSel.append(o); }
  const styleLab = el('label', 'slide'); styleLab.append(el('span', '', T.wcapstyle), styleSel); styleLab.style.gridTemplateColumns = 'auto minmax(0,1fr)';
  const langLab = el('label', 'slide'); langLab.append(el('span', '', T.wcaplang), langSel); langLab.style.gridTemplateColumns = 'auto minmax(0,1fr)';
  const b = el('button', 'save film', T.wfilm); b.type = 'button';
  const cache = {};
  b.addEventListener('click', async () => {
    if (b.disabled) return;
    b.disabled = true; styleSel.disabled = langSel.disabled = true;
    const to = langSel.value, style = styleSel.value;
    try {
      let useChunks = chunks;
      if (to) {
        if (!cache[to]) {
          b.textContent = T.wtrget;
          const from = await sourceOf(chunks.map(c => c.text).join(' ').slice(0, 2000));
          const texts = await translateChunks(chunks.map(c => c.text.trim()), from, to, p => { b.textContent = `${T.wtrget} ${p}%`; });
          if (!texts) throw new Error('notrans');
          cache[to] = chunks.map((c, i) => ({ ...c, text: texts[i] }));
        }
        useChunks = cache[to];
      }
      const out = await subtitled(blob, useChunks, long, p => { b.textContent = `${T.wfilm} ${p}%`; b.style.setProperty('--p', p + '%'); }, style);
      if (out.size < 1000) throw new Error('empty');
      const file = name + (to ? '-' + to : '') + '-subtitles.mp4';
      const a = document.createElement('a');
      a.href = URL.createObjectURL(out); a.download = file;
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      b.textContent = T.wfilm + ' ✓';
      say(T.saved); hearts(b); photosButton(b, out, file);
    } catch (e) {
      b.textContent = T.wfilm;
      say(e && e.message === 'notrans' ? T.wneedchrome : T.err_save, true);
    }
    b.disabled = false; styleSel.disabled = langSel.disabled = false;
    b.style.removeProperty('--p');
  });
  const row = el('div', 'saves'); row.append(b);
  wrap.append(styleLab, langLab, row);
  return wrap;
}

async function words(card, name, urls, again, b) {
  const main = card.querySelector('.main'), open = card.querySelector('.words');
  if (open) { open.remove(); b.setAttribute('aria-expanded', 'false'); return; }
  if (b.disabled) return;
  b.disabled = true;
  const label = b.lastChild, box = el('div', 'panel words'), state = el('p', 'user');
  state.setAttribute('role', 'status');
  box.append(state);
  main.querySelector('.extra').after(box);
  b.setAttribute('aria-expanded', 'true');
  let result, sound, blob;
  try {
    const first = !speech;
    state.textContent = first ? T.wload : T.wlisten;
    let reader;
    [reader, blob] = await Promise.all([
      speechReader(p => { if (first) state.textContent = `${T.wload} ${p}%`; }),
      getBlob(urls, p => { label.textContent = T.words + (p ? ` ${p}%` : '…'); }, again)
    ]);
    if (!blob) throw new Error('net');
    label.textContent = T.words;
    state.textContent = T.wlisten;
    sound = await sixteenK(blob);
    result = await reader(sound, { chunk_length_s: 30, stride_length_s: 5, return_timestamps: true });
  } catch {
    box.remove(); b.setAttribute('aria-expanded', 'false');
    say(T.err_net, true);
  } finally {
    b.disabled = false;
    label.textContent = T.words;
  }
  if (!result) return;
  const chunks = (result.chunks || []).filter(c => c.text.trim() && !/^\s*[[(].*[\])]\s*$/.test(c.text));
  const text = chunks.map(c => c.text.trim()).join(' ').trim();
  if (!text) { state.textContent = T.wnone; return; }
  state.remove();
  const said = el('p', 'said', text);
  said.dir = 'auto';
  const row = el('div', 'saves'), long = sound.length / 16000;
  const copy = el('button', 'save', T.copy), sub = el('button', 'save main1', T.wsrt), plain = el('button', 'save', T.wtxt);
  copy.type = sub.type = plain.type = 'button';
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(text); copy.textContent = T.copied + ' ✓'; } catch { say(T.err_paste, true); }
  });
  sub.addEventListener('click', () => { keepText(srt(chunks, long), name + '.srt', sub, T.wsrt); remember(card); });
  plain.addEventListener('click', () => { keepText(text + '\n', name + '.txt', plain, T.wtxt); remember(card); });
  row.append(sub, plain, copy);
  box.append(said, row);
  if (window.VideoEncoder && window.VideoFrame) box.append(captionStudio(blob, chunks, long, name));
}

// ---------- the caption and the spoken words in another language ----------
// Chrome and Edge can translate on the device itself (the Translator API): nothing leaves the phone.
// Where the browser cannot, the visitor may open the text in Google Translate themselves.
const TONGUES = ['en', 'ur', 'hi', 'ar', 'bn', 'id', 'ms', 'pt', 'es', 'fr', 'de', 'tr', 'fil', 'th', 'vi', 'ru', 'ja', 'it', 'uk', 'pl', 'ko', 'zh-Hant', 'ro', 'hu', 'el', 'cs', 'nl'];
// Some browsers have these tools but never answer: wait only so long, then take the other way.
const within = (job, ms) => Promise.race([job, new Promise((_, no) => setTimeout(() => no(new Error('slow')), ms))]);
const own = () => { const l = document.documentElement.lang; return l === 'ur-Latn' ? 'ur' : TONGUES.includes(l) ? l : 'en'; };
async function sourceOf(text) {
  if (!('LanguageDetector' in self)) return null;
  try {
    const d = await within(LanguageDetector.create(), 10000), [best] = await within(d.detect(text), 10000);
    d.destroy?.();
    return best && best.confidence > .4 && best.detectedLanguage !== 'und' ? best.detectedLanguage : null;
  } catch { return null; }
}
async function translateOnPhone(text, from, to, note) {
  if (!('Translator' in self) || !from) return null;
  if (from.split('-')[0] === to.split('-')[0]) return text;
  try {
    const pair = { sourceLanguage: from, targetLanguage: to };
    const ready = await within(Translator.availability(pair), 10000);
    if (ready === 'unavailable') return null;
    const t = await within(Translator.create({ ...pair, monitor: m => m.addEventListener('downloadprogress', e => note(Math.round(e.loaded * 100))) }), ready === 'available' ? 15000 : 120000);
    const out = await within(t.translate(text), 30000);
    t.destroy?.();
    return out;
  } catch { return null; }
}
// Translate many short lines with a single on-device translator, reused for speed. Returns null
// where the browser cannot translate on the device, so the caller can fall back or explain.
async function translateChunks(texts, from, to, note) {
  if (!('Translator' in self) || !from) return null;
  if (from.split('-')[0] === to.split('-')[0]) return texts.slice();
  try {
    const pair = { sourceLanguage: from, targetLanguage: to };
    const ready = await within(Translator.availability(pair), 10000);
    if (ready === 'unavailable') return null;
    const t = await within(Translator.create({ ...pair, monitor: m => m.addEventListener('downloadprogress', e => note(Math.round(e.loaded * 100))) }), ready === 'available' ? 15000 : 120000);
    const out = [];
    for (let i = 0; i < texts.length; i++) {
      out.push(await within(t.translate(texts[i]), 30000));
      note(Math.round((i + 1) / texts.length * 100));
    }
    t.destroy?.();
    return out;
  } catch { return null; }
}
async function translate(card, caption, b) {
  const main = card.querySelector('.main'), open = card.querySelector('.tr');
  if (open) { open.remove(); b.setAttribute('aria-expanded', 'false'); return; }
  const box = el('div', 'panel tr'), pick = el('select'), names = new Intl.DisplayNames([document.documentElement.lang === 'ur-Latn' ? 'en' : document.documentElement.lang], { type: 'language' });
  const head = el('label', 'slide');
  head.append(el('span', '', T.wtrto), pick);
  head.style.gridTemplateColumns = 'auto minmax(0,1fr)';
  for (const c of TONGUES) { const o = el('option', '', (() => { try { return names.of(c); } catch { return c; } })()); o.value = c; pick.append(o); }
  pick.value = own();
  const out = el('div');
  box.append(head, out);
  main.querySelector('.extra').after(box);
  b.setAttribute('aria-expanded', 'true');
  let turn = 0;
  const run = async () => {
    const mine = ++turn;
    out.replaceChildren();
    const said = card.querySelector('.words .said')?.textContent || '';
    const parts = [caption, said].filter(Boolean), to = pick.value;
    for (const text of parts) {
      const state = el('p', 'user', T.wtrget);
      state.setAttribute('role', 'status');
      out.append(state);
      const from = await sourceOf(text), done = await translateOnPhone(text, from, to, p => { state.textContent = `${T.wtrget} ${p}%`; });
      if (mine !== turn) return;
      if (done != null) {
        const p = el('p', 'said', done);
        p.dir = 'auto'; p.lang = to;
        const copy = el('button', 'save', T.copy);
        copy.type = 'button';
        copy.addEventListener('click', async () => { try { await navigator.clipboard.writeText(done); copy.textContent = T.copied + ' ✓'; } catch { say(T.err_paste, true); } });
        const row = el('div', 'saves');
        row.append(copy);
        state.replaceWith(p, row);
      } else {
        const a = el('a', 'save', T.wtrweb);
        a.href = 'https://translate.google.com/?sl=auto&tl=' + (to === 'zh-Hant' ? 'zh-TW' : to) + '&op=translate&text=' + encodeURIComponent(text.slice(0, 4500));
        a.target = '_blank'; a.rel = 'noopener noreferrer';
        const row = el('div', 'saves');
        row.append(a);
        state.replaceWith(el('p', 'said', text), row);
      }
    }
  };
  pick.addEventListener('change', run);
  run();
}
