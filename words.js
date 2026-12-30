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
function caption(g, text) {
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
  g.lineWidth = 9; g.strokeStyle = 'rgba(0,0,0,.85)'; g.fillStyle = '#fff';
  shown.forEach((l, i) => { g.strokeText(l, W / 2, top + i * high); g.fillText(l, W / 2, top + i * high); });
}
async function subtitled(blob, chunks, long, onProgress) {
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
      if (line) caption(g, line.text.trim());
    }, async a => {
      const s = a.createBufferSource();
      s.buffer = await a.decodeAudioData(await blob.arrayBuffer());
      s.connect(a.destination); s.start();
    }, onProgress, seconds > 60 ? 15 : 30);
  } finally { URL.revokeObjectURL(v.src); }
}
function filmWithWords(blob, chunks, long, name) {
  const b = el('button', 'save film', T.wfilm);
  b.type = 'button';
  b.addEventListener('click', async () => {
    if (b.disabled) return;
    b.disabled = true;
    try {
      const out = await subtitled(blob, chunks, long, p => { b.textContent = `${T.wfilm} ${p}%`; b.style.setProperty('--p', p + '%'); });
      if (out.size < 1000) throw new Error('empty');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(out); a.download = name + '-subtitles.mp4';
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      b.textContent = T.wfilm + ' ✓';
      say(T.saved); hearts(b); photosButton(b, out, name + '-subtitles.mp4');
    } catch { b.textContent = T.wfilm; say(T.err_save, true); }
    b.disabled = false;
    b.style.removeProperty('--p');
  });
  return b;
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
  if (window.VideoEncoder && window.VideoFrame) row.append(filmWithWords(blob, chunks, long, name));
  box.append(said, row);
}
