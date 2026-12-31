'use strict';
// Combined report: several links from one profile, read together. Everything is worked out in the browser
// from the same data the cards already have; nothing new is asked from any server.
function profileReport(cards) {
  const all = cards.map(c => c.post).filter(p => p?.d?.play_count > 0);
  if (all.length < 3) return;
  const posts = all.map(p => ({ p, d: p.d, rate: reactions(p.d) })), sum = (xs, f) => xs.reduce((n, x) => n + f(x), 0);
  const views = sum(posts, x => x.d.play_count), avgRate = sum(posts, x => x.rate) / posts.length;
  const byRate = [...posts].sort((a, b) => b.rate - a.rate), best = byRate[0], low = byRate[byRate.length - 1];
  // Groups (day, hour, length): the group whose videos get the most reactions per view on average.
  // A group needs at least two videos when there are enough, so one lucky video does not decide it.
  const top = key => {
    const g = new Map();
    for (const x of posts) { const k = key(x); if (k == null) continue; const v = g.get(k) || []; v.push(x.rate); g.set(k, v); }
    const need = posts.length >= 6 ? 2 : 1, rows = [...g].filter(([, v]) => v.length >= need);
    if (!rows.length) return null;
    rows.sort((a, b) => sum(b[1], r => r) / b[1].length - sum(a[1], r => r) / a[1].length);
    return { k: rows[0][0], n: rows[0][1].length };
  };
  const when = x => x.d.create_time > 0 ? new Date(x.d.create_time * 1000) : null;
  const day = top(x => when(x)?.getDay()), hour = top(x => when(x)?.getHours());
  const SPANS = [[0, 15], [15, 30], [30, 60], [60, 180], [180, 1e9]], len = top(x => x.d.duration > 0 ? SPANS.findIndex(([a, b]) => x.d.duration >= a && x.d.duration < b) : null);
  const tags = new Map();
  for (const x of posts) for (const t of new Set(((x.d.title || '').match(/#[\p{L}\p{N}_]+/gu) || []).map(t => t.toLowerCase()))) tags.set(t, (tags.get(t) || 0) + 1);
  const topTags = [...tags].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([t, n]) => `${t} (${n})`);

  const dayName = k => new Intl.DateTimeFormat(LANG, { weekday: 'long' }).format(new Date(2024, 0, 7 + k));
  const hourName = k => { const f = new Intl.DateTimeFormat(LANG, { hour: 'numeric' }); return `${f.format(new Date(2024, 0, 1, k))} – ${f.format(new Date(2024, 0, 1, (k + 1) % 24))}`; };
  const lenName = k => { const [a, b] = SPANS[k]; return b > 1e8 ? `${a}s+` : `${a}–${b}s`; };
  const name = x => (x.d.title || '').replace(/\s+/g, ' ').trim().slice(0, 60) || (x.d.author?.unique_id ? '@' + x.d.author.unique_id : 'TikTok');
  const pct = r => (Math.round(r * 10) / 10).toLocaleString(LANG);
  const rows = [
    [T.rpv, String(posts.length)],
    [T.rpviews, number(views)],
    [T.rpavg, number(views / posts.length)],
    [T.rprate, pct(avgRate) + ` · ${T.score} ${scoreOf(avgRate)}/100`],
    [T.rpbest, `${name(best)} · ${scoreOf(best.rate)}/100 · ${number(best.d.play_count)}`],
    [T.rplow, `${name(low)} · ${scoreOf(low.rate)}/100 · ${number(low.d.play_count)}`],
    day && [T.rpday, dayName(day.k)],
    hour && [T.rphour, hourName(hour.k)],
    len && [T.rplen, lenName(len.k)],
    topTags.length && [T.rptags, topTags.join('  ')],
  ].filter(Boolean);

  const li = el('li', 'card report'), panel = el('div', 'panel'), dl = el('dl', 'facts');
  const who = all[0].d.author?.unique_id, head = el('h2', '', T.rp);
  if (who && all.every(p => p.d.author?.unique_id === who)) { const b = el('bdi', '', ' @' + who); b.dir = 'ltr'; head.append(b); }
  for (const [k, v] of rows) { const dd = el('dd', '', v); dd.dir = 'auto'; dl.append(el('dt', '', k), dd); }
  const copy = el('button', 'save', T.rpcopy);
  copy.type = 'button';
  copy.addEventListener('click', async () => {
    const text = [head.textContent, ...rows.map(([k, v]) => `${k}: ${v}`), scorePage()].join('\n');
    try { await navigator.clipboard.writeText(text); copy.textContent = T.rpcopy + ' ✓'; hearts(copy); }
    catch { say(T.err_paste, true); }
  });
  const saves = el('div', 'saves');
  saves.append(copy);
  panel.append(head, dl, saves);
  li.append(panel);
  list.prepend(li);
  li.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' });
}
