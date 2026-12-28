'use strict';
// VidGrab Web. Runs fully in the visitor's browser: the link goes to TikWM, the file comes from TikTok's file servers.
const API = 'https://www.tikwm.com/api/';
const TIKWM = 'https://www.tikwm.com';
const MAX_LINKS = 100;
const GAP_MS = 1200; // TikWM allows about one request a second

const T = JSON.parse(document.getElementById('i18n').textContent);
const $ = id => document.getElementById(id);
const wait = ms => new Promise(r => setTimeout(r, ms));
const MODE = document.documentElement.dataset.mode; // video, sound or photo: what this page puts first
const list = $('results'), form = $('form'), box = $('links'), statusLine = $('status'), saveAllBtn = $('saveall');

const LINK = /(?:https?:\/\/)?(?:(?:www|m)\.tiktok\.com\/[^\s"'<>]+|(?:vm|vt)\.tiktok\.com\/[^\s"'<>]+)/gi;

function findLinks(text) {
  const out = new Set();
  for (const m of (text || '').matchAll(LINK)) {
    try {
      const u = new URL(/^https?:/i.test(m[0]) ? m[0] : 'https://' + m[0]);
      if (u.pathname.length > 1) out.add('https://' + u.hostname + u.pathname);
    } catch { /* not a link */ }
  }
  return [...out];
}

function say(text, bad) {
  statusLine.textContent = text || '';
  statusLine.classList.toggle('bad', !!bad);
}

function httpsUrl(u) {
  if (!u || typeof u !== 'string') return '';
  try { const x = new URL(u, TIKWM); return x.protocol === 'https:' ? x.href : ''; } catch { return ''; }
}

const size = n => n > 0 ? (n / 1048576 >= 0.1 ? (n / 1048576).toFixed(1) + ' MB' : Math.ceil(n / 1024) + ' KB') : '';
const clock = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

let lastCall = 0;
async function lookUp(link) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const pause = lastCall + GAP_MS - Date.now();
    if (pause > 0) await wait(pause);
    lastCall = Date.now();
    let body;
    try {
      const res = await fetch(API + '?hd=1&url=' + encodeURIComponent(link), { signal: AbortSignal.timeout(30000), referrerPolicy: 'no-referrer' });
      if (res.status === 429 || res.status >= 500) { if (attempt < 2) { await wait(1500); continue; } throw new Error('busy'); }
      body = await res.json();
    } catch (e) {
      throw new Error(e.message === 'busy' ? 'busy' : 'net');
    }
    if (body.code === 0 && body.data) return body.data;
    if (/limit/i.test(body.msg || '')) { if (attempt < 2) { await wait(1500); continue; } throw new Error('busy'); }
    throw new Error('fail');
  }
}

function extension(blob, kind) {
  const t = blob.type;
  if (kind === 'photo' || kind === 'cover') return t.includes('webp') ? 'webp' : t.includes('png') ? 'png' : 'jpg';
  if (kind === 'sound') return t.includes('mp4') || t.includes('m4a') ? 'm4a' : 'mp3';
  return 'mp4';
}

async function getBlob(urls, onProgress) {
  // The file server sometimes drops a request, so the first address gets a second try at the end.
  for (const [i, url] of [...urls, urls[0]].entries()) {
    if (i === urls.length) await wait(1000);
    try {
      const res = await fetch(url, { referrerPolicy: 'no-referrer' });
      const type = res.headers.get('content-type') || '';
      if (!res.ok || /text|json/.test(type)) continue;
      const total = +res.headers.get('content-length') || 0;
      const reader = res.body.getReader(), parts = [];
      let got = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        parts.push(value);
        got += value.length;
        onProgress(total ? Math.min(100, Math.round(got / total * 100)) : 0);
      }
      if (got > 1000 && (!total || got >= total)) return new Blob(parts, { type });
    } catch { /* try the next address */ }
  }
  return null;
}

// After a save, show the Android app once under that video. It cannot be installed on an iPhone or iPad.
const isApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function offerApp(card) {
  if (isApple || !card || list.querySelector('.promo')) return;
  card.after($('promo').content.cloneNode(true));
}

function saveButton(name, label, bytes, urls, kind) {
  const b = el('button', 'save ' + kind);
  b.type = 'button';
  const text = el('span', '', label), info = el('small', '', size(bytes));
  b.append(text, info);
  b.save = async () => {
    if (b.disabled) return;
    b.disabled = true;
    b.classList.remove('done');
    text.textContent = T.saving;
    const blob = await getBlob(urls, p => { b.style.setProperty('--p', p + '%'); info.textContent = p ? p + '%' : ''; });
    b.disabled = false;
    b.style.removeProperty('--p');
    text.textContent = label;
    info.textContent = size(blob ? blob.size : bytes);
    if (!blob) {
      // The file server refused the page: give the plain address instead.
      const a = el('a', 'openfile', T.open);
      a.href = urls[0]; a.target = '_blank'; a.rel = 'noopener noreferrer';
      if (!b.nextElementSibling?.classList.contains('openfile')) b.after(a);
      say(T.err_save, true);
      return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name + '.' + extension(blob, kind);
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    b.classList.add('done');
    text.textContent = label + ' ✓';
    say(T.saved);
    offerApp(b.closest('.card'));
  };
  b.addEventListener('click', b.save);
  return b;
}

// One tap for a whole photo post.
function allButton(row, count) {
  const b = el('button', 'save all');
  b.type = 'button';
  const info = el('small', '', String(count));
  b.append(el('span', '', T.all), info);
  b.addEventListener('click', async () => {
    b.disabled = true;
    let n = 0;
    for (const p of row.querySelectorAll('.photo')) { info.textContent = `${++n} / ${count}`; await p.save(); await wait(400); }
    info.textContent = `${row.querySelectorAll('.photo.done').length} / ${count}`;
    b.disabled = false;
  });
  return b;
}

function fill(card, d) {
  card.replaceChildren();
  const cover = httpsUrl(d.origin_cover || d.cover);
  const pic = el('div', 'pic');
  if (cover) {
    const img = el('img');
    img.alt = ''; img.referrerPolicy = 'no-referrer'; img.loading = 'lazy'; img.src = cover;
    img.addEventListener('error', () => img.remove());
    pic.append(img);
  }
  const photos = Array.isArray(d.images) ? d.images.map(httpsUrl).filter(Boolean) : [];
  if (d.duration > 0 && !photos.length) pic.append(el('span', 'time', clock(d.duration)));
  const main = el('div', 'main');
  const user = d.author?.unique_id || '';
  main.append(el('h3', '', d.title || 'TikTok ' + d.id));
  main.lastChild.dir = 'auto';
  if (user) { const p = el('p', 'user'), b = el('bdi', '', '@' + user); b.dir = 'ltr'; p.append(b); main.append(p); }
  const name = ('VidGrab-' + (user || 'video') + '-' + d.id).replace(/[^\w.-]+/g, '_');
  const row = el('div', 'saves');
  if (photos.length) {
    if (photos.length > 1) row.append(allButton(row, photos.length));
    photos.forEach((u, i) => {
      const b = saveButton(`${name}-${i + 1}`, `${T.photo} ${i + 1}`, 0, [u], 'photo'), img = el('img');
      img.alt = ''; img.referrerPolicy = 'no-referrer'; img.loading = 'lazy'; img.src = u;
      img.addEventListener('error', () => img.remove());
      b.prepend(img);
      row.append(b);
    });
  } else {
    const play = httpsUrl(d.play), hd = httpsUrl(d.hdplay);
    if (play) row.append(saveButton(name, T.video, d.size, [play, `${TIKWM}/video/media/play/${encodeURIComponent(d.id)}.mp4`], 'video'));
    if (hd && d.hd_size !== d.size) row.append(saveButton(name + '-hd', T.hd, d.hd_size, [hd, `${TIKWM}/video/media/hdplay/${encodeURIComponent(d.id)}.mp4`], 'video'));
  }
  const sound = httpsUrl(d.music);
  if (sound) row[MODE === 'sound' ? 'prepend' : 'append'](saveButton(name + '-sound', T.sound, 0, [sound], 'sound'));
  if (cover && !photos.length) row[MODE === 'photo' ? 'prepend' : 'append'](saveButton(name + '-cover', T.cover, 0, [cover], 'cover'));
  main.append(row);
  card.append(pic, main);
}

const ERR = { net: 'err_net', busy: 'err_busy', fail: 'err_fail' };
async function load(card, link) {
  card.className = 'card loading';
  card.replaceChildren(el('div', 'pic'), el('div', 'main'));
  card.lastChild.append(el('p', 'user', T.loading), el('p', 'link', link));
  try {
    fill(card, await lookUp(link));
    card.className = 'card';
    return true;
  } catch (e) {
    card.className = 'card failed';
    const main = el('div', 'main'), again = el('button', 'again', T.retry);
    again.type = 'button';
    again.addEventListener('click', () => load(card, link).then(refresh));
    main.append(el('p', 'why', T[ERR[e.message] || 'err_fail']), el('p', 'link', link), again);
    card.replaceChildren(main);
    return false;
  }
}

function refresh() {
  saveAllBtn.hidden = list.querySelectorAll('.card:not(.failed) .saves').length < 2;
}

let busy = false;
async function run(text) {
  if (busy) return;
  let links = findLinks(text);
  if (!links.length) { say(T.err_none, true); box.focus(); return; }
  const over = links.length > MAX_LINKS;
  links = links.slice(0, MAX_LINKS);
  busy = true;
  $('go').disabled = true;
  list.replaceChildren();
  refresh();
  const cards = links.map(() => { const c = el('li', 'card waiting', T.queued); list.append(c); return c; });
  let ok = 0;
  for (let i = 0; i < links.length; i++) {
    say(links.length > 1 ? `${i + 1} / ${links.length}` : T.loading);
    if (await load(cards[i], links[i])) ok++;
    // On a phone the result starts below the screen, so bring it into view.
    if (i === 0 && cards[0].getBoundingClientRect().bottom > innerHeight) {
      box.blur();
      $('results').previousElementSibling.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
  }
  say(over ? T.max : links.length > 1 ? `${ok} / ${links.length}` + (ok === links.length ? ' ✓' : '') : '', over);
  busy = false;
  $('go').disabled = false;
  refresh();
}

form.addEventListener('submit', e => { e.preventDefault(); run(box.value); });
box.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); run(box.value); } });
box.addEventListener('paste', () => setTimeout(() => { if (findLinks(box.value).length) run(box.value); }, 0));

if (navigator.clipboard?.readText) {
  $('paste').addEventListener('click', async () => {
    try { box.value = await navigator.clipboard.readText(); run(box.value); }
    catch { box.focus(); say(T.err_paste, true); }
  });
} else $('paste').hidden = true;

saveAllBtn.addEventListener('click', async () => {
  saveAllBtn.disabled = true;
  for (const row of list.querySelectorAll('.saves')) {
    const photos = MODE === 'sound' ? [] : row.querySelectorAll('.photo');
    for (const b of photos.length ? photos : [row.querySelector('.save')]) if (b) { await b.save(); await wait(400); }
  }
  saveAllBtn.disabled = false;
});

// Opened from the phone's Share menu (installed web app).
const q = new URLSearchParams(location.search);
const shared = ['url', 'text', 'title'].map(k => q.get(k) || '').join(' ');
if (findLinks(shared).length) {
  box.value = findLinks(shared).join('\n');
  history.replaceState(null, '', location.pathname);
  run(box.value);
}

// Chrome and Edge tell the page when it can be put on the home screen.
let installEvent;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; $('add').hidden = false; });
$('add').addEventListener('click', () => { $('add').hidden = true; installEvent?.prompt(); });

$('share').addEventListener('click', async () => {
  const url = document.querySelector('link[rel=canonical]').href;
  try {
    if (navigator.share) await navigator.share({ title: document.title, url });
    else { await navigator.clipboard.writeText(url); say(url + ' ✓'); }
  } catch { /* closed by the visitor */ }
});

// Offer the visitor's own language. No redirect, so every language stays reachable.
for (const code of navigator.languages || []) {
  let k = code.toLowerCase().split('-')[0];
  k = { tl: 'fil', in: 'id' }[k] || k;
  if (k === document.documentElement.lang) break;
  const link = document.querySelector(`.langs a[hreflang="${k}"]`);
  if (link) {
    const a = el('a', '', link.dataset.tip);
    a.href = link.href; a.lang = k;
    $('tip').append(a);
    $('tip').hidden = false;
    break;
  }
}

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register(document.documentElement.dataset.root + 'sw.js').catch(() => {});
