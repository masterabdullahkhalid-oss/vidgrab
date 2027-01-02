'use strict';
// The page /my-tiktok/. mydata.js reads the file, this shows it. Every name and link from the file goes in as text.
(() => {
  const T = JSON.parse(document.getElementById('words').textContent), $ = id => document.getElementById(id), root = document.documentElement;
  const LANG = root.lang.replace('ur-Latn', 'en-GB'), HOME = root.dataset.home;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const num = n => new Intl.NumberFormat(LANG, { maximumFractionDigits: 0 }).format(n), day = t => t ? new Date(t).toLocaleDateString(LANG, { dateStyle: 'medium' }) : '';
  const button = (cls, text, go) => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', go); return b; };
  let data = null, before = null, demo = false; // before: an older file to compare with

  function say(text, bad) { const s = $('said'); s.textContent = text; s.className = 'note' + (bad ? ' bad' : ''); }
  function save(blob, name) {
    const a = el('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  const saveCsv = (rows, name) => save(new Blob([MyData.csv(rows)], { type: 'text/csv;charset=utf-8' }), name + '.csv');

  // ---------- opening ----------
  const input = $('file'), drop = $('drop');
  $('pick').addEventListener('click', () => input.click());
  input.addEventListener('change', () => { if (input.files[0]) open(input.files[0]); input.value = ''; });
  $('older').addEventListener('change', e => { if (e.target.files[0]) open(e.target.files[0], true); e.target.value = ''; });
  for (const t of ['dragenter', 'dragover']) addEventListener(t, e => { e.preventDefault(); drop.classList.add('over'); });
  for (const t of ['dragleave', 'drop']) addEventListener(t, e => { e.preventDefault(); if (t === 'drop' || !e.relatedTarget) drop.classList.remove('over'); });
  addEventListener('drop', e => { if (e.dataTransfer.files[0]) open(e.dataTransfer.files[0]); });
  let turn = 0;
  async function open(file, older) {
    const mine = ++turn;
    say(T.reading); $('pick').disabled = true;
    try {
      const d = await MyData.read(file);
      if (mine !== turn) return;
      if (older) {
        if (!d.followers) throw new Error('none');
        before = d; say(''); draw(); $('out').querySelector('.mpick button').focus({ preventScroll: true });
      } else { data = d; before = null; demo = false; say(''); draw(); }
    } catch (e) { if (mine === turn) { if (!older) { data = before = null; $('out').replaceChildren(); $('wipe').hidden = true; } say(T[e.message] || T.kind, true); } }
    if (mine === turn) $('pick').disabled = false;
  }
  $('demo').addEventListener('click', async () => {
    const mine = ++turn, d = await MyData.pick(madeUp());
    if (mine !== turn) return;
    data = d; before = null; demo = true; $('pick').disabled = false; say(T.sample); draw();
  });
  $('wipe').addEventListener('click', () => {
    turn++; data = before = null; demo = false; $('pick').disabled = false;
    $('out').replaceChildren(); $('wipe').hidden = true; say(T.deleted); $('pick').focus();
  });

  // ---------- a reminder for the calendar ----------
  $('remind').addEventListener('click', () => {
    const at = new Date(Date.now() + 3 * 864e5), two = n => String(n).padStart(2, '0'), d = at.getFullYear() + two(at.getMonth() + 1) + two(at.getDate());
    const text = T.event.replace(/([,;\\])/g, '\\$1'), now = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
    // A line of a calendar file may hold 75 bytes; a longer one goes on in the next line after a space.
    let line = 'SUMMARY:', out = '', bytes = 8;
    for (const c of text) { const b = new TextEncoder().encode(c).length; if (bytes + b > 73) { out += line + '\r\n '; line = ''; bytes = 1; } line += c; bytes += b; }
    save(new Blob([['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//VidGrab//My TikTok//EN', 'BEGIN:VEVENT', `UID:${now}@vidgrabweb.com`, 'DTSTAMP:' + now, `DTSTART:${d}T180000`, `DTEND:${d}T181500`, out + line,
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:TikTok', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n')], { type: 'text/calendar;charset=utf-8' }), 'tiktok-data.ics');
  });

  // ---------- the four parts ----------
  function draw() {
    const out = $('out'), tabs = el('div', 'mtabs'), body = el('div', 'mbody'), missing = MyData.PARTS.filter(p => !data[p]);
    $('wipe').hidden = false;
    const parts = [['people', people], ['library', library], ['backup', backup], ['year', year]];
    for (const [name, show] of parts) {
      const b = button('', T[name], () => {
        for (const x of tabs.children) x.setAttribute('aria-pressed', x === b);
        body.replaceChildren(); show(body);
      });
      tabs.append(b);
    }
    out.replaceChildren(tabs);
    if (missing.length) out.append(el('p', 'user', `${T.missing} ${missing.map(p => T[p]).join(', ')}`));
    out.append(body);
    tabs.firstChild.click();
    out.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }

  // A long list, a hundred rows at a time.
  function rows(box, list, make) {
    box.replaceChildren();
    if (!list.length) { box.append(el('p', 'user', T.empty)); return; }
    const ul = el('ul', 'mlist');
    let n = 0;
    const more = button('again', T.more, add);
    function add() { for (const end = Math.min(list.length, n + 100); n < end; n++) ul.append(make(list[n])); more.hidden = n >= list.length; }
    add(); box.append(ul, more);
  }
  function link(text, href) { const a = el('a', '', text); a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; }
  function person(r) {
    const li = el('li'), name = el('bdi');
    name.append(/^[\w.]{1,40}$/.test(r.n) ? link('@' + r.n, 'https://www.tiktok.com/@' + r.n) : document.createTextNode(r.n));
    li.append(name, el('small', '', day(r.d)));
    return li;
  }
  function choose(names, counts, change) {
    const box = el('div', 'mpick');
    names.forEach(([key, text], i) => {
      const b = button('', '', () => { for (const x of box.children) x.setAttribute('aria-pressed', x === b); change(key); });
      b.append(el('b', '', num(counts[i])), el('span', '', text));
      b.setAttribute('aria-pressed', 'false');
      box.append(b);
    });
    return box;
  }
  function field(text, control) { const l = el('label', 'mfield'); l.append(el('span', '', text), control); return l; }

  function people(body) {
    if (!data.followers || !data.following) { body.append(el('p', 'note bad', `${T.missing} ${['followers', 'following'].filter(p => !data[p]).map(p => T[p]).join(', ')}`)); if (!data.followers && !data.following) return; }
    const all = {}, names = [], box = el('div'), find = el('input');
    if (before && data.followers) {
      const key = r => r.n.toLowerCase(), now = new Set(data.followers.map(key)), then = new Set(before.followers.map(key));
      all.lost = before.followers.filter(r => !now.has(key(r)));
      all.gained = data.followers.filter(r => !then.has(key(r)));
      names.push(['lost', T.lost], ['gained', T.gained]);
    }
    if (data.followers && data.following) { Object.assign(all, MyData.people(data)); names.push(['notback', T.notback], ['idont', T.idont], ['mutual', T.mutual]); }
    else for (const p of ['followers', 'following']) if (data[p]) { all[p] = data[p]; names.push([p, T[p]]); }
    let now = names[0][0];
    const list = () => { const q = find.value.trim().toLowerCase().replace(/^@/, ''); return all[now].filter(r => r.n.toLowerCase().includes(q)); };
    const show = () => rows(box, list(), person);
    find.type = 'search'; find.autocomplete = 'off'; find.addEventListener('input', show);
    const pick = choose(names, names.map(([k]) => all[k].length), k => { now = k; show(); }), tools = el('div', 'saves');
    tools.append(button('save', T.csv, () => saveCsv([['name', 'date'], ...list().map(r => [r.n, r.d ? new Date(r.d).toISOString().slice(0, 10) : ''])], 'tiktok-' + now)));
    body.append(pick, field(T.search, find), tools, box, el('p', 'user', T.away));
    // The list for next time is a file in the visitor's hands. In the browser's storage, every script of this site could read the names.
    if (!demo && data.followers) {
      const next = el('div', 'saves');
      next.append(button('save', T.compare, () => $('older').click()), button('save', T.snap, () => save(new Blob([JSON.stringify({ about: 'VidGrab, My TikTok', date: new Date().toISOString().slice(0, 10), followers: data.followers.map(r => r.n) })], { type: 'application/json' }), 'my-tiktok-followers.json')));
      body.append(next, el('p', 'user', T.oldlist));
    }
    pick.firstChild.click();
  }

  function library(body) {
    const names = ['likes', 'favs'].filter(p => data[p]).map(p => [p, T[p]]);
    if (!names.length) { body.append(el('p', 'note bad', `${T.missing} ${T.likes}, ${T.favs}`)); return; }
    const box = el('div'), find = el('input'), from = el('input'), to = el('input'), dates = el('div', 'mdates'), tools = el('div', 'saves');
    let now = names[0][0];
    const at = (v, late) => { const [y, m, d] = v.split('-').map(Number); return new Date(y, m - 1, d + (late ? 1 : 0)).getTime(); };
    const list = () => {
      const q = find.value.trim().toLowerCase(), a = from.value ? at(from.value) : -Infinity, z = to.value ? at(to.value, true) : Infinity;
      return data[now].filter(r => r.l.toLowerCase().includes(q) && r.d >= a && r.d < z).sort((x, y) => y.d - x.d);
    };
    const show = () => rows(box, list(), video);
    find.type = 'search'; from.type = to.type = 'date';
    for (const i of [find, from, to]) i.addEventListener('input', show);
    dates.append(field(T.from_, from), field(T.to, to));
    const pick = choose(names, names.map(([k]) => data[k].length), k => { now = k; show(); });
    tools.append(button('save', T.csv, () => saveCsv([['link', 'date'], ...list().map(r => [r.l, r.d ? new Date(r.d).toISOString() : ''])], 'tiktok-' + now)));
    body.append(pick, field(T.search, find), el('p', 'user', T.noload), dates, tools, box);
    pick.firstChild.click();
  }
  function video(r) {
    const li = el('li'), href = MyData.safe(r.l), name = el('bdi'), id = MyData.idOf(r.l), text = id ? 'TikTok ' + id : r.l.replace(/^https:\/\//, '').slice(0, 60);
    name.append(href ? link(text, href) : document.createTextNode(text));
    li.append(name, el('small', '', day(r.d)));
    return li;
  }

  // Our own videos go to the 100-link tool, in the address after #, which a browser never sends.
  function backup(body) {
    if (!data.posts) { body.append(el('p', 'note bad', `${T.missing} ${T.posts}`)); return; }
    const mine = data.posts.filter(r => MyData.idOf(r.l)).sort((a, b) => b.d - a.d), rest = data.posts.filter(r => !MyData.idOf(r.l) && MyData.safe(r.l)).sort((a, b) => b.d - a.d);
    if (!mine.length && !rest.length) { body.append(el('p', 'user', T.empty)); return; }
    if (mine.length) {
      body.append(el('p', '', T.backtext));
      const ul = el('div', 'saves');
      for (let i = 0; i < mine.length; i += 100) {
        const part = mine.slice(i, i + 100), a = el('a', 'save', `${T.send} ${num(i + 1)}–${num(i + part.length)}`);
        a.href = HOME + '#' + part.map(r => `https://www.tiktok.com/@${data.me || 'tiktok'}/video/${MyData.idOf(r.l)}`).join('%20');
        a.target = '_blank'; a.rel = 'noopener';
        ul.append(a);
      }
      body.append(ul);
    }
    if (rest.length) { const box = el('div'); body.append(el('p', '', T.direct), box); let n = 0; rows(box, rest, r => { const li = video(r); li.querySelector('a').textContent = `${T.posts} ${num(++n)}`; return li; }); }
  }

  function year(body) {
    const list = MyData.years(data);
    if (!list.length) { body.append(el('p', 'user', T.empty)); return; }
    const pick = el('select'), c = el('canvas', 'mcard'), tools = el('div', 'saves');
    for (const y of list) { const o = el('option', '', String(y)); o.value = y; pick.append(o); }
    c.width = 1080; c.height = 1920; c.setAttribute('role', 'img');
    const show = () => card(c, MyData.year(data, +pick.value), +pick.value);
    pick.addEventListener('change', show);
    const file = () => new Promise(ok => c.toBlob(ok, 'image/png'));
    tools.append(button('save main1', T.savepic, async () => save(await file(), `my-tiktok-${pick.value}.png`)));
    if (navigator.canShare?.({ files: [new File(['x'], 'x.png', { type: 'image/png' })] })) tools.append(button('save', T.share, async () => {
      try { await navigator.share({ files: [new File([await file()], `my-tiktok-${pick.value}.png`, { type: 'image/png' })] }); } catch { /* closed by the visitor */ }
    }));
    body.append(field(T.year, pick), c, tools);
    show();
  }
  // Only numbers go on the picture: no names, no searches, no messages.
  function card(c, y, title) {
    const g = c.getContext('2d'), rtl = root.dir === 'rtl', W = 1080, font = (s, w = 800) => { g.font = `${w} ${s}px system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", sans-serif`; };
    const put = (text, x, top, size, color, w, room = 940) => { font(size, w); while (size > 20 && g.measureText(text).width > room) font(size -= 2, w); g.fillStyle = color; g.fillText(text, x, top); };
    g.direction = rtl ? 'rtl' : 'ltr'; g.textBaseline = 'alphabetic'; g.textAlign = 'center';
    g.fillStyle = '#14121f'; g.fillRect(0, 0, W, 1920);
    g.fillStyle = '#2fe3d5'; g.beginPath(); g.arc(1030, 60, 200, 0, 7); g.fill();
    g.fillStyle = '#ff4a75'; g.beginPath(); g.arc(40, 1870, 190, 0, 7); g.fill();
    g.fillStyle = '#211f30'; g.beginPath(); g.roundRect(50, 250, 980, 1480, 60); g.fill();
    put(T.h1, W / 2, 130, 64, '#fff', 800, 560);
    put(String(title), W / 2, 226, 92, '#ffd43f');
    const items = [['history', y.history], ['likes', y.likes], ['favs', y.favs], ['posts', y.posts]].filter(x => x[1] !== null).map(([k, v]) => [T[k], num(v)]);
    if (y.hours !== null) items.splice(1, 0, [`${T.hours} (${T.est})`, '≈ ' + num(y.hours)]);
    items.forEach(([text, value], i) => {
      const x = W / 2 + (i % 2 ? 1 : -1) * (rtl ? -240 : 240), top = 420 + Math.floor(i / 2) * 250;
      put(value, x, top, 104, ['#2fe3d5', '#ffd43f', '#ff9fc2'][i % 3], 800, 440);
      put(text, x, top + 62, 38, '#e9e7f2', 600, 440);
    });
    if (y.top >= 0) {
      const base = 1580, max = Math.max(...y.months);
      put(`${T.month}: ${new Date(2024, y.top, 1).toLocaleDateString(LANG, { month: 'long' })}`, W / 2, 1230, 48, '#fff', 700);
      y.months.forEach((n, i) => {
        const x = 120 + (rtl ? 11 - i : i) * 72, h = Math.max(6, n / max * 270);
        g.fillStyle = i === y.top ? '#ffd43f' : '#2fe3d5'; g.beginPath(); g.roundRect(x, base - h, 48, h, 10); g.fill();
        put(new Date(2024, i, 1).toLocaleDateString(LANG, { month: 'narrow' }), x + 24, base + 50, 30, '#bab7ca', 600, 60);
      });
    }
    put('vidgrabweb.com', W / 2, 1830, 44, '#fff', 700, 560);
    c.setAttribute('aria-label', `${T.h1} ${title}. ` + items.map(([a, b]) => `${a}: ${b}`).join('. ') + (y.top >= 0 ? `. ${T.month}: ${new Date(2024, y.top, 1).toLocaleDateString(LANG, { month: 'long' })}` : ''));
  }

  // Invented people and numbers, the same every time.
  function madeUp() {
    let s = 7;
    const r = n => (s = (s * 16807) % 2147483647) % n, two = n => String(n).padStart(2, '0'), y = new Date().getFullYear() - 1;
    const date = () => `${y}-${two(1 + r(12))}-${two(1 + r(28))} ${two(r(24))}:${two(r(60))}:${two(r(60))}`, many = (n, f) => Array.from({ length: n }, (_, i) => f(i));
    const name = i => ['sunny', 'blue', 'quiet', 'happy', 'little'][i % 5] + '.' + ['panda', 'river', 'lemon', 'kite', 'maple', 'comet'][i % 6] + i, clip = () => 'https://www.tiktokv.com/share/video/7' + two(r(100)) + String(1e15 + r(1e9)) + '/';
    return { Activity: { 'Follower List': { FansList: many(140, i => ({ Date: date(), UserName: name(i) })) }, 'Following List': { Following: many(120, i => ({ Date: date(), UserName: name(i + 60) })) },
      'Like List': { ItemFavoriteList: many(640, () => ({ date: date(), link: clip() })) }, 'Favorite Videos': { FavoriteVideoList: many(85, () => ({ Date: date(), Link: clip() })) },
      'Video Browsing History': { VideoList: many(5200, () => ({ Date: date(), Link: clip() })) } } };
  }
})();
