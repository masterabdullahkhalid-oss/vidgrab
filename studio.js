'use strict';
// VidGrab Studio: the visitor's own video, edited in this browser. Nothing is uploaded.
// The tools that also work on a saved TikTok post (WhatsApp parts, GIF, speech to text, ringtone) are the same code as on the
// tool pages, in their own files. They only ask the page for `getBlob`, `say`, `el` and the like, so Studio offers those here.
const T = JSON.parse(document.getElementById('i18n').textContent), S = JSON.parse(document.getElementById('words').textContent);
const $ = id => document.getElementById(id);
const size = n => n > 0 ? (n / 1048576 >= 0.1 ? (n / 1048576).toFixed(1) + ' MB' : Math.ceil(n / 1024) + ' KB') : '';
const clock = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}
const line = $('note');
function say(text, bad) { line.textContent = text || ''; line.classList.toggle('bad', !!bad); }
const hearts = () => {}, remember = () => {}, photosButton = () => {}, offerApp = () => {}; // the tool pages use these after a save from TikTok

const helpers = {};
const helper = file => helpers[file] ||= new Promise((ok, no) => {
  const s = document.createElement('script');
  s.src = document.documentElement.dataset.root + file + '?v=' + new URL(document.querySelector('script[src*="studio.js"]').src).searchParams.get('v');
  s.onload = ok; s.onerror = () => { delete helpers[file]; s.remove(); no(); };
  document.head.append(s);
});

// ---------- the video being edited, and the steps before it ----------
let steps = [], cur = null;
const view = $('view'), info = $('info'), panel = $('panel'), tools = $('tools'), undo = $('undo');
// The tool files ask for the video by this name. Studio always has it at hand.
const getBlob = async () => cur.blob;

const save = (blob, file) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = file;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
};
const base = name => name.replace(/\.[^.]+$/, '').replace(/[^\p{L}\p{N}_-]+/gu, '-').slice(0, 40) || 'video';

async function probe(blob) {
  const v = document.createElement('video');
  v.muted = true; v.preload = 'metadata'; v.src = URL.createObjectURL(blob);
  try {
    await new Promise((ok, no) => { v.onloadedmetadata = ok; v.onerror = no; });
    if (!(v.duration > 0) || !v.videoWidth) throw new Error('not a video');
    let sound = null;
    try {
      await helper('status.js');
      const M = await cutterLib(), input = new M.Input({ formats: M.ALL_FORMATS, source: new M.BlobSource(blob) });
      sound = !!await input.getPrimaryAudioTrack();
      input.dispose?.();
    } catch { /* the tools say it when they cannot */ }
    return { long: v.duration, w: v.videoWidth, h: v.videoHeight, sound };
  } finally { URL.revokeObjectURL(v.src); }
}

function show() {
  if (view.src) URL.revokeObjectURL(view.src);
  view.src = URL.createObjectURL(cur.blob);
  info.textContent = [clock(cur.long), `${cur.w}×${cur.h}`, size(cur.blob.size), cur.sound === false ? '🔇' : ''].filter(Boolean).join(' · ');
  undo.disabled = steps.length < 2;
  panel.replaceChildren();
  tools.querySelectorAll('button').forEach(b => { b.setAttribute('aria-pressed', 'false'); b.disabled = b.need && !b.need(); });
}
async function use(blob, name) {
  let facts;
  try { facts = await probe(blob); } catch { say(S.bad, true); return false; }
  say('');
  cur = { blob, name, ...facts };
  steps.push(cur);
  $('work').hidden = false;
  show();
  return true;
}
undo.addEventListener('click', () => { if (steps.length < 2) return; steps.pop(); cur = steps[steps.length - 1]; show(); });

// ---------- opening: a button, a drop, or a paste ----------
const drop = $('drop'), file = $('file');
const open = f => {
  if (!f) return;
  steps = [];
  use(f, base(f.name));
};
$('pick').addEventListener('click', () => file.click());
$('another').addEventListener('click', () => file.click());
file.addEventListener('change', () => { open(file.files[0]); file.value = ''; });
for (const t of ['dragenter', 'dragover']) addEventListener(t, e => { if (e.dataTransfer?.types?.includes('Files')) { e.preventDefault(); drop.classList.add('over'); } });
addEventListener('dragleave', e => { if (!e.relatedTarget) drop.classList.remove('over'); });
addEventListener('drop', e => { drop.classList.remove('over'); const f = e.dataTransfer?.files?.[0]; if (f) { e.preventDefault(); open(f); } });
addEventListener('paste', e => {
  const f = [...e.clipboardData?.files || []].find(x => x.type.startsWith('video/'));
  if (f) { open(f); return; }
  // Only TikTok links are fetched, and that is done on the home page. Here the visitor's own file is edited.
  if (/(instagram\.com|facebook\.com|fb\.watch|youtube\.com|youtu\.be|twitter\.com|x\.com)\//i.test(e.clipboardData?.getData('text') || '')) say(S.links, true);
});

// ---------- one result: watch it, save it, or go on with it ----------
function result(out, blob, file, audio) {
  out.replaceChildren();
  const player = el(audio ? 'audio' : 'video');
  player.controls = true; player.playsInline = true; player.src = URL.createObjectURL(blob);
  const row = el('div', 'saves'), keep = el('button', 'save main1', S.save), go = el('button', 'save', S.keep);
  keep.type = go.type = 'button';
  keep.addEventListener('click', () => { save(blob, file); keep.textContent = S.save + ' ✓'; });
  go.addEventListener('click', () => use(blob, cur.name));
  row.append(keep); if (!audio) row.append(go);
  out.append(el('p', 'result', `${S.result} ${size(blob.size)}`), player, row);
}
// One job at a time with its progress, and a Cancel that stops the work.
function runner(box, go, work, file, audio) {
  const out = el('div'), stop = el('button', 'again', S.cancel);
  stop.type = 'button'; stop.hidden = true;
  box.append(stop, out);
  go.addEventListener('click', async () => {
    if (go.disabled) return;
    const text = go.textContent, job = {};
    go.disabled = true; stop.hidden = false; out.replaceChildren();
    stop.onclick = () => { job.stopped = true; job.stop?.(); };
    try {
      const blob = await work(p => { go.textContent = `${S.working} ${p}%`; go.style.setProperty('--p', p + '%'); }, job);
      if (job.stopped) throw new Error('stopped');
      if (!blob || blob.size < 500) throw new Error('empty');
      result(out, blob, file(), audio);
    } catch (e) { if (!job.stopped) { say(S.nocan, true); console.warn('studio:', e); } }
    go.disabled = false; go.textContent = text; go.style.removeProperty('--p'); stop.hidden = true;
  });
}

// Mediabunny does the work. Its answer is checked: a conversion that cannot be done says so before anything runs.
async function convert(blob, conv, onProgress, job, audio) {
  await helper('status.js');
  const M = await cutterLib(), input = new M.Input({ formats: M.ALL_FORMATS, source: new M.BlobSource(blob) }), target = new M.BufferTarget();
  try {
    const output = new M.Output({ format: audio ? new M.Mp4OutputFormat() : new M.Mp4OutputFormat({ fastStart: 'in-memory' }), target });
    const work = await M.Conversion.init({ input, output, showWarnings: false, ...conv });
    if (!work.isValid) throw new Error('invalid');
    job.stop = () => work.cancel();
    if (job.stopped) throw new Error('stopped');
    work.onProgress = p => onProgress(Math.min(99, Math.round(p * 100)));
    await work.execute();
    return new Blob([target.buffer], { type: audio ? 'audio/mp4' : 'video/mp4' });
  } finally { input.dispose?.(); }
}
const even = n => Math.max(2, Math.round(n / 2) * 2);
const encodes = () => !!(window.VideoEncoder && window.VideoFrame);
const labelled = (text, control) => { const l = el('label', 'slide'); l.style.gridTemplateColumns = 'auto minmax(0,1fr)'; l.append(el('span', '', text), control); return l; };

// ---------- the tools ----------
// Tools from the tool pages: each fills a fake post card with its panel.
const fake = () => { const card = el('div'), main = el('div', 'main'); main.append(el('div', 'extra')); card.append(main); panel.replaceChildren(card); return card; };
const borrowed = (files, run) => async b => {
  try { for (const f of files) await helper(f); } catch { say(S.nocan, true); return; }
  return run(fake(), cur.name, b);
};

function trim() {
  const box = el('div', 'panel'), end = Math.floor(cur.long * 10) / 10;
  const slider = (text, value) => {
    const row = el('label', 'slide'), r = el('input'), o = el('output');
    r.type = 'range'; r.min = 0; r.max = end; r.step = .1; r.value = value;
    r.show = () => { o.textContent = clock(+r.value) + '.' + Math.round(r.value * 10) % 10; r.setAttribute('aria-valuetext', o.textContent); };
    row.append(el('span', '', text), r, o);
    return row;
  };
  const a = slider(T.from, 0), z = slider(T.to, end), from = a.children[1], to = z.children[1], least = Math.min(.5, end);
  const draw = () => { from.show(); to.show(); };
  from.addEventListener('input', () => { if (+from.value > to.value - least) from.value = to.value - least; draw(); });
  to.addEventListener('input', () => { if (+to.value < +from.value + least) to.value = +from.value + least; draw(); });
  const go = el('button', 'save main1', S.trimgo), row = el('div', 'saves');
  go.type = 'button'; row.append(go);
  box.append(a, z, row);
  runner(box, go, (p, job) => statusPart(cur.blob, +from.value, +to.value, p, job), () => `${cur.name}-trim.mp4`);
  panel.append(box); draw();
}

function shape() {
  const box = el('div', 'panel'), pick = el('select'), fit = el('select'), go = el('button', 'save main1', S.shape), row = el('div', 'saves');
  for (const [k, v] of [['9:16', [720, 1280]], ['1:1', [720, 720]], ['16:9', [1280, 720]]]) { const o = el('option', '', k); o.value = v.join('x'); pick.append(o); }
  for (const [k, v] of [['contain', S.whole], ['cover', S.fill]]) { const o = el('option', '', v); o.value = k; fit.append(o); }
  go.type = 'button'; row.append(go);
  box.append(labelled(S.shape, pick), labelled('', fit), row);
  runner(box, go, (p, job) => { const [w, h] = pick.value.split('x').map(Number); return convert(cur.blob, { video: { width: w, height: h, fit: fit.value, codec: 'avc', bitrate: 4e6 } }, p, job); }, () => `${cur.name}-${pick.selectedOptions[0].textContent.replace(':', 'x')}.mp4`);
  panel.append(box);
}

function compress() {
  const box = el('div', 'panel'), want = el('input'), go = el('button', 'save main1', S.compress), row = el('div', 'saves'), warn = el('p', 'user');
  want.type = 'number'; want.min = 1; want.max = 500; want.step = 1; want.inputMode = 'numeric';
  want.value = Math.max(1, Math.min(16, Math.floor(cur.blob.size / 1048576 / 2) || 1));
  go.type = 'button'; row.append(go); warn.hidden = true;
  box.append(labelled(`${S.fit} (${S.mb})`, want), warn, row);
  // Bits for the picture: what is left of the wanted size after the sound, a little less for safety. A very small size also makes the picture smaller.
  const plan = mb => {
    const bits = mb * 8388608 * .93, ear = cur.sound === false ? 0 : 96e3 * cur.long, rate = Math.max(60e3, (bits - ear) / cur.long);
    const k = Math.min(1, Math.sqrt(rate / (cur.w * cur.h * 30 * .09))), w = even(cur.w * k);
    return { rate, w, h: even(cur.h * w / cur.w), soft: k < .6 };
  };
  const check = () => { const x = plan(+want.value || 1); warn.hidden = !x.soft; warn.textContent = S.small; };
  want.addEventListener('input', check); check();
  runner(box, go, async (p, job) => {
    const mb = Math.max(1, +want.value || 1);
    let x = plan(mb), out;
    for (let tries = 0; tries < 2; tries++) {
      out = await convert(cur.blob, { video: { width: x.w, codec: 'avc', bitrate: Math.round(x.rate) }, ...(cur.sound === false ? {} : { audio: { bitrate: 96e3 } }) }, p, job);
      if (out.size <= mb * 1048576 * 1.03) break;
      x = plan(mb * .8);
    }
    return out;
  }, () => `${cur.name}-small.mp4`);
  panel.append(box);
}

function mute() {
  const box = el('div', 'panel'), go = el('button', 'save main1', S.mutego), row = el('div', 'saves');
  go.type = 'button'; row.append(go); box.append(row);
  runner(box, go, (p, job) => convert(cur.blob, { audio: { discard: true } }, p, job), () => `${cur.name}-mute.mp4`);
  panel.append(box);
}

function sound() {
  const box = el('div', 'panel'), go = el('button', 'save main1', S.m4a), row = el('div', 'saves');
  go.type = 'button'; row.append(go); box.append(row);
  // The sound is copied as it is, not encoded again, so nothing is lost.
  runner(box, go, (p, job) => convert(cur.blob, { video: { discard: true } }, p, job, true), () => `${cur.name}.m4a`, true);
  panel.append(box);
}

// Stylish text: six looks, written on a picture with no background, so it sits on top of a video in any editor.
const STYLES = [
  (g, lines, k, at) => { g.lineJoin = 'round'; g.lineWidth = k / 5; g.strokeStyle = '#000'; g.fillStyle = '#fff'; lines.forEach((t, i) => { g.strokeText(t, ...at(i)); g.fillText(t, ...at(i)); }); },
  (g, lines, k, at) => { g.fillStyle = '#fff'; g.shadowColor = '#18e6ff'; for (const blur of [40, 20, 8]) { g.shadowBlur = blur; lines.forEach((t, i) => g.fillText(t, ...at(i))); } },
  (g, lines, k, at, box) => { g.shadowColor = '#0006'; g.shadowBlur = 24; g.shadowOffsetY = 8; g.fillStyle = '#fff'; g.beginPath(); g.roundRect(...box, k / 2); g.fill(); g.shadowColor = 'transparent'; g.fillStyle = '#111'; lines.forEach((t, i) => g.fillText(t, ...at(i))); },
  (g, lines, k, at) => { const f = g.createLinearGradient(0, 0, 0, k * lines.length * 1.3); f.addColorStop(0, '#ff4f9a'); f.addColorStop(1, '#ffd24a'); g.lineJoin = 'round'; g.lineWidth = k / 12; g.strokeStyle = '#2a0a3a'; g.fillStyle = f; lines.forEach((t, i) => { g.strokeText(t, ...at(i)); g.fillText(t, ...at(i)); }); },
  (g, lines, k, at) => { g.fillStyle = '#e0104f'; lines.forEach((t, i) => { const [x, y] = at(i); g.fillText(t, x + k / 14, y + k / 14); }); g.fillStyle = '#ffe14d'; lines.forEach((t, i) => g.fillText(t, ...at(i))); },
  (g, lines, k, at, box) => { g.fillStyle = '#000b'; g.beginPath(); g.roundRect(...box, k / 6); g.fill(); g.fillStyle = '#fff'; lines.forEach((t, i) => g.fillText(t, ...at(i))); },
];
function paintText(c, text, style) {
  const W = 1080, k = 104, pad = 60, g = c.getContext('2d'), font = `800 ${k}px "Segoe UI", system-ui, "Noto Sans", "Noto Naskh Arabic", "Noto Nastaliq Urdu", sans-serif`;
  g.font = font;
  const max = W - pad * 2, units = /\s/.test(text.trim()) ? text.trim().split(/(?<=\s)/) : [...text.trim()], lines = [];
  let now = '';
  for (const u of units) {
    if (now && g.measureText(now + u).width > max) { lines.push(now.trimEnd()); now = u.trimStart(); } else now += u;
  }
  if (now.trim()) lines.push(now.trimEnd());
  const lh = k * 1.28, wide = Math.max(...lines.map(l => g.measureText(l).width), 1);
  c.width = W; c.height = Math.round(lines.length * lh + pad * 2);
  g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = /[\u0590-\u08FF]/.test(text) ? 'rtl' : 'ltr';
  const at = i => [W / 2, pad + lh * (i + .5)], p = k * .3;
  STYLES[style](g, lines, k, at, [(W - wide) / 2 - p, pad - p / 2, wide + p * 2, lines.length * lh + p]);
}
function words_() {
  const box = el('div', 'panel'), ta = el('textarea'), c = el('canvas', 'textview'), row = el('div', 'styles'), go = el('button', 'save main1', S.png);
  ta.placeholder = S.textph; ta.setAttribute('aria-label', S.textph); ta.maxLength = 300; ta.dir = 'auto';
  let style = 0;
  const draw = () => { if (ta.value.trim()) paintText(c, ta.value, style); else { c.width = 1080; c.height = 0; } go.disabled = !ta.value.trim(); };
  STYLES.forEach((_, i) => {
    const b = el('button', 'save', `${S.style} ${i + 1}`);
    b.type = 'button'; b.setAttribute('aria-pressed', i === 0);
    b.addEventListener('click', () => { style = i; row.querySelectorAll('button').forEach((x, n) => x.setAttribute('aria-pressed', n === i)); draw(); });
    row.append(b);
  });
  go.type = 'button';
  go.addEventListener('click', () => c.toBlob(b => b && save(b, 'text.png'), 'image/png'));
  ta.addEventListener('input', draw);
  box.append(ta, row, c, go);
  panel.append(box); draw(); ta.focus();
}

const TOOLS = [
  // [label, needs a video that this browser can work with, open it]
  [() => T.wstatus, () => true, borrowed(['status.js'], (card, name, b) => statusParts(card, name, [], null, b))],
  [() => S.trim, () => true, trim],
  [() => S.shape, encodes, shape],
  [() => S.compress, encodes, compress],
  [() => S.mute, () => cur.sound !== false, mute],
  [() => S.sound, () => cur.sound !== false, sound],
  [() => T.words, () => !!window.OfflineAudioContext && cur.sound !== false, borrowed(['words.js'], (card, name, b) => words(card, name, [], null, b, ''))],
  [() => T.wgif, () => true, borrowed(['gif.js'], (card, name, b) => gifPanel(card, name, [], null, b))],
  [() => T.cut, () => !!window.AudioContext && cur.sound !== false, borrowed(['cutter.js'], (card, name, b) => cutter(card, name, [], null, b))],
  [() => S.text, () => true, words_, true],
];
let active = null;
for (const [label, need, run, alone] of TOOLS) {
  const b = el('button', 'save', label());
  b.type = 'button'; b.setAttribute('aria-pressed', 'false');
  b.need = alone ? null : () => !!cur && need();
  b.disabled = !alone;
  b.addEventListener('click', async () => {
    if (b.disabled) return;
    if (active === b && b.getAttribute('aria-pressed') === 'true') { panel.replaceChildren(); b.setAttribute('aria-pressed', 'false'); return; }
    tools.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', 'false'));
    if (typeof hush === 'function') hush();
    panel.replaceChildren();
    active = b; b.setAttribute('aria-pressed', 'true');
    say('');
    await run(alone ? undefined : b);
    if (!alone) b.lastChild.textContent = label();
    panel.scrollIntoView?.({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
  tools.append(b);
}

// A video sent here from a saved TikTok post: read once, then taken out of storage.
if (location.hash === '#in' && window.indexedDB) {
  const r = indexedDB.open('vg-studio', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('f');
  r.onsuccess = () => {
    const db = r.result, q = db.transaction('f', 'readwrite').objectStore('f'), g = q.get('in');
    g.onsuccess = () => { if (g.result?.blob) { q.delete('in'); use(g.result.blob, g.result.name || 'video'); } db.close(); };
  };
  window.history.replaceState?.(null, '', location.pathname);
}
