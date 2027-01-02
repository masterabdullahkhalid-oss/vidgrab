// A long video cut into short parts for a WhatsApp status. Each part is made in this browser when its
// button is pressed, so a long video never fills the memory of a phone and nothing is uploaded.
// Cuts fall on key frames (pictures that stand alone), so the video and its sound are copied, not encoded again:
// about 0.1 seconds for a part and not a bit of quality lost. Where a video has no such picture near the wanted
// length, Mediabunny encodes that part exactly. If it cannot, the old way (slowPart) draws every frame.
const CUTTER = 'vendor/mediabunny-1.66.8/mediabunny.min.mjs';
let mediaLib;
const cutterLib = () => mediaLib ||= import(new URL(document.documentElement.dataset.root + CUTTER, location.href).href).catch(e => { mediaLib = null; throw e; });

// Where each part starts and ends. No part is longer than `each`; one is shorter when a key frame asks for it.
async function statusCuts(blob, each, long, exact) {
  let video = null, sink, zero = 0;
  if (!exact) try {
    const M = await cutterLib(), input = new M.Input({ formats: M.ALL_FORMATS, source: new M.BlobSource(blob) });
    video = await input.getPrimaryVideoTrack();
    sink = new M.EncodedPacketSink(video);
    zero = Math.max(0, await video.getFirstTimestamp());
  } catch { video = null; }
  const cuts = [0];
  let from = 0;
  while (long - from > each + .25) { // a last piece under a quarter second joins the one before
    let to = from + each;
    if (video) {
      try {
        const key = await sink.getKeyPacket(to + zero, { verifyKeyPackets: true });
        if (key && key.timestamp - zero > from + each * .6) to = key.timestamp - zero;
      } catch { /* an exact cut, then */ }
    }
    cuts.push(from = to);
  }
  return [...cuts, long];
}

async function statusPart(blob, from, to, onProgress, job = {}) {
  let input;
  try {
    const M = await cutterLib();
    input = new M.Input({ formats: M.ALL_FORMATS, source: new M.BlobSource(blob) });
    const need = [await input.getPrimaryVideoTrack(), await input.getPrimaryAudioTrack()].filter(Boolean);
    // First a copy. It may start at most a twentieth of a second off: more would hide seconds of video in the file
    // that some players show all the same, with the sound out of step. Then an exact cut: the
    // picture is encoded again (a bitrate means encoding, so the copy must not name one), the sound is still copied,
    // because Chrome on Linux cannot make AAC.
    for (const way of [
      { copy: { mode: 'forced', boundaryTolerance: .05 }, video: { codec: 'avc' }, audio: { codec: 'aac' } },
      { copy: { boundaryTolerance: .05 }, video: { codec: 'avc', bitrate: 4e6 }, audio: { codec: 'aac' } },
    ]) {
      const target = new M.BufferTarget(), output = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: 'in-memory' }), target });
      const work = await M.Conversion.init({ ...way, input, output, trim: { start: from, end: to }, showWarnings: false });
      if (!work.isValid || !need.length || need.some(t => !work.utilizedTracks.includes(t))) continue;
      job.stop = () => work.cancel(); // Studio's Cancel button
      if (job.stopped) throw new Error('stopped');
      work.onProgress = p => onProgress(Math.min(99, Math.round(p * 100)));
      await work.execute();
      return new Blob([target.buffer], { type: 'video/mp4' });
    }
    throw new Error('cannot');
  } catch (e) { if (job.stopped) throw e; return slowPart(blob, from, to, onProgress); } finally { input?.dispose?.(); }
}

async function slowPart(blob, from, to, onProgress) {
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
  const box = el('div', 'panel status'), pick = el('select'), head = el('label', 'slide'), list = el('div', 'saves'), hint = el('p', 'user', T.wshort), exactly = el('input'), exact = el('label', 'exact');
  exactly.type = 'checkbox'; exact.append(exactly, el('span', '', T.wexact));
  hint.id = 'parthint'; pick.setAttribute('aria-describedby', 'parthint');
  head.style.gridTemplateColumns = 'auto minmax(0,1fr)';
  for (const s of [30, 60, 15]) { const o = el('option', '', s + ' s'); o.value = s; pick.append(o); }
  head.append(el('span', '', T.wlen), pick);
  let asked = 0;
  const draw = async () => {
    const mine = ++asked, cuts = await statusCuts(blob, +pick.value, long, exactly.checked), count = cuts.length - 1;
    if (mine !== asked) return; // another length was chosen meanwhile
    list.replaceChildren();
    for (let i = 0; i < count; i++) {
      const from = cuts[i], to = cuts[i + 1], tag = `${T.wpart} ${i + 1}/${count} · ${clock(from)}–${clock(to)}`;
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
  exactly.addEventListener('change', () => { hint.hidden = exactly.checked; draw(); });
  draw();
  box.append(head, hint, exact, list);
  main.querySelector('.extra').after(box);
}
