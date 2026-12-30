// A long video cut into short parts for a WhatsApp status. Each part is made in this browser when its
// button is pressed, so a long video never fills the memory of a phone and nothing is uploaded.
async function statusPart(blob, from, to, onProgress) {
  await helper('clip.js');
  const v = document.createElement('video');
  v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = URL.createObjectURL(blob);
  try {
    await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = no; });
    const seek = t => new Promise(ok => { if (Math.abs(v.currentTime - t) < .001) { ok(); return; } v.onseeked = ok; v.currentTime = t; });
    const k = Math.min(720 / v.videoWidth, 1280 / v.videoHeight), w = v.videoWidth * k, h = v.videoHeight * k, long = to - from;
    return await Clip.make(long, async (g, t) => {
      await seek(Math.min(from + t, Math.max(0, v.duration - .05)));
      g.fillStyle = '#000'; g.fillRect(0, 0, 720, 1280);
      g.drawImage(v, (720 - w) / 2, (1280 - h) / 2, w, h);
    }, async a => {
      const s = a.createBufferSource();
      s.buffer = await a.decodeAudioData(await blob.arrayBuffer());
      s.connect(a.destination); s.start(0, from, long);
    }, onProgress, 30);
  } finally { URL.revokeObjectURL(v.src); }
}

async function statusParts(card, name, urls, again, b) {
  const main = card.querySelector('.main'), open = card.querySelector('.status');
  if (open) { open.remove(); b.setAttribute('aria-expanded', 'false'); return; }
  if (b.disabled) return;
  b.disabled = true;
  const label = b.lastChild;
  const blob = await getBlob(urls, p => { label.textContent = T.wstatus + (p ? ` ${p}%` : '…'); }, again);
  b.disabled = false;
  label.textContent = T.wstatus;
  if (!blob) { say(T.err_net, true); return; }
  let long;
  try {
    const v = document.createElement('video');
    v.preload = 'metadata'; v.src = URL.createObjectURL(blob);
    long = await new Promise((ok, no) => { v.onloadedmetadata = () => ok(v.duration); v.onerror = no; });
    URL.revokeObjectURL(v.src);
  } catch { say(T.err_save, true); return; }
  b.setAttribute('aria-expanded', 'true');
  const box = el('div', 'panel status'), pick = el('select'), head = el('label', 'slide'), list = el('div', 'saves');
  head.style.gridTemplateColumns = 'auto minmax(0,1fr)';
  for (const s of [30, 60, 15]) { const o = el('option', '', s + ' s'); o.value = s; pick.append(o); }
  head.append(el('span', '', T.wlen), pick);
  const draw = () => {
    const each = +pick.value, count = Math.max(1, Math.ceil(long / each - .25)); // a last piece under a quarter second joins the one before
    list.replaceChildren();
    for (let i = 0; i < count; i++) {
      const from = i * each, to = i === count - 1 ? long : (i + 1) * each, tag = `${T.wpart} ${i + 1}/${count} · ${clock(from)}–${clock(to)}`;
      const one = el('button', 'save film', tag);
      one.type = 'button';
      one.addEventListener('click', async () => {
        if (one.disabled) return;
        one.disabled = true;
        try {
          const out = await statusPart(blob, from, to, p => { one.textContent = `${tag} · ${p}%`; one.style.setProperty('--p', p + '%'); });
          if (out.size < 1000) throw new Error('empty');
          const file = `${name}-status-${i + 1}.mp4`, a = document.createElement('a');
          a.href = URL.createObjectURL(out); a.download = file;
          document.body.append(a); a.click(); a.remove();
          setTimeout(() => URL.revokeObjectURL(a.href), 60000);
          one.textContent = tag + ' ✓';
          say(T.saved); hearts(one); remember(card); photosButton(one, out, file);
        } catch { one.textContent = tag; say(T.err_save, true); }
        one.disabled = false;
        one.style.removeProperty('--p');
      });
      list.append(one);
    }
  };
  pick.addEventListener('change', draw);
  draw();
  box.append(head, list);
  main.querySelector('.extra').after(box);
}
