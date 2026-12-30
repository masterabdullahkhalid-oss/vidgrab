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
  let result, sound;
  try {
    const first = !speech;
    state.textContent = first ? T.wload : T.wlisten;
    const [reader, blob] = await Promise.all([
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
}
