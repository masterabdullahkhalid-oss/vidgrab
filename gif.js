// A short moment of the video as a GIF, and one picture of it as a 512 x 512 sticker. Made in this browser.
function lzw(pixels, bits) {
  const out = [], clear = 1 << bits, stop = clear + 1;
  let size = bits + 1, next = stop + 1, dict = new Map(), cur = 0, n = 0;
  const put = code => { cur |= code << n; n += size; while (n >= 8) { out.push(cur & 255); cur >>>= 8; n -= 8; } };
  put(clear);
  let w = pixels[0];
  for (let i = 1; i < pixels.length; i++) {
    const k = pixels[i], key = w * 4096 + k, got = dict.get(key);
    if (got !== undefined) { w = got; continue; }
    put(w);
    if (next < 4096) { dict.set(key, next++); if (next > (1 << size) && size < 12) size++; }
    else { put(clear); dict = new Map(); size = bits + 1; next = stop + 1; }
    w = k;
  }
  put(w); put(stop);
  if (n > 0) out.push(cur & 255);
  return out;
}
// One palette for the whole GIF: the 256 most common colours, counted on a 5-bit-per-channel grid.
function palette(frames) {
  const count = new Uint32Array(32768);
  for (const f of frames) for (let i = 0; i < f.length; i += 16) count[(f[i] >> 3) << 10 | (f[i + 1] >> 3) << 5 | f[i + 2] >> 3]++;
  const keys = [...count.keys()].filter(k => count[k]).sort((a, b) => count[b] - count[a]).slice(0, 256);
  const rgb = keys.map(k => [(k >> 10 & 31) * 8 + 4, (k >> 5 & 31) * 8 + 4, (k & 31) * 8 + 4]);
  while (rgb.length < 256) rgb.push([0, 0, 0]);
  const near = new Int16Array(32768).fill(-1);
  const index = (r, g, b) => {
    const k = (r >> 3) << 10 | (g >> 3) << 5 | b >> 3;
    if (near[k] < 0) { let best = 0, d = 1e9; rgb.forEach(([R, G, B], i) => { const e = (R - r) ** 2 + (G - g) ** 2 + (B - b) ** 2; if (e < d) { d = e; best = i; } }); near[k] = best; }
    return near[k];
  };
  return { rgb, index };
}
function gifFile(frames, w, h, delay) {
  const { rgb, index } = palette(frames), bytes = [];
  const word = v => bytes.push(v & 255, v >> 8 & 255);
  bytes.push(...[...'GIF89a'].map(c => c.charCodeAt(0)));
  word(w); word(h); bytes.push(0xf7, 0, 0);
  for (const c of rgb) bytes.push(...c);
  bytes.push(0x21, 0xff, 11, ...[...'NETSCAPE2.0'].map(c => c.charCodeAt(0)), 3, 1, 0, 0, 0);
  for (const f of frames) {
    bytes.push(0x21, 0xf9, 4, 0); word(delay); bytes.push(0, 0);
    bytes.push(0x2c); word(0); word(0); word(w); word(h); bytes.push(0);
    const px = new Uint8Array(w * h);
    for (let i = 0, j = 0; j < px.length; i += 4, j++) px[j] = index(f[i], f[i + 1], f[i + 2]);
    bytes.push(8);
    const data = lzw(px, 8);
    for (let i = 0; i < data.length; i += 255) { const part = data.slice(i, i + 255); bytes.push(part.length, ...part); }
    bytes.push(0);
  }
  bytes.push(0x3b);
  return new Blob([new Uint8Array(bytes)], { type: 'image/gif' });
}
function download(blob, file) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = file;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
async function gifPanel(card, name, urls, again, b) {
  const main = card.querySelector('.main'), open = card.querySelector('.gifs');
  if (open) { open.remove(); b.setAttribute('aria-expanded', 'false'); return; }
  if (b.disabled) return;
  b.disabled = true;
  const label = b.lastChild;
  const blob = await getBlob(urls, p => { label.textContent = T.wgif + (p ? ` ${p}%` : '…'); }, again);
  b.disabled = false; label.textContent = T.wgif;
  if (!blob) { say(T.err_net, true); return; }
  const v = document.createElement('video');
  v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = URL.createObjectURL(blob);
  try { await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = no; }); } catch { say(T.err_save, true); return; }
  const seek = t => new Promise(ok => { if (Math.abs(v.currentTime - t) < .001) { ok(); return; } v.onseeked = ok; v.currentTime = t; });
  b.setAttribute('aria-expanded', 'true');
  const box = el('div', 'panel gifs'), view = el('canvas', 'gifview'), end = Math.max(0, Math.floor((v.duration - .5) * 10) / 10);
  const k = 320 / Math.max(v.videoWidth, v.videoHeight), w = Math.round(v.videoWidth * k / 2) * 2, h = Math.round(v.videoHeight * k / 2) * 2;
  view.width = w; view.height = h;
  const g = view.getContext('2d', { willReadFrequently: true });
  const row = el('label', 'slide'), r = el('input'), o = el('output');
  r.type = 'range'; r.min = 0; r.max = end; r.step = .1; r.value = 0;
  row.append(el('span', '', T.from), r, o);
  const lens = el('label', 'slide'), pick = el('select');
  lens.style.gridTemplateColumns = 'auto minmax(0,1fr)';
  for (const s of [3, 2, 5]) { const x = el('option', '', s + ' s'); x.value = s; pick.append(x); }
  lens.append(el('span', '', T.wlen), pick);
  const show = async () => { o.textContent = clock(+r.value); await seek(+r.value); g.drawImage(v, 0, 0, w, h); };
  r.addEventListener('input', show);
  const saves = el('div', 'saves'), make = el('button', 'save main1', T.wgifsave), stick = el('button', 'save', T.wsticker);
  make.type = stick.type = 'button';
  make.addEventListener('click', async () => {
    if (make.disabled) return;
    make.disabled = true;
    const from = +r.value, long = Math.min(+pick.value, v.duration - from), fps = 10, frames = [];
    try {
      for (let i = 0; i < Math.max(1, Math.round(long * fps)); i++) {
        await seek(from + i / fps);
        g.drawImage(v, 0, 0, w, h);
        frames.push(g.getImageData(0, 0, w, h).data);
        make.textContent = `${T.wgifsave} ${Math.round(i / (long * fps) * 90)}%`;
      }
      await new Promise(ok => setTimeout(ok));
      const gif = gifFile(frames, w, h, 100 / fps);
      download(gif, `${name}-${Math.round(from)}s.gif`);
      make.textContent = T.wgifsave + ' ✓'; say(T.saved); hearts(make); remember(card); photosButton(make, gif, `${name}.gif`);
    } catch { make.textContent = T.wgifsave; say(T.err_save, true); }
    make.disabled = false;
    show();
  });
  // WhatsApp stickers are 512 x 512 WebP pictures with room around them.
  stick.addEventListener('click', async () => {
    await seek(+r.value);
    const c = document.createElement('canvas'); c.width = c.height = 512;
    const s = c.getContext('2d'), q = 480 / Math.max(v.videoWidth, v.videoHeight), sw = v.videoWidth * q, sh = v.videoHeight * q;
    s.save(); s.beginPath(); s.roundRect((512 - sw) / 2, (512 - sh) / 2, sw, sh, 36); s.clip();
    s.drawImage(v, (512 - sw) / 2, (512 - sh) / 2, sw, sh); s.restore();
    const pic = await new Promise(ok => c.toBlob(ok, 'image/webp', .9));
    if (!pic) { say(T.err_save, true); return; }
    download(pic, `${name}-sticker.webp`);
    stick.textContent = T.wsticker + ' ✓'; say(T.saved); hearts(stick);
  });
  // The chosen moment as a picture, in the full size of the video.
  const shot = el('button', 'save', T.wframe);
  shot.type = 'button';
  shot.addEventListener('click', async () => {
    await seek(+r.value);
    const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext('2d').drawImage(v, 0, 0);
    const pic = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .95));
    if (!pic) { say(T.err_save, true); return; }
    download(pic, `${name}-${(+r.value).toFixed(1).replace('.', '_')}s.jpg`);
    shot.textContent = T.wframe + ' ✓'; say(T.saved); hearts(shot);
  });
  saves.append(make, stick, shot);
  box.append(view, row, lens, saves);
  main.querySelector('.extra').after(box);
  show();
}
