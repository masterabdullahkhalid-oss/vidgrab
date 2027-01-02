'use strict';
// Reads the data file that TikTok gives every user (ZIP or JSON), inside this browser. Only the seven lists named in
// PARTS are taken out of it. Messages, phone, e-mail, searches and logins are never copied, shown or stored.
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
    return best.way ? part.stream().pipeThrough(new DecompressionStream('deflate-raw')) : part.stream();
  }

  // The size written in a ZIP can be a lie, so the bytes are counted while they come out.
  async function text(stream) {
    const reader = stream.getReader(), dec = new TextDecoder(), out = [];
    let got = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      got += value.length;
      if (got > MAX_JSON) { reader.cancel().catch(() => {}); throw bad('big'); }
      out.push(dec.decode(value, { stream: true }));
    }
    return out.join('') + dec.decode();
  }

  // ---------- what we look for ----------
  // TikTok has changed the names around these lists more than once, so only the innermost names count.
  const plain = k => k.toLowerCase().replace(/[^a-z]/g, '');
  function part(key, path) {
    if (key === 'fanslist') return 'followers';
    if (key === 'following') return 'following';
    if (key === 'itemfavoritelist') return 'likes';
    if (key === 'favoritevideolist') return 'favs';
    if (key === 'commentslist') return 'comments';
    if (key === 'videolist') {
      if (path.some(p => /browsinghistory|watchhistory/.test(p))) return 'history';
      if (path.some(p => /^(video|videos|post|posts)$/.test(p))) return 'posts';
    }
    return null;
  }
  const CLOSED = /message|chat|login|search|phone|email|address|payment|purchase|device/; // never looked into
  const field = (row, ...names) => { for (const k in row) if (names.includes(plain(k))) return row[k]; };
  function time(s) {
    const m = /^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d):(\d\d)/.exec(typeof s === 'string' ? s : '');
    return m ? Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]) || 0 : 0;
  }
  const word = s => typeof s === 'string' ? s.slice(0, 300) : '';
  const TAKE = {
    followers: r => ({ n: word(field(r, 'username')), d: time(field(r, 'date')) }),
    likes: r => ({ l: word(field(r, 'link', 'videolink')), d: time(field(r, 'date')) }),
    posts: r => ({ l: typeof field(r, 'link') === 'string' ? field(r, 'link').slice(0, 2000) : '', d: time(field(r, 'date')) }),
    history: r => time(field(r, 'date')),
  };
  TAKE.following = TAKE.followers; TAKE.favs = TAKE.likes; TAKE.comments = TAKE.history;
  const PARTS = ['followers', 'following', 'likes', 'favs', 'posts', 'history', 'comments'];

  function pick(all) {
    const out = { me: '' };
    (function walk(o, path) {
      if (!o || typeof o !== 'object' || Array.isArray(o) || path.length > 8) return;
      for (const k of Object.keys(o)) {
        const key = plain(k), v = o[k], name = part(key, path);
        if (CLOSED.test(key)) continue;
        if (name && (Array.isArray(v) || v === null)) {
          const rows = (v || []).filter(r => r && typeof r === 'object').map(TAKE[name]).filter(r => typeof r === 'number' ? r : r.n || r.l);
          out[name] = (out[name] || []).concat(rows);
        } else if (key === 'username' && !out.me && path.some(p => p.startsWith('profile'))) {
          if (/^[\w.]{1,40}$/.test(v)) out.me = v;
        } else walk(v, path.concat(key));
      }
    })(all, []);
    return out;
  }

  async function read(file) {
    if (file.size > MAX_FILE) throw bad('big');
    const first = new Uint8Array(await file.slice(0, 4).arrayBuffer());
    let raw;
    try {
      raw = await text(first[0] === 0x50 && first[1] === 0x4b ? await unzip(file) : file.stream());
    } catch (e) { throw ['big', 'txt', 'kind'].includes(e.message) ? e : bad('kind'); }
    let all;
    try { all = JSON.parse(raw.replace(/^\ufeff/, '')); } catch { throw bad(/\.txt$/i.test(file.name) ? 'txt' : 'kind'); }
    const out = pick(all);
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
    const s = [...times].sort((a, b) => a - b);
    let sum = 0;
    for (let i = 0; i < s.length; i++) { const gap = (s[i + 1] - s[i]) / 1000; sum += gap <= 180 ? gap : 20; }
    return sum / 3600;
  }
  const yearOf = t => new Date(t).getFullYear();
  function years(d) {
    const all = new Set();
    for (const p of ['history', 'likes', 'favs', 'posts', 'comments']) for (const r of d[p] || []) { const t = r.d ?? r; if (t) all.add(yearOf(t)); }
    return [...all].sort((a, b) => b - a);
  }
  function year(d, y) {
    const times = p => (d[p] || []).map(r => r.d ?? r).filter(t => t && yearOf(t) === y), seen = times('history'), months = Array(12).fill(0);
    for (const t of seen.length ? seen : times('likes')) months[new Date(t).getMonth()]++;
    const count = p => d[p] ? times(p).length : null;
    return { history: count('history'), likes: count('likes'), favs: count('favs'), comments: count('comments'), posts: count('posts'),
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
