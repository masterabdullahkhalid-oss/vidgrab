'use strict';
// Reads the data file that TikTok gives every user (ZIP or JSON), inside this browser. Only the six lists named in
// PARTS are taken out of it. Messages, comments, phone, e-mail, searches and logins are never read.
const MyData = (() => {
  const MAX_FILE = 600e6, MAX_JSON = 300e6; // bytes; a larger file would stop a phone, or is a trap
  const bad = kind => new Error(kind);

  // ---------- ZIP ----------
  async function unzip(file) {
    const from = Math.max(0, file.size - 66000), tail = new DataView(await file.slice(from).arrayBuffer());
    let end = -1;
    for (let i = tail.byteLength - 22; i >= 0; i--) if (tail.getUint32(i, true) === 0x06054b50) { end = i; break; }
    if (end < 0) throw bad('kind');
    const count = tail.getUint16(end + 10, true), size = tail.getUint32(end + 12, true), at = tail.getUint32(end + 16, true);
    if (at + size > file.size || size > 20e6) throw bad('kind');
    const dir = new DataView(await file.slice(at, at + size).arrayBuffer()), names = new TextDecoder();
    let best = null, text = false;
    for (let i = 0, p = 0; i < count && p + 46 <= dir.byteLength && dir.getUint32(p, true) === 0x02014b50; i++) {
      const long = dir.getUint16(p + 28, true), name = names.decode(new Uint8Array(dir.buffer, p + 46, Math.min(long, dir.byteLength - p - 46)));
      const e = { way: dir.getUint16(p + 10, true), packed: dir.getUint32(p + 20, true), open: dir.getUint32(p + 24, true), start: dir.getUint32(p + 42, true) };
      if (/\.json$/i.test(name) && (!best || e.open > best.open)) best = e;
      if (/\.txt$/i.test(name)) text = true;
      p += 46 + long + dir.getUint16(p + 30, true) + dir.getUint16(p + 32, true);
    }
    if (!best) throw bad(text ? 'txt' : 'kind');
    if (best.open > MAX_JSON) throw bad('big');
    if (best.way !== 0 && best.way !== 8) throw bad('kind');
    const head = new DataView(await file.slice(best.start, best.start + 30).arrayBuffer());
    if (head.byteLength < 30 || head.getUint32(0, true) !== 0x04034b50) throw bad('kind');
    const data = best.start + 30 + head.getUint16(26, true) + head.getUint16(28, true), part = file.slice(data, data + best.packed);
    if (best.way && !window.DecompressionStream) throw bad('unzip');
    return best.way ? part.stream().pipeThrough(new DecompressionStream('deflate-raw')) : part.stream();
  }

  // The size written in a ZIP can be a lie, so the bytes are counted while they come out.
  async function bytes(stream) {
    const reader = stream.getReader(), parts = [];
    let got = 0, at = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      got += value.length;
      if (got > MAX_JSON) { reader.cancel().catch(() => {}); throw bad('big'); }
      parts.push(value);
    }
    const all = new Uint8Array(got);
    for (const p of parts) { all.set(p, at); at += p.length; }
    return all;
  }

  // ---------- what we look for ----------
  // TikTok has changed the names around these lists more than once, so only the innermost names count.
  const plain = k => k.toLowerCase().replace(/[^a-z]/g, '');
  function part(key, path) {
    if (key === 'fanslist' || key === 'followers') return 'followers';
    if (key === 'following') return 'following';
    if (key === 'itemfavoritelist') return 'likes';
    if (key === 'favoritevideolist') return 'favs';
    if (key === 'videolist') {
      if (path.some(p => /browsinghistory|watchhistory/.test(p))) return 'history';
      if (path.some(p => /^(video|videos|post|posts)$/.test(p))) return 'posts';
    }
    return null;
  }
  const CLOSED = /message|chat|comment|login|search|phone|email|birth|address|payment|purchase|shop|order|device|block/; // never looked into
  const field = (row, ...names) => { for (const k in row) if (names.includes(plain(k))) return row[k]; };
  function time(s) {
    const m = /^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d):(\d\d)/.exec(typeof s === 'string' ? s : '');
    return m ? Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]) || 0 : 0;
  }
  const word = s => typeof s === 'string' ? s.slice(0, 300) : '';
  const TAKE = {
    followers: r => typeof r === 'string' ? { n: word(r), d: 0 } : ({ n: word(field(r, 'username')), d: time(field(r, 'date')) }),
    likes: r => ({ l: word(field(r, 'link', 'videolink')), d: time(field(r, 'date')) }),
    posts: r => ({ l: typeof field(r, 'link') === 'string' ? field(r, 'link').slice(0, 2000) : '', d: time(field(r, 'date')) }),
    history: r => time(field(r, 'date')),
  };
  TAKE.following = TAKE.followers; TAKE.favs = TAKE.likes;
  const PARTS = ['followers', 'following', 'likes', 'favs', 'posts', 'history'];

  // The file is walked as bytes. Only the names of its sections, the lists in PARTS and the @name become text;
  // messages, comments, logins, phone and e-mail are stepped over and never turned into words.
  // It works in short pieces and lets the page breathe in between, so nothing freezes with a large file.
  const breathe = () => new Promise(ok => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); ok(); }; c.port2.postMessage(0); });
  const blank = c => c === 32 || c === 10 || c === 13 || c === 9;
  function space(b, i) { while (blank(b[i])) i++; return i; }
  function string(b, i) { // from the opening quote to behind the closing one
    for (const end = b.length; ++i < end;) { const c = b[i]; if (c === 92) i++; else if (c === 34) return i + 1; }
    throw bad('kind');
  }
  function step(b, i) { // over one value
    const end = b.length;
    let c = b[i], deep = 0;
    if (c === 34) return string(b, i);
    if (c !== 123 && c !== 91) { while (i < end && (c = b[i]) !== 44 && c !== 125 && c !== 93) i++; return i; }
    while (i < end) {
      c = b[i];
      if (c === 34) { i = string(b, i); continue; }
      i++;
      if (c === 123 || c === 91) deep++; else if ((c === 125 || c === 93) && !--deep) return i;
    }
    throw bad('kind');
  }
  async function scan(b) {
    const out = { me: '' }, dec = new TextDecoder(), words = (from, to) => dec.decode(b.subarray(from, to));
    let i = space(b, b[0] === 0xef && b[1] === 0xbb ? 3 : 0), since = performance.now();
    const rest = async () => { if (performance.now() - since > 40) { await breathe(); since = performance.now(); } };
    async function list(name) {
      const all = out[name] ||= [];
      for (i = space(b, i + 1); b[i] !== 93;) {
        const from = i;
        let to = i;
        while (b[i] !== 93 && i - from < 300000) { // a piece of the list: whole rows, about 300 KB
          to = i = step(b, i); i = space(b, i);
          if (b[i] === 44) i = space(b, i + 1); else if (b[i] !== 93) throw bad('kind');
        }
        let rows; try { rows = JSON.parse('[' + words(from, to) + ']'); } catch { throw bad('kind'); }
        for (const r of rows) {
          if (!r || (typeof r !== 'object' && typeof r !== 'string')) continue;
          const x = TAKE[name](r);
          if (typeof x === 'number' ? x : x.n || x.l) all.push(x);
        }
        await rest();
      }
      i++;
    }
    // Over a long part in hops, so that years of messages do not hold up the page either.
    async function over() {
      if (b[i] !== 123 && b[i] !== 91) { i = step(b, i); return; }
      let deep = 0;
      for (const end = b.length; i < end;) {
        const stop = Math.min(end, i + 4e6);
        while (i < stop) {
          const c = b[i];
          if (c === 34) { i = string(b, i); continue; }
          i++;
          if (c === 123 || c === 91) deep++; else if ((c === 125 || c === 93) && !--deep) return;
        }
        await rest();
      }
      throw bad('kind');
    }
    async function walk(path) {
      for (i++; ;) {
        i = space(b, i);
        if (b[i] === 125) { i++; return; }
        if (b[i] === 44) { i++; continue; }
        if (b[i] !== 34) throw bad('kind');
        const k = i; i = string(b, i);
        const key = i - k < 100 ? plain(words(k + 1, i - 1)) : '';
        i = space(b, i); if (b[i++] !== 58) throw bad('kind');
        i = space(b, i);
        const open = !CLOSED.test(key), name = open && part(key, path), from = i;
        if (name && b[i] === 91) await list(name);
        else if (name && b[i] === 110) { out[name] ||= []; i = step(b, i); } // null, as TikTok writes an empty list
        else if (open && b[i] === 123 && path.length < 8) await walk(path.concat(key));
        else {
          await over();
          if (key === 'username' && !out.me && b[from] === 34 && path.some(p => p.startsWith('profile'))) { const v = words(from + 1, i - 1); if (/^[\w.]{1,40}$/.test(v)) out.me = v; }
        }
        await rest();
      }
    }
    if (b[i] === 91) await over(); else if (b[i] === 123) await walk([]); else throw bad('kind');
    return out;
  }
  const pick = all => scan(new TextEncoder().encode(JSON.stringify(all)));

  async function read(file) {
    if (file.size > MAX_FILE) throw bad('big');
    const first = new Uint8Array(await file.slice(0, 4).arrayBuffer());
    let out;
    try {
      out = await scan(await bytes(first[0] === 0x50 && first[1] === 0x4b ? await unzip(file) : file.stream()));
    } catch (e) {
      if (e instanceof RangeError) throw bad('big'); // no memory left
      throw e.message === 'kind' && /\.txt$/i.test(file.name) ? bad('txt') : ['big', 'txt', 'unzip'].includes(e.message) ? e : bad('kind');
    }
    if (!PARTS.some(p => out[p])) throw bad('none');
    return out;
  }

  // ---------- answers ----------
  function people(d) {
    const key = r => r.n.toLowerCase(), f = new Set((d.followers || []).map(key)), g = new Set((d.following || []).map(key));
    return {
      notback: (d.following || []).filter(r => !f.has(key(r))),
      idont: (d.followers || []).filter(r => !g.has(key(r))),
      mutual: (d.following || []).filter(r => f.has(key(r))),
    };
  }
  // Time spent is not in the file. Two videos opened within three minutes: the first was watched until the second.
  // A video after which nothing came for longer counts as 20 seconds. So it is an estimate and is called one.
  function watched(times) {
    const s = Float64Array.from(times).sort();
    let sum = 0;
    for (let i = 0; i < s.length; i++) { const gap = (s[i + 1] - s[i]) / 1000; sum += gap <= 180 ? gap : 20; }
    return sum / 3600;
  }
  // Borders of months and years are compared as numbers: a Date for each of 400,000 videos would take seconds.
  const from = (y, m = 0) => new Date(y, m, 1).getTime();
  const timesOf = (d, p) => p === 'history' ? d[p] || [] : (d[p] || []).map(r => r.d);
  function years(d) {
    const all = [];
    for (const p of ['history', 'likes', 'favs', 'posts']) {
      const times = timesOf(d, p);
      for (let y = new Date().getFullYear() + 1; y > 2011; y--) if (!all.includes(y)) { const a = from(y), z = from(y + 1); if (times.some(t => t >= a && t < z)) all.push(y); }
    }
    return all.sort((a, b) => b - a);
  }
  function year(d, y) {
    const a = from(y), z = from(y + 1), times = p => timesOf(d, p).filter(t => t >= a && t < z), seen = times('history'), months = Array(12).fill(0), ends = months.map((_, m) => from(y, m + 1));
    for (const t of seen.length ? seen : times('likes')) { let m = 0; while (t >= ends[m]) m++; months[m]++; }
    const count = p => d[p] ? times(p).length : null;
    return { history: d.history ? seen.length : null, likes: count('likes'), favs: count('favs'), posts: count('posts'),
      hours: d.history ? watched(seen) : null, months, top: Math.max(...months) ? months.indexOf(Math.max(...months)) : -1 };
  }
  // An address we are willing to open: TikTok's own, over https.
  function safe(link) {
    try { const u = new URL(link); return u.protocol === 'https:' && /(^|\.)(tiktok\.com|tiktokv\.com|tiktokv\.us|tiktokcdn\.com|tiktokcdn-us\.com)$/.test(u.hostname) ? u.href : ''; } catch { return ''; }
  }
  const idOf = link => /\/video\/(\d{10,25})/.exec(link)?.[1] || '';
  // A cell that begins like a formula would be run by a spreadsheet.
  const cell = v => { const s = String(v ?? ''); return '"' + (/^[=+\-@\t\r]/.test(s) ? "'" + s : s).replace(/"/g, '""') + '"'; };
  const csv = rows => '\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n');

  return { read, pick, people, years, year, watched, safe, idOf, csv, PARTS };
})();
