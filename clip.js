'use strict';
// Makes a short MP4 (H.264 and AAC) from a drawing function, inside the browser. Loaded only when somebody asks for a clip.
// Every frame is drawn and encoded one after the other, so a slow phone needs longer but never loses a frame.
const Clip = (() => {
  const W = 720, H = 1280, FPS = 30, RATE = 44100;
  const VIDEO = { width: W, height: H, bitrate: 4e6, framerate: FPS, avc: { format: 'avc' } }, AUDIO = { codec: 'mp4a.40.2', sampleRate: RATE, numberOfChannels: 1, bitrate: 96000 };
  const fits = async (Kind, c) => { try { return (await Kind.isConfigSupported(c)).supported; } catch { return false; } };
  // Encoders the browser may offer, the most compatible kind of H.264 first.
  async function pick() {
    if (!window.VideoEncoder || !window.VideoFrame) return null;
    for (const codec of ['avc1.42E01F', 'avc1.4D401F', 'avc1.64001F', 'avc1.640028'])
      for (const hardwareAcceleration of ['prefer-software', 'no-preference'])
        if (await fits(VideoEncoder, { ...VIDEO, codec, hardwareAcceleration })) return { ...VIDEO, codec, hardwareAcceleration };
    return null;
  }

  // ---------- the MP4 file: boxes inside boxes, each with its length and name in front ----------
  const n = (bytes, ...v) => v.flatMap(x => Array.from({ length: bytes }, (_, i) => Math.floor(x / 256 ** (bytes - 1 - i)) & 255));
  const u32 = (...v) => n(4, ...v), u16 = (...v) => n(2, ...v), word = s => [...s].map(c => c.charCodeAt(0)), zero = k => Array(k).fill(0);
  const box = (name, ...parts) => { const inside = parts.flat(); return [...u32(inside.length + 8), ...word(name), ...inside]; };
  const MATRIX = u32(65536, 0, 0, 0, 65536, 0, 0, 0, 1073741824);
  function track(id, t, seconds, at) {
    const video = t.kind === 'vide', time = Math.round(seconds * 1000);
    const entry = video
      ? box('avc1', zero(6), u16(1), zero(16), u16(W, H), u32(72 << 16, 72 << 16, 0), u16(1), zero(32), u16(24), [255, 255], box('avcC', t.setup))
      : box('mp4a', zero(6), u16(1), zero(8), u16(1, 16), zero(4), u32(RATE * 65536), box('esds', u32(0), [3, 23 + t.setup.length, 0, 2, 0, 4, 15 + t.setup.length, 64, 21, 0, 0, 0], u32(AUDIO.bitrate, AUDIO.bitrate), [5, t.setup.length, ...t.setup, 6, 1, 2]));
    const table = box('stbl', box('stsd', u32(0, 1), entry), box('stts', u32(0, 1, t.samples.length, t.step)),
      ...(video ? [box('stss', u32(0, t.keys.length, ...t.keys))] : []),
      box('stsc', u32(0, 1, 1, t.samples.length, 1)), box('stsz', u32(0, 0, t.samples.length, ...t.samples.map(s => s.length))), box('stco', u32(0, 1, at)));
    return box('trak', box('tkhd', u32(3, 0, 0, id, 0, time, 0, 0), u16(0, 0, video ? 0 : 256, 0), MATRIX, u32(video ? W * 65536 : 0, video ? H * 65536 : 0)),
      box('mdia', box('mdhd', u32(0, 0, 0, t.scale, t.samples.length * t.step), u16(0x55c4, 0)), box('hdlr', u32(0, 0), word(t.kind), zero(12), word('VidGrab'), [0]),
        box('minf', video ? box('vmhd', u32(1), zero(8)) : box('smhd', zero(8)), box('dinf', box('dref', u32(0, 1), box('url ', u32(1)))), table)));
  }
  function file(tracks, seconds) {
    const head = box('ftyp', word('isom'), u32(512), word('isomiso2avc1mp41')), length = t => t.samples.reduce((a, s) => a + s.length, 0);
    const moov = first => { let at = first; return box('moov', box('mvhd', u32(0, 0, 0, 1000, Math.round(seconds * 1000), 65536), u16(256), zero(10), MATRIX, zero(24), u32(tracks.length + 1)), ...tracks.map((t, i) => { const b = track(i + 1, t, seconds, at); at += length(t); return b; })); };
    const front = moov(head.length + moov(0).length + 8);
    return new Blob([new Uint8Array(head), new Uint8Array(front), new Uint8Array([...u32(tracks.reduce((a, t) => a + length(t), 8)), ...word('mdat')]), ...tracks.flatMap(t => t.samples)], { type: 'video/mp4' });
  }

  // ---------- encoding ----------
  const take = (t, chunk, meta) => {
    const b = new Uint8Array(chunk.byteLength);
    chunk.copyTo(b);
    t.samples.push(b);
    if (chunk.type === 'key') t.keys.push(t.samples.length);
    const d = meta?.decoderConfig?.description;
    if (d) t.setup = [...new Uint8Array(d.buffer ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) : d)];
  };
  const track0 = (kind, scale, step) => ({ kind, scale, step, samples: [], keys: [], setup: null });
  async function sound(buffer) {
    if (!window.AudioEncoder || !window.AudioData || !await fits(AudioEncoder, AUDIO)) return null;
    const t = track0('soun', RATE, 1024), data = buffer.getChannelData(0);
    let bad;
    const enc = new AudioEncoder({ output: (c, m) => take(t, c, m), error: e => { bad = e; } });
    enc.configure(AUDIO);
    for (let i = 0; i < data.length; i += 4410) {
      const part = data.slice(i, i + 4410), a = new AudioData({ format: 'f32-planar', sampleRate: RATE, numberOfFrames: part.length, numberOfChannels: 1, timestamp: Math.round(i / RATE * 1e6), data: part });
      enc.encode(a); a.close();
    }
    await enc.flush(); enc.close();
    return bad || !t.setup ? null : t;
  }
  // paint(g, seconds) draws one moment; score(offlineAudio) adds the sound. Both may take their time.
  async function make(seconds, paint, score, onProgress, fps = FPS) {
    const setup = await pick();
    if (!setup) throw new Error('no encoder');
    const c = document.createElement('canvas'), g = c.getContext('2d'), t = track0('vide', fps, 1), all = Math.round(seconds * fps);
    c.width = W; c.height = H;
    let bad;
    const enc = new VideoEncoder({ output: (x, m) => take(t, x, m), error: e => { bad = e; } });
    enc.configure(setup);
    for (let i = 0; i < all && !bad; i++) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      await paint(g, i / fps);
      const f = new VideoFrame(c, { timestamp: Math.round(i / fps * 1e6), duration: Math.round(1e6 / fps) });
      enc.encode(f, { keyFrame: i % 60 === 0 }); f.close();
      onProgress(Math.round((i + 1) / all * 100));
      do await new Promise(r => setTimeout(r)); while (enc.encodeQueueSize > 6 && !bad);
    }
    if (!bad) await enc.flush();
    if (bad || !t.setup || t.samples.length !== all) throw bad || new Error('frames');
    enc.close();
    let music = null;
    try { const off = new OfflineAudioContext(1, Math.round(seconds * RATE), RATE); await score(off); music = await sound(await off.startRendering()); } catch { /* a clip without sound still works */ }
    return file(music ? [t, music] : [t], seconds);
  }
  return { make, pick };
})();
