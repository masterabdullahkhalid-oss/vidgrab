// My TikTok: reads the official data file of TikTok in this tab. Nothing is sent, nothing is stored.
// The file is walked as bytes: only the lists in want() are ever turned into text. Messages, logins, phone,
// email, searches, comments and orders are passed over as bytes and never decoded.
(() => {
'use strict';
const $ = s => document.querySelector(s), T = JSON.parse($('#i18n').textContent);
const MAX_ZIP = 200e6, MAX_JSON = 300e6, PAGE = 100;
const LANG = { 'ur-Latn': 'en' }[document.documentElement.lang] || document.documentElement.lang;
const num = n => n.toLocaleString(LANG + '-u-nu-latn');
const day = ms => ms ? new Date(ms).toLocaleDateString('en-CA') : '';
class Bad extends Error { constructor(key) { super(key); this.key = key; } }

// ---- the file ----
const SKIP = /message|chat|comment|search|login|shop|purchase|order|payment|address|profileinfo|block|status|adinterest|ads|offtiktok|usage|autofill|wallet|support|deleted|live/;
const plain = s => s.toLowerCase().replace(/[^a-z]/g, '');
function want(key, parent) {
  if (key === 'videolist') return { watchhistory: 'watch', videobrowsinghistory: 'watch', posts: 'posts', videos: 'posts' }[parent];
  return { fanslist: 'followers', followers: 'followers', following: 'following', itemfavoritelist: 'likes', favoritevideolist: 'favs' }[key];
}
const field = (o, name) => { for (const k in o) if (k.toLowerCase() === name) return o[k]; };
function when(s) {
  const m = /^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d):(\d\d)/.exec(typeof s === 'string' ? s : '');
  return m ? Date.UTC(m[1], m[2] - 1, m[3], m[4], m[5], m[6]) : 0;  // the file gives UTC
}
const TAKE = {
  people(list) {
    const seen = new Map();
    for (const x of list) {
      const n = typeof x === 'string' ? x : field(x, 'username');
      if (typeof n === 'string' && n && n.length <= 64 && !seen.has(n.toLowerCase())) seen.set(n.toLowerCase(), { n, d: when(field(x, 'date')) });
    }
    return [...seen.values()];
  },
  videos: list => list.map(x => ({ l: link(field(x, 'link')), d: when(field(x, 'date')) })).filter(x => x.l),
  watch: list => list.map(x => when(field(x, 'date'))).filter(Boolean).sort((a, b) => a - b),
};
const KIND = { followers: 'people', following: 'people', likes: 'videos', favs: 'videos', posts: 'videos', watch: 'watch' };
// Only addresses of TikTok itself may become links.
function link(s) {
  try {
    const u = new URL(s);
    return /^https?:$/.test(u.protocol) && /(^|\.)(tiktok\.com|tiktokv\.(com|us|eu)|tiktokcdn(-us|-eu)?\.com)$/.test(u.hostname) && !u.username ? u.href.replace(/^http:/, 'https:') : '';
  } catch { return ''; }
}
const videoId = l => (/\/video\/(\d{6,25})/.exec(l) || [])[1] || '';

function scan(b) {
  const text = new TextDecoder(), out = {};
  let i = b[0] === 0xEF && b[1] === 0xBB ? 3 : 0;
  const bad = () => { throw new Bad('e_json'); };
  const space = () => { while (b[i] === 32 || b[i] === 10 || b[i] === 13 || b[i] === 9) i++; };
  const string = () => { for (i++; ; i++) { const c = b[i]; if (c === 92) i++; else if (c === 34) { i++; return; } else if (c === undefined) bad(); } };
  const pass = () => {
    const c = b[i];
    if (c === 34) return string();
    if (c !== 123 && c !== 91) { while (i < b.length && b[i] !== 44 && b[i] !== 125 && b[i] !== 93) i++; return; }
    let deep = 0;
    for (;;) {
      const c = b[i];
      if (c === 34) { string(); continue; }
      if (c === undefined) bad();
      i++;
      if (c === 123 || c === 91) deep++;
      else if (c === 125 || c === 93) { if (!--deep) return; }
    }
  };
  const walk = (parent, deep) => {
    i++;
    for (;;) {
      space();
      if (b[i] === 125) { i++; return; }
      if (b[i] === 44) { i++; continue; }
      if (b[i] !== 34) bad();
      const k = i; string();
      const key = i - k < 90 ? plain(text.decode(b.subarray(k + 1, i - 1))) : '';
      space(); if (b[i] !== 58) bad();
      i++; space();
      const name = SKIP.test(key) ? '' : want(key, parent), from = i;
      if (name && b[i] === 91) {
        pass();
        let list; try { list = JSON.parse(text.decode(b.subarray(from, i))); } catch { bad(); }
        list = TAKE[KIND[name]](list.filter(x => x && (typeof x === 'object' || typeof x === 'string')));
        out[name] = out[name]?.length ? out[name].concat(list) : list;
      } else if (b[i] === 123 && deep < 4 && !SKIP.test(key)) walk(key, deep + 1);
      else { if (name && b[i] === 110) out[name] ||= []; pass(); }  // null: TikTok writes it for an empty list
    }
  };
  space();
  if (b[i] !== 123) bad();
  walk('', 0);
  if (!Object.keys(out).length) throw new Bad('e_none');
  return out;
}

async function unzip(file) {
  const tail = new Uint8Array(await file.slice(Math.max(0, file.size - 65557)).arrayBuffer()), t = new DataView(tail.buffer);
  let e = tail.length - 22;
  while (e >= 0 && t.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Bad('e_zip');
  const size = t.getUint32(e + 12, true), at = t.getUint32(e + 16, true);
  if (size > 5e6 || at + size > file.size) throw new Bad('e_zip');
  const dir = await file.slice(at, at + size).arrayBuffer(), d = new DataView(dir), found = [];
  let txt = false;
  for (let p = 0; p + 46 <= dir.byteLength && d.getUint32(p, true) === 0x02014b50;) {
    const n = d.getUint16(p + 28, true), name = new TextDecoder().decode(new Uint8Array(dir, p + 46, Math.min(n, dir.byteLength - p - 46)));
    if (/\.txt$/i.test(name)) txt = true;
    if (/\.json$/i.test(name) && !/__MACOSX/.test(name)) found.push({ name, flags: d.getUint16(p + 8, true), how: d.getUint16(p + 10, true), packed: d.getUint32(p + 20, true), real: d.getUint32(p + 24, true), at: d.getUint32(p + 42, true) });
    p += 46 + n + d.getUint16(p + 30, true) + d.getUint16(p + 32, true);
  }
  found.sort((a, b) => /user_data/i.test(b.name) - /user_data/i.test(a.name) || b.real - a.real);
  const f = found[0];
  if (!f) throw new Bad(txt ? 'e_txt' : 'e_type');
  if (f.real > MAX_JSON) throw new Bad('e_big');
  // Deflate cannot shrink more than about 1032 times: a file that claims more is a trap.
  if (f.flags & 1 || (f.how !== 0 && f.how !== 8) || f.real > f.packed * 1040 + 64 || f.at + 30 > file.size) throw new Bad('e_zip');
  const h = new DataView(await file.slice(f.at, f.at + 30).arrayBuffer());
  if (h.getUint32(0, true) !== 0x04034b50) throw new Bad('e_zip');
  const from = f.at + 30 + h.getUint16(26, true) + h.getUint16(28, true), body = file.slice(from, from + f.packed);
  if (f.how === 0) return new Uint8Array(await body.arrayBuffer());
  let stream;
  try { stream = new DecompressionStream('deflate-raw'); } catch { throw new Bad('e_old'); }
  const out = new Uint8Array(f.real), r = body.stream().pipeThrough(stream).getReader();
  let n = 0;
  try {
    for (;;) {
      const { done, value } = await r.read();
      if (done) break;
      if (n + value.length > f.real) { r.cancel().catch(() => {}); throw 0; }
      out.set(value, n); n += value.length;
    }
  } catch { throw new Bad('e_zip'); }
  if (n !== f.real) throw new Bad('e_zip');
  return out;
}

async function open(file) {
  const start = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  const zip = start[0] === 0x50 && start[1] === 0x4B;
  if (file.size > (zip ? MAX_ZIP : MAX_JSON)) throw new Bad('e_big');
  if (!zip && /\.txt$/i.test(file.name)) throw new Bad('e_txt');
  if (!zip && !/\.json$/i.test(file.name) && start[0] !== 123) throw new Bad('e_type');
  return scan(zip ? await unzip(file) : new Uint8Array(await file.arrayBuffer()));
}

// ---- the screen ----
let D = null, old = null, view = '', asked = 0;
function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const k in props) k in n ? n[k] = props[k] : n.setAttribute(k, props[k]);
  n.append(...kids.filter(x => x != null));
  return n;
}
function tell(s, bad) { const n = $('#note'); n.textContent = s; n.classList.toggle('bad', !!bad); }
function save(name, type, text) {
  const a = el('a', { href: URL.createObjectURL(text instanceof Blob ? text : new Blob([text], { type })), download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
// A cell that starts like a formula gets a ' in front, so a spreadsheet shows it and does not run it.
const cell = s => '"' + String(s).replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""') + '"';
const csv = (name, rows) => save(name, 'text/csv', '\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n') + '\r\n');
const button = (label, onclick, cls = 'tell') => el('button', { type: 'button', className: cls, textContent: label, onclick });
const minus = (a, b) => { const s = new Set(b.map(x => x.n.toLowerCase())); return a.filter(x => !s.has(x.n.toLowerCase())); };

async function load(file, older) {
  if (!file) return;
  const mine = ++asked;
  tell(T.reading);
  document.body.classList.add('busy');
  await new Promise(r => setTimeout(r, 40));
  try {
    const got = await open(file);
    if (mine !== asked) return;
    if (older) {
      if (!got.followers) throw new Bad('e_none');
      old = got; tell(''); people('new');
      return;
    }
    D = got; old = null;
    const names = { followers: T.followers, following: T.following, likes: T.likes, favs: T.favs, posts: T.mine, watch: T.watched };
    const gone = Object.keys(names).filter(k => !D[k]).map(k => names[k]);
    tell(gone.length ? `${T.missing} ${gone.join(', ')}.` : '');
    $('#out').hidden = false;
    show(D.followers || D.following ? 'people' : D.likes || D.favs ? 'lib' : D.posts ? 'mine' : 'year');
    $('#out').scrollIntoView({ block: 'start' });
    $('#out h2').focus({ preventScroll: true });
  } catch (e) {
    if (mine === asked) tell(T[e.key || 'e_big'], true);  // no key: the browser ran out of memory
  } finally {
    if (mine === asked) document.body.classList.remove('busy');
    $('#file').value = $('#older').value = '';
  }
}
function wipe() {
  asked++; D = old = null; view = '';
  document.body.classList.remove('busy');
  $('#view').replaceChildren(); $('#out').hidden = true; $('#file').value = $('#older').value = '';
  tell(T.wiped); $('#pick').focus();
}
function show(name) {
  view = name;
  for (const b of document.querySelectorAll('#parts button')) b.setAttribute('aria-pressed', b.dataset.v === name);
  ({ people, lib, mine, year })[name]();
}
const put = (...kids) => $('#view').replaceChildren(...kids.filter(x => x != null));
const none = () => el('p', { className: 'none', textContent: T.empty });

/** A list with its count, and 100 more rows at a time. */
function rows(items, row) {
  const ul = el('ul', { className: 'rows' }), more = button(T.more, () => add(true));
  let n = 0;
  const add = moved => {
    const first = n;
    ul.append(...items.slice(n, n += PAGE).map(row));
    more.hidden = n >= items.length;
    if (moved) ul.children[first]?.querySelector('a')?.focus();
  };
  add();
  return items.length ? [ul, more] : [none()];
}
const out = (href, label, note) => el('li', {}, el('a', { href, target: '_blank', rel: 'noopener noreferrer' }, el('bdi', { textContent: label })), el('small', { textContent: note }));
const profile = p => out('https://www.tiktok.com/@' + encodeURIComponent(p.n), '@' + p.n, day(p.d));
function choice(list, now, pick) {
  return el('div', { className: 'pick', role: 'group' }, ...list.map(([k, label, n]) => el('button', { type: 'button', 'aria-pressed': k === now, onclick: () => pick(k) }, label, ' ', el('b', { textContent: num(n) }))));
}
function refocus(k) { [...document.querySelectorAll('#view .pick button')][k]?.focus(); }

function people(which) {
  const A = D.followers, B = D.following;
  if (!A && !B) return put(none());
  const lists = [];
  if (A && B) lists.push(['notme', T.notme, minus(B, A)], ['noti', T.noti, minus(A, B)], ['mutual', T.mutual, minus(B, minus(B, A))]);
  if (A) lists.push(['followers', T.followers, A]);
  if (B) lists.push(['following', T.following, B]);
  if (old && A) lists.unshift(['gone', T.gone, minus(old.followers, A)], ['new', T.new, minus(A, old.followers)]);
  const at = Math.max(0, lists.findIndex(x => x[0] === (which === 'new' ? 'gone' : which))), [key, , all] = lists[at];
  const box = el('div'), find = el('input', { type: 'search', placeholder: T.search, 'aria-label': T.search, autocomplete: 'off', spellcheck: false });
  let now = all;
  const draw = () => { const q = find.value.trim().replace(/^@/, '').toLowerCase(); now = q ? all.filter(x => x.n.toLowerCase().includes(q)) : all; box.replaceChildren(...rows(now, profile)); };
  find.oninput = draw; draw();
  put(choice(lists.map(([k, l, x]) => [k, l, x.length]), key, k => { people(k); refocus(lists.findIndex(x => x[0] === k)); }),
    el('div', { className: 'line' }, find, button(T.csv, () => csv(`tiktok-${key}.csv`, [['username', 'date_utc', 'link'], ...now.map(x => [x.n, stamp(x.d), 'https://www.tiktok.com/@' + x.n])]))),
    box, el('p', { className: 'small', textContent: T.pnote }),
    A && el('div', { className: 'line' }, button(T.compare, () => $('#older').click()),
      button(T.snap, () => save(`my-tiktok-list-${day(Date.now())}.json`, 'application/json', JSON.stringify({ about: 'VidGrab My TikTok', date: day(Date.now()), followers: A.map(x => x.n), following: (B || []).map(x => x.n) })))),
    A && el('p', { className: 'small', textContent: T.cnote }));
}
const stamp = ms => ms ? new Date(ms).toISOString().slice(0, 19).replace('T', ' ') : '';
const video = x => out(x.l, videoId(x.l) || new URL(x.l).hostname, day(x.d));

function lib(which) {
  const lists = [['likes', T.likes, D.likes], ['favs', T.favs, D.favs]].filter(x => x[2]);
  if (!lists.length) return put(none());
  const at = Math.max(0, lists.findIndex(x => x[0] === which)), [key, , all] = lists[at], box = el('div');
  const find = el('input', { type: 'search', placeholder: T.search, 'aria-label': T.search, autocomplete: 'off', inputMode: 'numeric' });
  const from = el('input', { type: 'date' }), to = el('input', { type: 'date' });
  let now = all;
  const draw = () => {
    const q = find.value.trim().toLowerCase();
    now = all.filter(x => { const d = day(x.d); return (!q || x.l.toLowerCase().includes(q) || d.includes(q)) && (!from.value || d >= from.value) && (!to.value || (d && d <= to.value)); });
    count.textContent = num(now.length); box.replaceChildren(...rows(now, video));
  };
  const count = el('b', { role: 'status' });
  find.oninput = from.onchange = to.onchange = draw; draw();
  put(choice(lists.map(([k, l, x]) => [k, l, x.length]), key, k => { lib(k); refocus(lists.findIndex(x => x[0] === k)); }),
    el('div', { className: 'line' }, find, el('label', {}, T.from, from), el('label', {}, T.to, to), count, button(T.csv, () => csv(`tiktok-${key}.csv`, [['date_utc', 'link'], ...now.map(x => [stamp(x.d), x.l])]))),
    box, el('p', { className: 'small', textContent: T.lnote }));
}

async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {}
  const t = el('textarea', { value: text, className: 'sr' });
  document.body.append(t); t.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch {}
  t.remove(); return ok;
}
function mine() {
  const all = D.posts || [];
  if (!all.length) return put(none());
  const ids = [...new Set(all.map(x => videoId(x.l)).filter(Boolean))], sets = [];
  for (let n = 0; n < ids.length; n += PAGE) {
    const label = `${T.copy} ${num(n + 1)}–${num(Math.min(n + PAGE, ids.length))}`;
    const b = button(label, async () => { if (await copy(ids.slice(n, n + PAGE).map(i => `https://www.tiktok.com/@_/video/${i}`).join('\n'))) { b.textContent = label + ' ✓'; tell(T.copied); } });
    sets.push(b);
  }
  put(ids.length ? el('p', { textContent: T.mnote }) : null, ids.length ? el('div', { className: 'line' }, ...sets, el('a', { className: 'install', href: $('#out').dataset.home, textContent: T.open })) : null,
    ids.length < all.length ? el('p', { textContent: T.mfile }) : null, ...rows(all, video));
}

function numbers(y) {
  const inY = ms => ms && new Date(ms).getFullYear() === y, count = k => D[k] && D[k].filter(x => inY(x.d)).length;
  const w = (D.watch || []).filter(inY), months = Array(12).fill(0), hours = Array(24).fill(0);
  let sec = 0;
  w.forEach((ms, n) => { const d = new Date(ms); months[d.getMonth()]++; hours[d.getHours()]++; if (n) sec += Math.min(60, (ms - w[n - 1]) / 1000); });
  const top = a => a.indexOf(Math.max(...a)), h = top(hours);
  return [
    w.length && [num(w.length), T.watched], w.length > 1 && ['≈ ' + num(Math.max(1, Math.round(sec / 3600))), T.hours],
    w.length && [new Date(y, top(months), 15).toLocaleDateString(LANG, { month: 'long' }), T.month], w.length && [`${h}:00–${h + 1}:00`, T.hour],
    count('likes') && [num(count('likes')), T.liked], count('favs') && [num(count('favs')), T.saved],
    count('followers') && [num(count('followers')), T.newf], count('posts') && [num(count('posts')), T.posted],
  ].filter(Boolean);
}
function year(y) {
  const per = {};
  const add = ms => { if (ms) { const k = new Date(ms).getFullYear(); per[k] = (per[k] || 0) + 1; } };
  (D.watch || []).forEach(add);
  for (const k of ['likes', 'favs', 'followers', 'posts']) (D[k] || []).forEach(x => add(x.d));
  const years = Object.keys(per).map(Number).sort((a, b) => b - a);
  if (!years.length) return put(none());
  y = y || years.reduce((a, b) => per[b] > per[a] ? b : a);  // the fullest year first: in January the new one is still empty
  const facts = numbers(y), c = el('canvas', { width: 1080, height: 1350, role: 'img' });
  c.setAttribute('aria-label', `${T.name} ${y}: ` + facts.map(f => f.join(' ')).join(', '));
  draw(c, y, facts);
  const pick = el('select', { 'aria-label': T.year, onchange: () => { year(+pick.value); $('#view select').focus(); } }, ...years.map(v => el('option', { value: v, textContent: v, selected: v === y })));
  const blob = () => new Promise(r => c.toBlob(r, 'image/png')), name = `my-tiktok-${y}.png`;
  const share = button(T.share, async () => { try { await navigator.share({ files: [new File([await blob()], name, { type: 'image/png' })] }); } catch {} });
  share.hidden = !navigator.canShare?.({ files: [new File([''], name, { type: 'image/png' })] });
  put(el('div', { className: 'line' }, pick, button(T.save, async () => save(name, '', await blob()), 'install'), share), c, el('p', { className: 'small', textContent: T.enote }));
}
function draw(c, y, facts) {
  const g = c.getContext('2d'), rtl = document.documentElement.dir === 'rtl', F = 'system-ui,"Segoe UI",Roboto,"Noto Sans",sans-serif';
  const line = (s, x, at, size, weight, color, wide, align = 'center') => {
    g.fillStyle = color; g.textAlign = align; g.direction = rtl ? 'rtl' : 'ltr';
    do g.font = `${weight} ${size}px ${F}`; while (g.measureText(s).width > wide && --size > 16);
    g.fillText(s, x, at);
  };
  const sky = g.createLinearGradient(0, 0, 1080, 1350);
  sky.addColorStop(0, '#2fe3d5'); sky.addColorStop(.55, '#7cc4ff'); sky.addColorStop(1, '#b8a8ff');
  g.fillStyle = sky; g.fillRect(0, 0, 1080, 1350);
  line(T.name, 540, 120, 62, 800, '#14121f', 940);
  line(String(y), 540, 290, 180, 900, '#14121f', 940);
  const high = 200;
  facts.forEach(([n, label], k) => {
    const alone = k === facts.length - 1 && k % 2 === 0, x = alone ? 70 : 70 + (k % 2 ^ rtl) * 480, w = alone ? 940 : 460, top = 350 + (k >> 1) * (high + 20);
    g.fillStyle = k < 2 ? '#14121f' : '#fff';
    g.beginPath(); g.roundRect ? g.roundRect(x, top, w, high, 40) : g.rect(x, top, w, high); g.fill();
    line(n, x + w / 2, top + 105, 76, 900, k < 2 ? '#fff' : '#14121f', w - 50);
    line(label, x + w / 2, top + 160, 34, 600, k < 2 ? '#d5f8f4' : '#54525f', w - 40);
  });
  line('vidgrabweb.com/my-tiktok', 540, 1300, 36, 700, '#14121f', 940);
}

function remind() {
  const d = new Date(Date.now() + 3 * 864e5), p = n => String(n).padStart(2, '0'), date = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}`;
  const safe = s => s.replace(/[\\;,]/g, '\\$&'), enc = new TextEncoder();
  const fold = s => { let r = '', n = 0; for (const ch of s) { const w = enc.encode(ch).length; if (n + w > 73) { r += '\r\n '; n = 1; } r += ch; n += w; } return r; };
  const title = safe(T.rtext);
  save('tiktok-file.ics', 'text/calendar', ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//VidGrab//My TikTok//EN', 'BEGIN:VEVENT', `UID:${Date.now()}@vidgrabweb.com`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART:${date}T100000`, `DTEND:${date}T101500`, `SUMMARY:${title}`, `DESCRIPTION:${safe(T.g4)}`, `URL:${location.origin + location.pathname}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${title}`, 'TRIGGER:PT0S', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n');
}

$('#pick').onclick = () => $('#file').click();
$('#file').onchange = e => load(e.target.files[0]);
$('#older').onchange = e => load(e.target.files[0], true);
$('#wipe').onclick = wipe;
$('#remind').onclick = remind;
for (const b of document.querySelectorAll('#parts button')) b.onclick = () => show(b.dataset.v);
const drop = $('#drop');
// A file that misses the box must not open in the tab instead of this page.
for (const n of ['dragover', 'drop']) addEventListener(n, e => e.preventDefault());
drop.addEventListener('dragover', () => drop.classList.add('over'));
drop.addEventListener('dragleave', () => drop.classList.remove('over'));
drop.addEventListener('drop', e => { drop.classList.remove('over'); load(e.dataTransfer.files[0]); });
document.documentElement.classList.add('ready');
})();
