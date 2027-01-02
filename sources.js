'use strict';
// Where the files of a public TikTok post are looked up. Every source has the same shape, so a second one can be
// added here without touching app.js. Which sources are used, and in which order, can be changed in sources.json
// without a new build. Only names written in this file work there, so that file can never add a foreign address.
const Sources = (() => {
  const LIMIT = 8000, SECOND = 3500, REST = 180000, GAP = 1200; // ms; TikWM allows about one request a second
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const trouble = (kind, rest) => Object.assign(new Error(kind), rest);

  // One request. Throws 'limit' (too fast), 'down' (no usable answer) or 'fail' (an answer: private, deleted, wrong link).
  async function json(url, stop) {
    let body;
    try {
      const res = await fetch(url, { signal: AbortSignal.any ? AbortSignal.any([AbortSignal.timeout(LIMIT), stop]) : AbortSignal.timeout(LIMIT), referrerPolicy: 'no-referrer' });
      if (res.status === 429) throw trouble('limit');
      if (res.status >= 500) throw trouble('down');
      body = await res.json();
    } catch (e) { throw e.message === 'limit' ? e : trouble('down'); }
    return body;
  }

  const KNOWN = {
    tikwm: {
      hosts: ['https://www.tikwm.com/api/', 'https://tikwm.com/api/'], // two addresses of one service
      post: link => '?hd=1&url=' + encodeURIComponent(link),
      stories: name => 'user/story?count=30&cursor=0&unique_id=' + encodeURIComponent(name),
      read(body) {
        if (body?.code === 0 && body.data) return body.data;
        throw trouble(/limit/i.test(body?.msg || '') ? 'limit' : 'fail');
      },
    },
    // A second source goes here. It stays off until the owner says yes, its written terms allow a public site with
    // ads, and the privacy page names it. `read` must return the same fields as TikWM: id, title, duration, play,
    // hdplay, music, cover, images, author.
    second: { off: true, hosts: [], post: () => '', stories: () => '', read() { throw trouble('fail'); } },
  };

  // After two failures in a row a source rests for three minutes, for all links. Then one request tests it.
  const state = {};
  const of = name => state[name] ||= { bad: 0, until: 0, last: 0, host: 0 };
  const resting = name => of(name).until > Date.now();
  function failed(name) { const s = of(name); if (++s.bad >= 2) s.until = Date.now() + REST; }
  function worked(name) { const s = of(name); s.bad = s.until = 0; }
  addEventListener('online', () => { for (const k in state) worked(k); }); // it was the visitor's own connection

  function order(list) {
    const good = Array.isArray(list) && list.every(s => s && typeof s.name === 'string' && typeof s.on === 'boolean');
    const names = good ? list.filter(s => s.on && Object.hasOwn(KNOWN, s.name) && !KNOWN[s.name].off).map(s => s.name) : [];
    return names.length ? [...new Set(names)] : ['tikwm'];
  }
  let chosen;
  const choice = () => chosen ||= (async () => {
    try {
      const res = await fetch(document.documentElement.dataset.root + 'sources.json', { signal: AbortSignal.timeout(1500), cache: 'no-cache' });
      return order(res.ok ? (await res.json()).sources : null);
    } catch { return order(null); }
  })();

  // The second address is asked when the first has said nothing for a while, so a dead service is known in 12 seconds.
  async function one(name, kind, what) {
    const src = KNOWN[name], s = of(name), stop = new AbortController();
    const go = async late => {
      if (late) await Promise.race([wait(SECOND), first.catch(() => {})]);
      if (over || stop.signal.aborted) throw trouble('down');
      const pause = s.last + GAP - Date.now();
      if (pause > 0) await wait(pause);
      if (stop.signal.aborted) throw trouble('down');
      s.last = Date.now();
      const at = (s.host + (late ? 1 : 0)) % src.hosts.length;
      try {
        const data = src.read(await json(src.hosts[at] + src[kind](what), stop.signal));
        worked(name); s.host = at;
        return { data };
      } catch (e) {
        if (e.message === 'fail') { worked(name); return { e }; } // an answer, so the service is well
        if (e.message === 'down' && !stop.signal.aborted) failed(name);
        throw e;
      }
    };
    let over = false;
    const first = go(false).then(r => { over = true; return r; });
    try {
      const r = await Promise.any([first, go(true)]);
      if (r.e) throw r.e;
      return r.data;
    } catch (e) {
      if (!e.errors) throw e;
      throw e.errors.some(x => x.message === 'limit') ? trouble('limit') : trouble('down');
    } finally { stop.abort(); }
  }

  // Every source in turn. `test`: the visitor pressed a button, so one request may go out although the source rests.
  async function get(kind, what, test) {
    if (navigator.onLine === false) throw trouble('net');
    let last = trouble('down');
    for (const name of await choice()) {
      if (resting(name) && !test) continue;
      for (let turn = 0; ; turn++) {
        try { return await one(name, kind, what); } catch (e) {
          if (e.message === 'fail') throw e;
          last = e;
          if (e.message !== 'limit' || turn === 2) break;
          await wait(1500);
        }
      }
    }
    throw last.message === 'limit' ? trouble('busy') : last;
  }
  return { post: (link, test) => get('post', link, test), stories: name => get('stories', name, true), order, REST };
})();
