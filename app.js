'use strict';
// VidGrab Web. Runs fully in the visitor's browser: the link goes to TikWM, the file comes from TikTok's file servers.
const TIKWM = 'https://www.tikwm.com';
const MAX_LINKS = 100;

const T = JSON.parse(document.getElementById('i18n').textContent);
const $ = id => document.getElementById(id);
const wait = ms => new Promise(r => setTimeout(r, ms));
const MODE = document.documentElement.dataset.mode; // video, sound, photo, story, ring or score: what this page puts first
const LANG = document.documentElement.lang.replace('ur-Latn', 'en-GB'), // Roman Urdu writes numbers and dates the English way
  calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const list = $('results'), form = $('form'), box = $('links'), statusLine = $('status'), saveAllBtn = $('saveall');

const LINK = /(?:https?:\/\/)?(?:(?:www|m)\.tiktok\.com\/[^\s"'<>]+|(?:vm|vt)\.tiktok\.com\/[^\s"'<>]+)/gi;

function findLinks(text) {
  const out = new Set();
  for (const m of (text || '').replace(/https?:\/\//gi, ' $&').matchAll(LINK)) {
    try {
      const u = new URL(/^https?:/i.test(m[0]) ? m[0] : 'https://' + m[0]);
      if (u.pathname.length > 1) out.add('https://' + u.hostname + u.pathname);
    } catch { /* not a link */ }
  }
  return [...out];
}

// "@name" or the address of an account: its public stories are looked up. On the Story page the @ may be left out.
function account(text) {
  const t = (text || '').trim();
  return (t.match(/^(?:https?:\/\/)?(?:www\.|m\.)?tiktok\.com\/@([\w.]{2,24})\/?(?:\?\S*)?$/i) || t.match(MODE === 'story' ? /^@?([\w.]{2,24})$/ : /^@([\w.]{2,24})$/) || [])[1] || '';
}

function say(text, bad) {
  statusLine.textContent = text || '';
  statusLine.classList.toggle('bad', !!bad);
}

// The line in the white card, between the field and the button: a phone shows it without scrolling, also above its keyboard.
function tell(text, bad) {
  say('');
  const n = $('note');
  n.textContent = text || '';
  n.classList.toggle('bad', !!bad);
  box.parentElement.classList.toggle('wrong', !!bad && !!text);
  if (bad && text) setTimeout(() => $('go').scrollIntoView({ block: 'nearest', behavior: 'instant' }), 80);  // very small phones
}
let goHtml = '';
function working(on) {
  const g = $('go');
  if (on) { goHtml ||= g.innerHTML; g.replaceChildren(el('i', 'spin'), el('span', '', T.loading)); }
  else if (goHtml) g.innerHTML = goHtml;
  g.disabled = on;
  g.classList.toggle('on', on);
  if (on && matchMedia('(pointer: coarse)').matches) box.blur();  // the keyboard would cover the result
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

const ICONS = {
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1', score: 'M12 3c1 4 6 5.5 6 11a6 6 0 0 1-12 0c0-2.5 1.5-4 2.5-5.5.5 1.5 1 2 2 2.500C10 8 10.500 5.500 12 3z', ring: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4', phone: 'M7 3h10v18H7zM11 18h2',
  text: 'M4 6h16M4 11h16M4 16h10M17 15l2 2 3-4', gif: 'M4 5h16v14H4zM9 10H7v4h2v-1.5M12 10v4M15 14v-4h2.5M15 12h2',  split: 'M6 4v16M18 4v16M10 8l4 4-4 4', globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.5 2.6 3.5 5.6 3.5 9s-1 6.4-3.5 9c-2.5-2.6-3.5-5.6-3.5-9s1-6.4 3.5-9z', play: 'M7 4.5v15l12-7.5z', heart: 'M12 20S4 15 4 9.3A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.3C20 15 12 20 12 20z'
};
function icon(name, cls) {
  const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
  if (cls) s.setAttribute('class', cls);
  p.setAttribute('d', ICONS[name]); s.append(p);
  return s;
}
function mini(name, label, action) {
  const b = el('button', 'mini');
  b.type = 'button';
  b.append(icon(name), el('span', '', label));
  b.addEventListener('click', () => action(b));
  return b;
}

// A few hearts fly up from the button when a file is saved.
// Grabby, on the link box: follows the pointer, and jumps for joy when something was saved.
const pupils = document.querySelector('.pupils');
let calmDown;
function cheer() {
  document.body.classList.add('yay');
  clearTimeout(calmDown);
  calmDown = setTimeout(() => document.body.classList.remove('yay'), 1700);
}
function glance(x, y) {
  if (!pupils) return;
  const r = pupils.getBoundingClientRect(), a = Math.atan2(y - r.top - r.height / 2, x - r.left - r.width / 2);
  pupils.style.transform = `translate(${(Math.cos(a) * 3.8).toFixed(1)}px,${(Math.sin(a) * 3.8).toFixed(1)}px)`;
}
if (!calm) addEventListener('pointermove', e => glance(e.clientX, e.clientY), { passive: true });
box.addEventListener('focus', () => { const r = box.getBoundingClientRect(); glance(r.left + 40, r.top + r.height / 2); });

function hearts(from) {
  cheer();
  if (calm) return;
  const r = from.getBoundingClientRect();
  for (let i = 0; i < 12; i++) {
    const h = icon('heart', 'heart'), a = Math.PI * (1.12 + .76 * i / 11), far = 90 + Math.random() * 90;
    h.style.cssText = `left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px;--x:${Math.cos(a) * far * 1.4}px;--y:${Math.sin(a) * far}px;--r:${Math.random() * 80 - 40}deg;--c:${i % 3 ? '#ff4672' : '#22cfd4'};animation-delay:${i * 18}ms`;
    document.body.append(h);
    setTimeout(() => h.remove(), 1500);
  }
}

const number = n => new Intl.NumberFormat(LANG, { notation: 'compact', maximumFractionDigits: 1 }).format(n);

// Who is asked, for how long, and when a source rests: sources.js.
const lookUp = (link, test) => Sources.post(link, test);

function extension(blob, kind) {
  const t = blob.type;
  if (kind === 'photo' || kind === 'cover') return t.includes('webp') ? 'webp' : t.includes('png') ? 'png' : 'jpg';
  if (kind === 'sound') return t.includes('mp4') || t.includes('m4a') ? 'm4a' : 'mp3';
  return 'mp4';
}

async function getOne(url, onProgress) {
  const stop = new AbortController();
  let timer;
  const alive = () => { clearTimeout(timer); timer = setTimeout(() => stop.abort(), 20000); }; // no data for 20 seconds
  try {
    alive();
    const res = await fetch(url, { referrerPolicy: 'no-referrer', signal: stop.signal });
    const type = res.headers.get('content-type') || '', total = +res.headers.get('content-length') || 0;
    if (!res.ok || /text|json/.test(type) || (total && total < 1000)) { stop.abort(); return null; }
    const reader = res.body.getReader(), parts = [];
    let got = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      alive();
      parts.push(value);
      got += value.length;
      onProgress(total ? Math.min(100, Math.round(got / total * 100)) : 0);
    }
    return got > 1000 && (!total || got >= total) ? new Blob(parts, { type }) : null;
  } catch { return null; } finally { clearTimeout(timer); }
}

// Now and then TikWM hands out an address that holds an empty 20 byte file, or the file server drops the request.
// Asking TikWM again gives another address, so do that before giving up.
async function getBlob(urls, onProgress, again) {
  for (let round = 0; ; round++) {
    for (const url of urls) {
      const blob = await getOne(url, onProgress);
      if (blob) return blob;
    }
    if (round === 4) return null;
    onProgress(0);
    try { const fresh = await again(); if (fresh.length) urls = fresh; } catch { await wait(1000); }
  }
}

// Every address of a post, by button.
function addresses(d) {
  const own = kind => `${TIKWM}/video/media/${kind}/${encodeURIComponent(d.id)}.mp4`, one = u => [httpsUrl(u)].filter(Boolean);
  const play = one(d.play), hd = one(d.hdplay);
  return {
    video: play.length ? [...play, own('play')] : [],
    hd: hd.length ? [...hd, own('hdplay')] : [],
    sound: one(d.music),
    cover: one(d.origin_cover || d.cover),
    photos: Array.isArray(d.images) ? d.images.map(httpsUrl).filter(Boolean) : []
  };
}

// After a save, show the Android app once under that video. It cannot be installed on an iPhone or iPad.
const isApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
// What people do here, counted without cookies: only the name of the step, once per page view, never a link or a video.
const told = new Set();
function tally(step) {
  if (told.has(step) || !window.goatcounter?.count) return;
  told.add(step);
  window.goatcounter.count({ path: 'vg-' + step, title: step, event: true });
}
function countGift() {
  const a = list.querySelector('.gift');
  a?.addEventListener('click', () => window.goatcounter?.count?.({ path: 'to-apps-after-save', event: true }));
}
function offerApp(card) {
  if (!card || list.querySelector('.friend')) return;
  const f = $('friend').content.cloneNode(true), url = document.querySelector('link[rel=canonical]').href;
  const link = encodeURIComponent(url), text = encodeURIComponent(document.querySelector('h1').textContent.trim() + ' ' + url);
  const to = { whatsapp: 'https://wa.me/?text=' + text, telegram: 'https://t.me/share/url?url=' + link, facebook: 'https://www.facebook.com/sharer/sharer.php?u=' + link };
  for (const a of f.querySelectorAll('[data-to]')) { a.href = to[a.dataset.to]; a.addEventListener('click', () => { hearts(a); tally('share-' + a.dataset.to); }); }
  const copy = f.querySelector('.copy'), word = copy.querySelector('span'), before = word.textContent;
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(url); word.textContent = T.copied + ' ✓'; hearts(copy); tally('share-copy'); setTimeout(() => { word.textContent = before; }, 2000); }
    catch { tellFriend(); }
  });
  card.after(f);
  // Our apps are for Android, so not on an iPhone or iPad.
  if (isApple) return;
  card.after($('promo').content.cloneNode(true));
  list.querySelector('.friend').after($('gift').content.cloneNode(true));
  countGift();
}

// iPhone and iPad: the share sheet has Save Video / Save Image, which puts the file straight in Photos.
// It must be opened by its own tap, so it appears as a second button once the file is here.
function photosButton(b, blob, filename) {
  if (!isApple || !navigator.canShare) return;
  const file = new File([blob], filename, { type: blob.type || 'video/mp4' });
  if (!navigator.canShare({ files: [file] })) return;
  if (b.nextElementSibling?.classList.contains('tophotos')) b.nextElementSibling.remove();
  const p = el('button', 'save tophotos', T.photos);
  p.type = 'button';
  p.addEventListener('click', () => navigator.share({ files: [file] }).catch(() => {}));
  b.after(p);
}

// A tap on the picture plays the video in the page before saving it.
function player(card, pic, urls, again) {
  const b = el('button', 'play');
  b.type = 'button';
  b.setAttribute('aria-label', '▶ ' + T.video);
  b.addEventListener('click', () => {
    for (const v of list.querySelectorAll('video')) v.pause();
    const v = document.createElement('video');
    let n = 0, rounds = 0;
    v.controls = v.playsInline = v.autoplay = true;
    v.poster = pic.querySelector('img')?.src || '';
    v.addEventListener('error', async () => {
      if (++n < urls.length) { v.src = urls[n]; return; }
      n = 0;
      if (rounds++ < 4) try { urls = await again(); } catch { urls = []; }
      if (rounds < 5 && urls.length) v.src = urls[0];
      else { v.remove(); card.classList.remove('playing'); b.remove(); }
    });
    v.src = urls[0];
    card.classList.add('playing');
    pic.append(v);
  });
  pic.append(b);
}

// The source does not say how sharp its two files are, so the browser reads it from the start of each file.
// A file is called HD only from 720 up; a smaller second file that is not sharper is left out.
function sharpness(urls) {
  return new Promise(done => {
    const v = document.createElement('video');
    let n = 0;
    const end = p => { clearTimeout(t); v.onerror = v.onloadedmetadata = null; v.removeAttribute('src'); v.load(); done(p); };
    const t = setTimeout(() => end(0), 9000);
    v.preload = 'metadata'; v.muted = true;
    v.onloadedmetadata = () => end(Math.min(v.videoWidth, v.videoHeight));
    v.onerror = () => { if (++n < urls.length) v.src = urls[n]; else end(0); };
    v.src = urls[0];
  });
}
async function measure(first, second, at, d) {
  const [p, q] = await Promise.all([sharpness(at.video), sharpness(at.hd)]);
  const call = x => `${T.video}${x >= 720 ? ' HD' : ''} · ${x}p`;
  if (p) first.rename(call(p));
  if (q) second.rename(call(q));
  if (p && q && q <= p && d.hd_size < d.size && !second.disabled && !second.classList.contains('done')) { second.remove(); refresh(); }
}

function saveButton(name, label, bytes, urls, kind, again) {
  const b = el('button', 'save ' + kind);
  b.type = 'button';
  const text = el('span', '', label), info = el('small', '', size(bytes));
  b.append(text, info);
  b.rename = t => { label = t; if (!b.disabled && !b.classList.contains('done')) text.textContent = t; };
  // The file itself, for the ZIP: nothing is saved here.
  b.grab = async () => {
    const blob = await getBlob(urls, () => {}, again);
    return blob && { blob, filename: name + '.' + extension(blob, kind) };
  };
  b.save = async () => {
    if (b.disabled) return;
    b.disabled = true;
    b.classList.remove('done');
    text.textContent = T.saving;
    const blob = await getBlob(urls, p => { b.style.setProperty('--p', p + '%'); info.textContent = p ? p + '%' : ''; }, again);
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
      tally('error-save');
      return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    const filename = a.download = name + '.' + extension(blob, kind);
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    tally('save-' + kind);
    b.classList.add('done');
    text.textContent = label + ' ✓';
    hearts(b);
    remember(b.closest('.card'));
    say(T.saved);
    if (kind !== 'sound') photosButton(b, blob, filename);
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

function fill(card, d, link) {
  card.replaceChildren();
  const at = addresses(d), cover = at.cover[0], photos = at.photos;
  const again = key => async () => addresses(await lookUp(link))[key];
  const pic = el('div', 'pic');
  if (cover) {
    const img = el('img');
    img.alt = ''; img.referrerPolicy = 'no-referrer'; img.loading = 'lazy'; img.src = cover;
    img.addEventListener('error', () => img.remove());
    pic.append(img);
  }
  if (d.duration > 0 && !photos.length) pic.append(el('span', 'time', clock(d.duration)));
  const main = el('div', 'main');
  const user = d.author?.unique_id || '';
  main.append(el('h3', '', d.title || 'TikTok ' + d.id));
  main.lastChild.dir = 'auto';
  const who = el('p', 'who'), count = (name, n) => { if (n > 0) { const s = el('span'); s.append(icon(name), number(n)); who.append(s); } };
  if (user) { const b = el('bdi', '', '@' + user); b.dir = 'ltr'; who.append(b); }
  count('play', d.play_count); count('heart', d.digg_count);
  if (d.create_time) who.append(el('span', '', new Intl.DateTimeFormat(LANG, { dateStyle: 'medium' }).format(d.create_time * 1000)));
  main.append(who);
  card.post = { l: link, t: (d.title || '@' + user).slice(0, 80), d, cover };
  const name = ('VidGrab-' + (user || 'video') + '-' + d.id).replace(/[^\w.-]+/g, '_');
  const row = el('div', 'saves');
  if (photos.length) {
    if (photos.length > 1) row.append(allButton(row, photos.length));
    row.append(...filmButton(p => slideshow(photos, again('photos'), at.sound, again('sound'), d.music_info?.duration, p), name));
    photos.forEach((u, i) => {
      const b = saveButton(`${name}-${i + 1}`, `${T.photo} ${i + 1}`, 0, [u], 'photo', async () => [(await again('photos')())[i]].filter(Boolean)), img = el('img');
      img.alt = ''; img.referrerPolicy = 'no-referrer'; img.loading = 'lazy'; img.src = u;
      img.addEventListener('error', () => img.remove());
      b.prepend(img);
      row.append(b);
    });
  } else {
    if (at.video.length) { row.append(saveButton(name, T.video, d.size, at.video, 'video', again('video'))); player(card, pic, at.video, again('video')); }
    if (at.hd.length && d.hd_size !== d.size) {
      row.append(saveButton(name + '-hd', T.video + ' 2', d.hd_size, at.hd, 'video', again('hd')));
      if (at.video.length) measure(...row.querySelectorAll('.save.video'), at, d);
    }
  }
  if (at.sound.length) row[MODE === 'sound' ? 'prepend' : 'append'](saveButton(name + '-sound', T.sound, 0, at.sound, 'sound', again('sound')));
  if (cover && !photos.length) row[MODE === 'photo' ? 'prepend' : 'append'](saveButton(name + '-cover', T.cover, 0, [cover], 'cover', again('cover')));
  main.append(row);
  const extra = el('div', 'extra');
  if (d.play_count > 0) {
    const b = mini('score', T.score, b => scoreCard(card, d, cover, b));
    b.classList.add('rank');
    extra.append(b);
  }
  if (at.sound.length) {
    const b = mini('ring', T.cut, b => cutter(card, name, at.sound, again('sound'), b));
    b.classList.add('cut');
    extra.append(b);
  }
  if (at.video.length && !photos.length && window.OfflineAudioContext) extra.append(mini('text', T.words, async b => {
    try { await helper('words.js'); } catch { say(T.err_net, true); return; }
    words(card, name, at.video, again('video'), b, d.title);
  }));
  if (at.video.length && !photos.length && d.duration > 15 && window.VideoEncoder && window.VideoFrame) extra.append(mini('split', T.wstatus + ' · 0.2 MB', async b => {
    try { await helper('status.js'); } catch { say(T.err_net, true); return; }
    statusParts(card, name, at.video, again('video'), b);
  }));
  if (at.video.length && !photos.length) extra.append(mini('gif', T.wgif, async b => {
    try { await helper('gif.js'); } catch { say(T.err_net, true); return; }
    gifPanel(card, name, at.video, again('video'), b);
  }));
  if (d.title) extra.append(mini('globe', T.wtr, async b => {
    try { await helper('words.js'); } catch { say(T.err_net, true); return; }
    translate(card, d.title, b);
  }));
  if (d.title) extra.append(mini('copy', T.copy, async b => {
    try { await navigator.clipboard.writeText(d.title); b.lastChild.textContent = T.copied + ' ✓'; setTimeout(() => { b.lastChild.textContent = T.copy; }, 2000); }
    catch { say(T.err_paste, true); }
  }));
  if (!matchMedia('(pointer: coarse)').matches) extra.append(mini('phone', T.phone, b => phoneCode(main, link, b)));
  main.append(extra);
  card.append(pic, main);
  if (MODE === 'score') { main.insertBefore(extra, row); extra.querySelector('.rank')?.click(); }
  if (MODE === 'ring') { main.insertBefore(extra, row); extra.querySelector('.cut')?.click(); }
}

// ---------- open the same post on a phone ----------
// Parts that few visitors need are fetched when they are first used.
const helpers = {};
const helper = file => helpers[file] ||= new Promise((ok, no) => {
  const s = document.createElement('script');
  s.src = document.documentElement.dataset.root + file + '?v=' + new URL(document.querySelector('script[src*="app.js"]').src).searchParams.get('v');
  s.onload = ok; s.onerror = () => { delete helpers[file]; s.remove(); no(); };
  document.head.append(s);
});
async function phoneCode(main, link, b) {
  const open = main.querySelector('.scan');
  if (open) { open.remove(); b.setAttribute('aria-expanded', 'false'); return; }
  try { await helper('qr.js'); } catch { say(T.err_net, true); return; }
  if (main.querySelector('.scan')) return;
  // After the #, so the link is never sent to the server that hosts this page.
  const m = QR.encode(document.querySelector('link[rel=canonical]').href + '#' + link), c = el('canvas'), g = c.getContext('2d'), k = 4;
  c.width = c.height = (m.length + 8) * k;
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#000';
  m.forEach((row, y) => row.forEach((on, x) => on && g.fillRect((x + 4) * k, (y + 4) * k, k, k)));
  const box = el('div', 'panel scan');
  box.append(c, el('p', '', T.scan));
  main.append(box);
  b.setAttribute('aria-expanded', 'true');
}

// ---------- viral score ----------
// Reactions for every 100 views, on a curve that never quite reaches 100: 5 gives 43, 10 gives 67, 20 gives 89.
const reactions = d => ['digg_count', 'comment_count', 'share_count', 'collect_count'].reduce((n, k) => n + (d[k] > 0 ? d[k] : 0), 0) / d.play_count * 100;
const exact = rate => Math.max(1, Math.min(99, 100 * (1 - Math.exp(-rate / 9)))), scoreOf = rate => Math.round(exact(rate));
const scorePage = () => new URL((MODE === 'video' ? './' : '../') + 'viral-score/', document.querySelector('link[rel=canonical]').href).href;

// The picture behind a card, blurred and shaded. Returns the picture itself, or nothing when it cannot be read.
async function picture(cover) {
  if (cover) try { return await createImageBitmap(await (await fetch(cover, { referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(8000) })).blob()); } catch { /* the card also works without it */ }
}
function drawIn(g, pic, x, y, w, h, grow = 1) {
  const k = Math.max(w / pic.width, h / pic.height) * grow;
  g.drawImage(pic, x + (w - pic.width * k) / 2, y + (h - pic.height * k) / 2, pic.width * k, pic.height * k);
}
// Blurring is slow, so it is done once and small.
function soften(pic, w, h) {
  const c = el('canvas'), g = c.getContext('2d');
  c.width = w / 4; c.height = h / 4;
  g.filter = 'blur(7px)';
  drawIn(g, pic, 0, 0, c.width, c.height, 1.1);
  return c;
}
function fitText(g, text, width, size, weight) {
  do { g.font = `${weight} ${size}px system-ui,"Segoe UI",Roboto,"Noto Sans",sans-serif`; size -= 2; } while (g.measureText(text).width > width && size > 18);
}
// Both cards are 1080 x 1350. In a clip they stand in the middle of a tall picture, so the background reaches `more` further up and down.
// p runs from 0 to 1 while the numbers count up; end is the last moment, when the result appears.
function drawScore(g, post, p = 1, end = 1, more = 0) {
  const { d, pic, score, rate } = post;
  const W = 1080, H = 1350, mid = W / 2;
  if (document.documentElement.dir === 'rtl') g.direction = 'rtl';
  g.fillStyle = '#07131c'; g.fillRect(0, -more, W, H + 2 * more);
  if (pic) g.drawImage(post['soft' + more] ||= soften(pic, W, H + 2 * more), 0, -more, W, H + 2 * more);
  const shade = g.createLinearGradient(0, 0, W, H);
  shade.addColorStop(0, 'rgba(5,66,78,.84)'); shade.addColorStop(.5, 'rgba(7,19,28,.8)'); shade.addColorStop(1, 'rgba(110,8,48,.86)');
  g.fillStyle = shade; g.fillRect(0, -more, W, H + 2 * more);
  g.textAlign = 'center'; g.fillStyle = '#fff';
  fitText(g, T.score, 900, 76, 800); g.fillText(T.score, mid, 132);
  const user = d.author?.unique_id ? '@' + d.author.unique_id : '';
  g.save(); g.direction = 'ltr'; g.fillStyle = '#b9d3da'; fitText(g, user, 900, 46, 600); g.fillText(user, mid, 200); g.restore();
  // the ring
  const y = 520, r = 236, from = Math.PI * .75, all = Math.PI * 1.5, paint = g.createLinearGradient(mid - r, y, mid + r, y);
  paint.addColorStop(0, '#35e4e0'); paint.addColorStop(.55, '#8a7bff'); paint.addColorStop(1, '#ff4672');
  g.lineCap = 'round'; g.lineWidth = 46;
  g.strokeStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.arc(mid, y, r, from, from + all); g.stroke();
  g.strokeStyle = paint; g.beginPath(); g.arc(mid, y, r, from, from + Math.max(.001, all * score * p / 100)); g.stroke();
  g.save(); g.direction = 'ltr'; g.fillStyle = '#fff'; g.font = '800 226px system-ui,"Segoe UI",Roboto,sans-serif'; g.fillText(Math.round(score * p), mid, y + 74);
  g.fillStyle = '#b9d3da'; g.font = '600 50px system-ui,"Segoe UI",Roboto,sans-serif'; g.fillText('/ 100', mid, y + 146); g.restore();
  g.globalAlpha = end;
  const level = T.levels[score < 35 ? 0 : score < 60 ? 1 : score < 80 ? 2 : 3];
  g.fillStyle = '#fff'; fitText(g, level, 800, 72, 800); g.fillText(level, mid, y + 292);
  g.fillStyle = '#b9d3da'; const line = `${new Intl.NumberFormat(LANG, { maximumFractionDigits: 1 }).format(rate)} ${T.rate}`; fitText(g, line, 940, 40, 500); g.fillText(line, mid, y + 352);
  g.globalAlpha = 1;
  [[T.views, d.play_count], [T.likes, d.digg_count], [T.comments, d.comment_count], [T.shares, d.share_count]].forEach(([name, n], i) => {
    const x = 60 + i * 243;
    g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.roundRect ? g.roundRect(x, 922, 231, 138, 30) : g.rect(x, 922, 231, 138); g.fill();
    g.fillStyle = '#fff'; fitText(g, number(n || 0), 200, 54, 800); g.fillText(number(n || 0), x + 115, 990);
    g.fillStyle = '#b9d3da'; fitText(g, name, 205, 32, 500); g.fillText(name, x + 115, 1036);
  });
  g.fillStyle = '#fff'; fitText(g, T.beat, 940, 66, 800); g.fillText(T.beat, mid, 1168);
  g.save(); g.direction = 'ltr'; g.fillStyle = '#7ff7e6'; fitText(g, scorePage().replace('https://', ''), 980, 36, 600); g.fillText(scorePage().replace('https://', '').replace(/\/$/, ''), mid, 1262); g.restore();
}
function still(draw, post) {
  const c = el('canvas');
  c.width = 1080; c.height = 1350;
  draw(c.getContext('2d'), post);
  return c;
}
// Share and save buttons under a card.
function shareRow(blob, name, text, link) {
  const row = el('div', 'saves'), share = el('button', 'save main1', T.sharescore), keep = el('button', 'save', T.savepic), file = new File([blob], name, { type: 'image/jpeg' });
  share.type = keep.type = 'button';
  const save = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); };
  share.addEventListener('click', async () => {
    try {
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], text: text + ' ' + link });
      else if (navigator.share) await navigator.share({ text, url: link });
      else { save(); await navigator.clipboard.writeText(text + ' ' + link); say(T.copied + ' ✓'); }
      hearts(share);
    } catch { /* closed by the visitor */ }
  });
  keep.addEventListener('click', () => { save(); keep.textContent = T.savepic + ' ✓'; hearts(keep); });
  row.append(share, keep);
  return row;
}
// ---------- the card as a short clip with sound, for TikTok, Shorts and status ----------
const ease = x => 1 - (1 - Math.max(0, Math.min(1, x))) ** 3;
function tune(a) {
  const note = (at, pitch, long, loud, kind = 'triangle') => {
    const o = a.createOscillator(), v = a.createGain();
    o.type = kind; o.frequency.value = pitch;
    v.gain.setValueAtTime(loud, at); v.gain.exponentialRampToValueAtTime(.001, at + long);
    o.connect(v).connect(a.destination); o.start(at); o.stop(at + long);
  };
  note(.5, 110, .5, .6); // the two pictures meet
  for (let i = 0; i < 22; i++) note(1.1 + i * .1, 440 + i * 26, .07, .12, 'square'); // the numbers count up
  [523, 659, 784, 1047].forEach((f, i) => note(3.5 + i * .09, f, 1.6, .2)); // the result
}
const film = (draw, post, onProgress) => Clip.make(6.5, (g, t) => {
  const more = 285; // 720 x 1280, with the card in the middle
  g.setTransform(2 / 3, 0, 0, 2 / 3, 0, more * 2 / 3);
  draw(g, post, ease((t - 1.1) / 2.2), ease((t - 3.4) / .5), more, ease(t / .6));
}, tune, onProgress);
// A photo post as one video with its own sound: three seconds for each picture, on a blurred copy of itself.
async function slideshow(photos, againPhotos, sound, againSound, long, onProgress) {
  const n = photos.length, each = n > 1 ? 3 : Math.max(5, Math.min(15, long || 8)), files = [], ready = new Map();
  for (let i = 0; i < n; i++) {
    const blob = await getBlob([photos[i]], () => {}, async () => [(await againPhotos())[i]].filter(Boolean));
    if (!blob) throw new Error('photo');
    files.push(blob);
  }
  const music = sound.length ? await getBlob(sound, () => {}, againSound) : null;
  const slide = async i => {
    if (!ready.has(i)) {
      const pic = await createImageBitmap(files[i]), c = el('canvas'), g = c.getContext('2d'), k = Math.min(720 / pic.width, 1280 / pic.height);
      c.width = 720; c.height = 1280;
      g.drawImage(soften(pic, 720, 1280), 0, 0, 720, 1280);
      g.drawImage(pic, (720 - pic.width * k) / 2, (1280 - pic.height * k) / 2, pic.width * k, pic.height * k);
      pic.close();
      ready.set(i, c);
      ready.delete(i - 2); // a long post must not fill the memory of a phone
    }
    return ready.get(i);
  };
  return Clip.make(n * each, async (g, t) => {
    const i = Math.min(n - 1, Math.floor(t / each)), come = i ? ease((t - i * each) / .45) : 1;
    if (come < 1) g.drawImage(await slide(i - 1), -720 * come, 0);
    g.drawImage(await slide(i), 720 * (1 - come), 0);
  }, async a => {
    if (!music) return;
    const s = a.createBufferSource(), v = a.createGain(), end = n * each;
    s.buffer = await a.decodeAudioData(await music.arrayBuffer());
    s.loop = true;
    v.gain.setValueAtTime(1, end - .8); v.gain.linearRampToValueAtTime(0, end);
    s.connect(v).connect(a.destination); s.start();
  }, onProgress, n > 12 ? 15 : 30);
}
function filmButton(make, name) {
  if (!window.VideoEncoder) return [];
  const b = el('button', 'save film', T.vs[5]);
  b.type = 'button';
  b.hidden = true;
  helper('clip.js').then(() => Clip.pick()).then(ok => { b.hidden = !ok; }).catch(() => {});
  b.addEventListener('click', async () => {
    b.disabled = true;
    try {
      const blob = await make(p => { b.textContent = `${T.vs[5]} ${p}%`; b.style.setProperty('--p', p + '%'); }), a = document.createElement('a');
      if (blob.size < 1000) throw new Error('empty');
      a.href = URL.createObjectURL(blob); a.download = name + '.mp4';
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      b.textContent = T.vs[5] + ' ✓';
      say(T.saved); hearts(b); photosButton(b, blob, name + '.mp4');
    } catch { b.textContent = T.vs[5]; say(T.err_save, true); }
    b.disabled = false;
    b.style.removeProperty('--p');
  });
  return [b];
}
const toJpeg = c => new Promise(r => c.toBlob(r, 'image/jpeg', .9));

async function scoreCard(card, d, cover, b) {
  const main = card.querySelector('.main'), open = main.querySelector('.score');
  if (open) { open.remove(); b.setAttribute('aria-expanded', 'false'); return; }
  if (b.disabled) return;
  b.disabled = true;
  const rate = reactions(d), score = scoreOf(rate), post = { d, score, rate, pic: await picture(cover) }, c = still(drawScore, post), blob = await toJpeg(c);
  b.disabled = false;
  b.setAttribute('aria-expanded', 'true');
  c.setAttribute('role', 'img');
  c.setAttribute('aria-label', `${T.score}: ${score} / 100`);
  const box = el('div', 'panel score'), row = shareRow(blob, `viral-score-${score}.jpg`, `${T.score}: ${score}/100. ${T.beat}`, `${scorePage()}#beat=${score}`), fight = el('button', 'save fight', '⚔ ' + T.vs[0]);
  fight.type = 'button';
  fight.addEventListener('click', () => callOut(card.post.l, d, score));
  row.append(...filmButton(p => film(drawScore, post, p), `viral-score-${score}`), fight);
  // Came from a friend's challenge: say who is ahead.
  if (friend) box.append(el('p', 'verdict' + (score > friend ? ' won' : ''), `${score} : ${friend} · ${T.vs[score > friend ? 3 : score < friend ? 4 : 2]}`));
  box.append(c, row);
  main.querySelector('.extra').after(box);
  if (score >= 60) hearts(c);
}

// ---------- two videos against each other ----------
let rival = ''; // the first video, while the page waits for the link of the second
function callOut(link, d, score) {
  rival = link;
  document.querySelector('.dare')?.remove();
  const p = el('p', 'dare vs'), who = el('bdi', '', d.author?.unique_id ? '@' + d.author.unique_id : 'TikTok');
  p.append(who, ` ${score} ⚔ ?`);
  form.prepend(p);
  box.value = '';
  grow();
  p.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' });
  box.focus({ preventScroll: true });
}
function drawDuel(g, two, p = 1, end = 1, more = 0, come = 1) {
  const W = 1080, H = 1350, mid = W / 2, font = 'system-ui,"Segoe UI",Roboto,sans-serif', best = Math.sign(two[0].score - two[1].score);
  if (document.documentElement.dir === 'rtl') g.direction = 'rtl';
  g.fillStyle = '#ff8562'; g.fillRect(0, -more, W, H + 2 * more);
  g.fillStyle = '#8a7bff'; g.beginPath(); g.moveTo(W * .62 + more * .178, -more); g.lineTo(W, -more); g.lineTo(W, H + more); g.lineTo(W * .38 - more * .178, H + more); g.fill();
  g.textAlign = 'center'; g.fillStyle = '#14121f';
  fitText(g, T.score, 960, 72, 800); g.fillText(T.score, mid, 92);
  two.forEach((x, i) => {
    const wins = end > 0 && best && (best > 0) === !i, w = 440, h = 590, left = (i ? 580 : 60) + (i ? 1 : -1) * (1 - come) * 560, top = 230, middle = left + w / 2;
    g.save();
    g.beginPath(); g.roundRect ? g.roundRect(left, top, w, h, 44) : g.rect(left, top, w, h);
    g.lineWidth = wins ? 26 : 14; g.strokeStyle = wins ? '#ffd43f' : '#14121f'; g.stroke();
    g.fillStyle = '#14121f'; g.fill(); g.clip();
    if (x.pic) drawIn(g, x.pic, left, top, w, h);
    g.restore();
    if (wins) { // the crown
      const y = top + 14 - (1 - end) * 260;
      g.fillStyle = '#ffd43f'; g.strokeStyle = '#14121f'; g.lineWidth = 10; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(middle - 86, y); g.lineTo(middle - 104, y - 92); g.lineTo(middle - 46, y - 48); g.lineTo(middle, y - 112); g.lineTo(middle + 46, y - 48); g.lineTo(middle + 104, y - 92); g.lineTo(middle + 86, y); g.closePath(); g.stroke(); g.fill();
    }
    g.save(); g.direction = 'ltr'; g.fillStyle = '#14121f';
    const user = x.d.author?.unique_id ? '@' + x.d.author.unique_id : 'TikTok';
    fitText(g, user, w, 44, 700); g.fillText(user, middle, top + h + 72);
    fitText(g, String(x.score), w - 20, 190, 800); g.fillText(p < 1 ? Math.round(x.score * p) : x.score, middle, top + h + 238);
    g.restore();
    if (wins) { fitText(g, T.vs[1], w - 60, 48, 800); g.fillStyle = '#14121f'; g.fillText(T.vs[1], middle, top + h + 306); }
  });
  if (!best && end > 0) { g.fillStyle = '#14121f'; fitText(g, T.vs[2], 500, 56, 800); g.fillText(T.vs[2], mid, 1130); }
  g.fillStyle = '#e5134a'; g.strokeStyle = '#fff'; g.lineWidth = 12; g.beginPath(); g.arc(mid, 525, 82 * come, 0, 7); g.fill(); g.stroke();
  g.fillStyle = '#fff'; g.save(); g.direction = 'ltr'; g.font = `800 ${Math.round(72 * come) || 1}px ${font}`; g.fillText('VS', mid, 551); g.restore();
  g.fillStyle = '#14121f'; g.fillRect(0, 1196, W, 154 + more);
  g.fillStyle = '#fff'; fitText(g, T.beat, 960, 52, 800); g.fillText(T.beat, mid, 1262);
  const at = scorePage().replace('https://', '').replace(/\/$/, '');
  g.save(); g.direction = 'ltr'; g.fillStyle = '#2fe3d5'; fitText(g, at, 980, 34, 600); g.fillText(at, mid, 1316); g.restore();
}
async function duel(cards) {
  const all = cards.map(c => c.post).filter(p => p?.d?.play_count > 0).map(p => ({ ...p, score: scoreOf(reactions(p.d)) }));
  if (all.length < 2) return;
  // Three or more: the two best fight, and everybody gets a place in the list.
  if (all.length > 2) all.sort((a, b) => exact(reactions(b.d)) - exact(reactions(a.d)));
  const two = all.slice(0, 2);
  // The same whole number twice: one decimal shows who is really ahead.
  if (two[0].score === two[1].score) for (const x of two) x.score = Math.round(exact(reactions(x.d)) * 10) / 10;
  await Promise.all(two.map(async x => { x.pic = await picture(x.cover); }));
  const c = still(drawDuel, two), li = el('li', 'card duel'), blob = await toJpeg(c), [a, b] = two, result = a.score === b.score ? T.vs[2] : `${T.vs[1]}: @${(a.score > b.score ? a : b).d.author?.unique_id || 'TikTok'}`;
  c.setAttribute('role', 'img');
  c.setAttribute('aria-label', `${a.score} : ${b.score}. ${result}`);
  // Both links go after the #, so a friend sees the same battle and the site's server never gets them.
  const row = shareRow(blob, `battle-${a.score}-${b.score}.jpg`, `${a.score} : ${b.score}. ${result}. ${T.beat}`, `${scorePage()}#${encodeURIComponent(a.l + ' ' + b.l)}`);
  row.append(...filmButton(p => film(drawDuel, two, p), `battle-${a.score}-${b.score}`));
  li.append(c, row);
  if (all.length > 2) {
    const places = el('ol', 'places');
    all.forEach(x => { const p = el('li'), name = el('span', '', x.t); name.dir = 'auto'; p.append(name, el('b', '', String(x.score))); places.append(p); });
    li.append(places);
  }
  list.prepend(li);
  say(`${a.score} : ${b.score} · ${result}`);
  li.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' });
  if (a.score !== b.score) hearts(c);
}

// Opened from a friend's challenge.
let friend = 0;
function dare() {
  const n = +(location.hash.match(/^#beat=(\d{1,2})$/) || [])[1];
  if (!n) return;
  friend = n;
  document.querySelector('.dare')?.remove();
  form.prepend(el('p', 'dare', T.friend.replace('{n}', n)));
}

// ---------- ringtone ----------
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

// ---------- the last posts saved, kept only in this browser ----------
const recentBox = $('recent');
const recall = () => { try { const x = JSON.parse(localStorage.vgRecent || '[]'); return Array.isArray(x) ? x.filter(p => p && findLinks(p.l).length) : []; } catch { return []; } };
function showRecent() {
  const posts = recall();
  recentBox.hidden = !posts.length;
  recentBox.querySelector('.rlist').replaceChildren(...posts.map(p => {
    const b = el('button', '', p.t || p.l);
    b.type = 'button'; b.dir = 'auto';
    b.addEventListener('click', () => { box.value = p.l; grow(); run(p.l); });
    return b;
  }));
}
function remember(card) {
  if (!card?.post) return;
  try { localStorage.vgRecent = JSON.stringify([{ l: card.post.l, t: card.post.t }, ...recall().filter(p => p.l !== card.post.l)].slice(0, 12)); } catch { return; }
  showRecent();
}
$('forget').addEventListener('click', () => { try { localStorage.removeItem('vgRecent'); } catch { /* storage is off */ } showRecent(); });

const ERR = { net: 'err_net', busy: 'err_busy', fail: 'err_fail', down: 'wdown' };
async function load(card, link, test) {
  card.className = 'card loading';
  delete card.dataset.down;
  card.replaceChildren(el('div', 'pic'), el('div', 'main'));
  card.lastChild.append(el('p', 'user', T.loading), el('p', 'link2', link));
  try {
    fill(card, await lookUp(link, test), link);
    card.className = 'card';
    tally('found');
    return true;
  } catch (e) {
    tally('error-' + (ERR[e.message] ? e.message : 'other'));
    card.className = 'card failed';
    const main = el('div', 'main'), again = el('button', 'again', T.retry);
    again.type = 'button';
    again.addEventListener('click', () => load(card, link, true).then(ok => { refresh(); if (ok) tryAll(); }));
    main.append(el('p', 'why', MODE === 'story' && e.message === 'fail' ? T.nostory : T[ERR[e.message] || 'err_fail']), el('p', 'link2', link), again);
    if (e.message === 'down') { card.dataset.down = link; main.children[1].after(el('p', 'user', T.wsaveapp)); later(); }
    card.replaceChildren(main);
    if (MODE !== 'story') watchHere(card, link);
    return false;
  }
}

// The service was down: the links stay. After its rest one of them is asked again, and once that works the others get
// one button. Nothing is asked while the page is hidden, and after five rests only the visitor can try.
let test, rests = 0;
function later() {
  clearTimeout(test);
  if (rests >= 5) return;
  test = setTimeout(async () => {
    const card = list.querySelector('.card[data-down]');
    if (!card) return;
    if (busy || document.hidden) { later(); return; }
    rests++;
    if (await load(card, card.dataset.down, true)) { rests = 0; refresh(); tryAll(); }
  }, Sources.REST + 1000);
}
function tryAll() {
  const left = () => [...list.querySelectorAll('.card[data-down]')];
  document.querySelector('.tryall')?.remove();
  if (!left().length) return;
  const b = el('button', 'again tryall', T.wtryall);
  b.type = 'button';
  b.addEventListener('click', async () => {
    b.remove();
    if (busy) return;
    busy = true; working(true);
    for (const c of left()) if (!await load(c, c.dataset.down, true)) break;
    busy = false; working(false); refresh(); tryAll();
  });
  list.before(b);
}

// When the file cannot be found, TikTok's own player still lets the visitor watch the video here.
async function watchHere(card, link) {
  try {
    const res = await fetch('https://www.tiktok.com/oembed?url=' + encodeURIComponent(link), { signal: AbortSignal.timeout(10000), referrerPolicy: 'no-referrer' });
    if (!res.ok) return;
    const o = await res.json(), id = (o.html || '').match(/player\/v1\/(\d+)/)?.[1] || (o.html || '').match(/data-video-id="(\d+)"/)?.[1];
    if (!id || !card.classList.contains('failed') || !card.isConnected) return;
    const box = el('div', 'tt');
    const head = el('p', 'user');
    if (o.author_name) head.append(el('bdi', '', '@' + (o.author_unique_id || o.author_name)));
    if (o.title) head.append(' ', o.title.slice(0, 140));
    const frame = el('iframe');
    frame.src = 'https://www.tiktok.com/player/v1/' + id + '?music_info=1&description=1';
    frame.title = o.title || 'TikTok';
    frame.loading = 'lazy';
    frame.allow = 'fullscreen; encrypted-media; picture-in-picture';
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    // Only after a tap: for a deleted or private video the player is an empty black box.
    const b = el('button', 'again', '▶ TikTok');
    b.type = 'button';
    b.addEventListener('click', () => { b.remove(); box.append(head, frame); card.firstChild.append(box); });
    card.firstChild.append(b);
  } catch { /* nothing more to show */ }
}

function refresh() {
  saveAllBtn.hidden = list.querySelectorAll('.card:not(.failed) .main > .saves').length < 2;
  zipBtn.hidden = !window.Blob || allFiles().length < 2;  // two links, or one slideshow with several pictures
}

let busy = false;
// On a phone the result starts below the screen, so bring it into view.
function show(card) {
  if (card.getBoundingClientRect().bottom <= innerHeight) return;
  box.blur();
  $('results').previousElementSibling.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' });
}
async function stories(name) {
  tally('start-story-name');
  busy = true;
  hush();
  working(true);
  list.replaceChildren();
  refresh();
  tell('');
  try {
    const seen = new Set(), found = ((await Sources.stories(name)).videos || []).filter(d => d?.video_id && !seen.has(d.video_id) && seen.add(d.video_id));
    for (const d of found) {
      const card = el('li', 'card');
      fill(card, { ...d, id: d.video_id }, `https://www.tiktok.com/@${name}/video/${d.video_id}`);
      list.append(card);
    }
    if (found.length) say(`@${name}: ${found.length} ✓`); else tell(T.nostory, true);
    if (found.length) show(list.firstChild);
  } catch (e) { tell(e.message === 'fail' ? T.nostory : T[ERR[e.message] || 'err_net'], true); }
  busy = false;
  working(false);
  refresh();
}
async function run(text) {
  if (busy) return;
  const name = account(text);
  if (name) return stories(name);
  let links = findLinks(text);
  if (!links.length) { tally('error-no-link'); tell(MODE === 'story' ? T.nostory : T.err_none, true); if (matchMedia('(hover:hover)').matches) box.focus({ preventScroll: true }); return; }
  const battle = !!rival || (MODE === 'score' && links.length > 1);
  if (rival) { links = [...new Set([rival, ...links])]; rival = ''; document.querySelector('.dare.vs')?.remove(); }
  const over = links.length > MAX_LINKS;
  ran = box.value; seen(ran);
  links = links.slice(0, MAX_LINKS);
  tally('start-' + (MODE || 'video'));
  clearTimeout(test); rests = 0; document.querySelector('.tryall')?.remove();
  busy = true;
  hush();
  working(true);
  list.replaceChildren();
  refresh();
  const cards = links.map(() => { const c = el('li', 'card waiting', T.queued); list.append(c); return c; });
  let ok = 0;
  for (let i = 0; i < links.length; i++) {
    tell(links.length > 1 ? `${i + 1} / ${links.length}` : '');
    if (await load(cards[i], links[i])) ok++;
    if (i === 0) show(cards[0]);
  }
  tell('');
  say(over ? T.max : links.length > 1 ? `${ok} / ${links.length}` + (ok === links.length ? ' ✓' : '') : '', over);
  busy = false;
  working(false);
  refresh();
  if (battle) {
    try { await duel(cards); } catch { /* the battle card is extra */ }
    // Three or more videos: one report for all of them.
    if (MODE === 'score' && ok >= 3) helper('report.js').then(() => profileReport(cards)).catch(() => {});
  }
}

// The box grows with the list of links.
// While it holds something, the Paste button is the Clear button.
const canRead = !!navigator.clipboard?.readText, pasteBtn = $('paste');
function grow() {
  box.classList.toggle('one', !!box.value && !/\s/.test(box.value.trim()));
  box.style.height = 'auto'; box.style.height = Math.max(48, box.scrollHeight) + 'px';
  const full = !!box.value.trim();
  pasteBtn.classList.toggle('full', full);
  pasteBtn.hidden = !full && !canRead;
}
box.addEventListener('input', () => { grow(); if ($('note').textContent && !busy) tell(''); });

form.addEventListener('submit', e => { e.preventDefault(); run(box.value); });
box.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); run(box.value); } });
box.addEventListener('paste', () => setTimeout(() => { tally('paste-hand'); if (account(box.value) || findLinks(box.value).length) run(box.value); }, 0));

pasteBtn.addEventListener('click', async () => {
  if (pasteBtn.classList.contains('full')) { seen(box.value); box.value = ''; grow(); tell('');
    if (matchMedia('(hover:hover)').matches) box.focus();  // on a phone that would only open the keyboard over the page
    return;
  }
  try { box.value = await navigator.clipboard.readText(); tally('paste-button'); seen(box.value); grow(); run(box.value); }
  catch { box.focus(); tell(T.err_paste, true); }
});
grow();

// A copied TikTok link is put in the box when the page opens or is returned to. Only where the visitor has already
// allowed reading the clipboard (the browser asks at the first tap on Paste); never asks by itself. Anything that is
// not a TikTok link is ignored, and a link that was used or cleared does not come back.
const key = text => findLinks(text).join(' ');
function seen(text) { const k = key(text); if (k) try { sessionStorage.setItem('clip', k); } catch { /* private mode */ } }
let ran = '';
async function autoPaste() {
  if (!canRead || busy || document.hidden || !document.hasFocus() || (box.value.trim() && box.value !== ran)) return;
  try {
    if ((await navigator.permissions.query({ name: 'clipboard-read' })).state !== 'granted') return;
    const k = key(await navigator.clipboard.readText());
    if (!k || k === sessionStorage.getItem('clip') || k === key(box.value) || busy || (box.value.trim() && box.value !== ran)) return;
    box.value = k.replaceAll(' ', '\n');
    seen(k); grow(); tally('paste-auto');
    const b = box.parentElement;
    b.classList.remove('got'); void b.offsetWidth; b.classList.add('got');
  } catch { /* this browser does not allow it */ }
}
addEventListener('focus', autoPaste);
document.addEventListener('visibilitychange', autoPaste);

// The same files as "Save all", in one ZIP.
const zipBtn = el('button', '', T.wzip);
zipBtn.type = 'button'; zipBtn.id = 'savezip'; zipBtn.hidden = true;
saveAllBtn.after(zipBtn);
const allFiles = () => [...list.querySelectorAll('.main > .saves')].flatMap(row => {
  const photos = MODE === 'sound' || MODE === 'ring' ? [] : [...row.querySelectorAll('.photo')];
  return photos.length ? photos : [row.querySelector(MODE === 'ring' ? '.save.sound' : '.save')].filter(Boolean);
}).filter(b => b.grab);
zipBtn.addEventListener('click', async () => {
  try { await helper('zip.js'); } catch { say(T.err_net, true); return; }
  tally('save-zip');
  saveZip(allFiles(), zipBtn);
});
saveAllBtn.addEventListener('click', async () => {
  saveAllBtn.disabled = true;
  for (const row of list.querySelectorAll('.main > .saves')) {
    const photos = MODE === 'sound' || MODE === 'ring' ? [] : row.querySelectorAll('.photo');
    for (const b of photos.length ? photos : [row.querySelector(MODE === 'ring' ? '.save.sound' : '.save')]) if (b) { await b.save(); await wait(400); }
  }
  saveAllBtn.disabled = false;
});

// Opened from the phone's Share menu (installed web app), or by scanning the code shown on a computer.
function arrived() {
  const q = new URLSearchParams(location.search);
  let text = ['url', 'text', 'title'].map(k => q.get(k) || '').join(' ');
  try { text += ' ' + decodeURIComponent(location.hash.slice(1)); } catch { /* not an address */ }
  const links = findLinks(text);
  if (!links.length) return;
  box.value = links.join('\n');
  grow();
  history.replaceState(null, '', location.pathname);
  run(box.value);
}
addEventListener('hashchange', () => { dare(); arrived(); });
dare();
arrived();
autoPaste();
showRecent();

// Chrome and Edge tell the page when it can be put on the home screen.
let installEvent;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; $('add').hidden = false; });
$('add').addEventListener('click', () => { $('add').hidden = true; installEvent?.prompt(); });

async function tellFriend() {
  tally('share-link');
  const url = document.querySelector('link[rel=canonical]').href;
  try {
    if (navigator.share) await navigator.share({ title: document.title, url });
    else { await navigator.clipboard.writeText(url); say(url + ' ✓'); }
  } catch { /* closed by the visitor */ }
}
$('share').addEventListener('click', tellFriend);

// Offer the visitor's own language. No redirect, so every language stays reachable.
for (const code of navigator.languages || []) {
  let k = code.toLowerCase().split('-')[0];
  k = { tl: 'fil', in: 'id', zh: 'zh-Hant' }[k] || k;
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
