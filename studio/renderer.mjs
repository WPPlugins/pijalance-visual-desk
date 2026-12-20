import { drawOutro } from "./outro.mjs";
import { paintMotion } from "./motion.mjs";
import { scheduleSoundtrack, soundtrackCredit } from "./soundtracks.mjs";

// Adapted from PIJAlance News public/admin.js at ba41856.
export function imageAt(url) {
  return new Promise(resolve => {
    if (!url) return resolve(null);
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = url;
  });
}

export async function imageFromFile(file) {
  const url = URL.createObjectURL(file);
  try { return await imageAt(url); }
  finally { URL.revokeObjectURL(url); }
}

export function createRenderer(style, logos) {
  /* Logo and credit placement shared by every video path. Tall videos (9:16) are trimmed to 4:5 or 3:4 in feeds and on profiles,
     so "safe" keeps the top corners inside that crop. The credit pill sits opposite the logo, level with it. */
  const cornerTop = (W, H, safe) => (safe !== "off" && H / W > 1.3) ? Math.round((H - W * 1.25) / 2 + W * 0.03) : Math.round(Math.min(W, H) * 0.035);
  const cornerSide = (W, H, safe) => Math.round(Math.min(W, H) * ((safe !== "off" && H / W > 1.3) ? 0.05 : 0.035));
  function creditAlpha(t, from, len) { if (t < from || t > from + len) return 0; return Math.min(1, (t - from) / 0.4, (from + len - t) / 0.4); }
  function drawCredit(g, W, H, text, x, y, h, a, slideIn, right) {
    if (!text || a <= 0.01) return; g.save(); g.globalAlpha = Math.min(1, a); g.textBaseline = "middle"; g.textAlign = "left";   // always left-aligned: a leftover "center" from the caption used to push the words out of the tag
    const maxPill = Math.max(W * 0.5, W - 2 * (Math.round(Math.min(W, H) * 0.22) + Math.min(W, H) * 0.08));
    let z = Math.round(h * 0.44), tag = "CREDIT", gap = h * 0.28, pad = h * 0.4, bar = Math.max(4, h * 0.11);
    const meas = () => { g.font = `800 ${Math.round(z * 0.8)}px ${style.font}`; const tw = g.measureText(tag).width; g.font = `700 ${z}px ${style.font}`; return [tw, g.measureText(text).width]; };
    let [tw, nw] = meas(); const zMin = Math.max(10, Math.round(h * 0.3));
    while (bar + pad + tw + gap + nw + pad > maxPill && z > zMin) { z -= 1; [tw, nw] = meas(); }
    if (bar + pad + tw + gap + nw + pad > maxPill) { let t2 = String(text); while (t2.length > 3 && bar + pad + tw + gap + nw + pad > maxPill) { t2 = t2.slice(0, -2); text = t2.trimEnd() + "\u2026"; [tw, nw] = meas(); } }   // very long credit: shortened with … so it never leaves the pill
    const w = bar + pad + tw + gap + nw + pad, dx = (right ? -w : 0) + (slideIn ? (1 - Math.min(1, a * 1.4)) * (right ? w : -w) * 0.25 : 0), X = x + dx;
    g.shadowColor = "rgba(0,0,0,.35)"; g.shadowBlur = 10; g.fillStyle = "rgba(11,11,12,.9)"; roundedRect(g, X, y, w, h, Math.round(h * 0.14)); g.fill(); g.shadowBlur = 0;
    g.fillStyle = style.accent; g.fillRect(X, y, bar, h);                       // the PIJAlance red line
    g.font = `800 ${Math.round(z * 0.8)}px ${style.font}`; g.fillText(tag, X + bar + pad, y + h / 2 + 1);
    g.fillStyle = "#fff"; g.font = `700 ${z}px ${style.font}`; g.fillText(text, X + bar + pad + tw + gap, y + h / 2 + 1); g.restore();
  }

  function roundedRect(g, x, y, w, h, r) { if (g.roundRect) { g.beginPath(); g.roundRect(x, y, w, h, r); } else { g.beginPath(); g.rect(x, y, w, h); } }
  // Breaks text into lines that fit maxWidth at the font already set on g, word by word.
  function wrapLines(g, text, maxWidth) {
    const words = String(text || "").split(/\s+/).filter(Boolean);
    const lines = []; let cur = "";
    for (const w of words) {
      const trial = cur ? cur + " " + w : w;
      if (cur && g.measureText(trial).width > maxWidth) { lines.push(cur); cur = w; } else cur = trial;
    }
    if (cur) lines.push(cur);
    return lines;
  }
  // Subtitle-style caption: every caption uses the same fixed size (never shrunk to force a
  // long sentence onto one line) and wraps onto up to two lines instead. The dark background
  // hugs exactly the wrapped text - its own box, not a full-width bar - and stays bottom-anchored
  // at yFrac whether it ends up one line or two.
  function captionBox(g, W, H, text, yFrac = 0.86, prog = 0, look = "news") {
    if (!text) return;
    const size = Math.round(Math.min(W, H) * 0.034);
    g.font = `600 ${size}px ${style.font}`;
    // A long caption is shown two lines at a time, one page after another across its time, so none of it is lost (it used to be cut after two lines).
    const all = wrapLines(g, text, W * 0.82), pages = Math.max(1, Math.ceil(all.length / 2)), pg = Math.min(pages - 1, Math.floor(Math.max(0, Math.min(0.999, prog)) * pages));
    const lines = all.slice(pg * 2, pg * 2 + 2);
    const lineH = size * 1.3, padX = 20, padY = 14;
    const widest = Math.min(W * .82, Math.max(...lines.map((l) => g.measureText(l).width)));
    const bw = widest + padX * 2, bh = lines.length * lineH + padY * 2;
    const bottomY = H * yFrac, boxTop = bottomY - bh;
    if (style.pijalanceCaption && (look === "card" || look === "panorama")) {
      style.pijalanceCaption(g, W, H, lines, look, bottomY, style);
      return;
    }
    g.save(); g.globalAlpha = 0.6; g.fillStyle = style.ink; roundedRect(g, (W - bw) / 2, boxTop, bw, bh, 10); g.fill(); g.restore();
    g.save(); g.fillStyle = "#fff"; g.textAlign = "center"; g.font = `600 ${size}px ${style.font}`;
    lines.forEach((line, i) => g.fillText(line, W / 2, boxTop + padY + size * 0.86 + i * lineH, W * .82));
    g.restore();
  }
  function titleFrame(g, W, H, logo, heading, label, detail, motion, time = 0) {
    g.fillStyle = style.ink;
    g.fillRect(0, 0, W, H);
    g.textAlign = "left";
    g.textBaseline = "alphabetic";

    const x = W * .10;
    const maxWidth = W * .80;
    const size = Math.round(Math.min(W * .074, H * .080));
    const headingFont = `750 ${size}px ${style.font}`;
    const labelFont = `750 ${Math.round(size * .34)}px ${style.font}`;
    g.font = headingFont;
    const lines = wrapLines(g, heading || "", maxWidth).slice(0, 5);
    const headlineMetrics = g.measureText("Hgj");
    const lineHeight = size * 1.10;

    g.font = labelFont;
    const labelMetrics = g.measureText(label || "");
    const labelHeight = label ? labelMetrics.actualBoundingBoxAscent + labelMetrics.actualBoundingBoxDescent : 0;
    const ruleHeight = Math.max(3, W * .007);
    const gap = size * .25;
    const titleHeight = headlineMetrics.actualBoundingBoxAscent + headlineMetrics.actualBoundingBoxDescent
      + Math.max(0, lines.length - 1) * lineHeight;
    const blockHeight = ruleHeight + gap + labelHeight + (label ? gap : 0) + titleHeight;
    const ruleTop = Math.max(H * .31, H * .53 - blockHeight / 2);
    const labelTop = ruleTop + ruleHeight + gap;
    const headingTop = labelTop + labelHeight + (label ? gap : 0);

    if (motion && time < 1.1) {
      g.save();
      // Keep motion out of the title block and the logo's header zone.
      g.beginPath();
      g.rect(0, H * .29, W, H * .71);
      g.rect(x - gap, ruleTop - gap, maxWidth + gap * 2, blockHeight + gap * 2);
      g.clip("evenodd");
      (style.paintMotion || paintMotion)(g, W, H, time, motion, style);
      g.restore();
    }

    if (logo) {
      const scale = Math.min(W * .40 / logo.naturalWidth, H * .16 / logo.naturalHeight);
      g.drawImage(logo, x, H * .12, logo.naturalWidth * scale, logo.naturalHeight * scale);
    }
    g.fillStyle = style.accent;
    g.fillRect(x, ruleTop, W * .14, ruleHeight);
    if (label) {
      g.font = labelFont;
      g.fillStyle = "#fff";
      g.fillText(label, x, labelTop + labelMetrics.actualBoundingBoxAscent, maxWidth);
    }
    g.fillStyle = "#fff";
    g.font = headingFont;
    lines.forEach((line, i) => {
      g.fillText(line, x, headingTop + headlineMetrics.actualBoundingBoxAscent + lineHeight * i, maxWidth);
    });
    if (detail) {
      g.font = `600 ${Math.round(size * .4)}px ${style.font}`;
      g.fillText(detail, x, H * .90, maxWidth);
    }
  }

  function storyFrame(g, W, H, scene) {
    g.fillStyle = style.ink;
    g.fillRect(0, 0, W, H);
    if (scene.img) {
      const img = scene.img;
      const scale = Math.max(W / img.naturalWidth, H / img.naturalHeight);
      const width = img.naturalWidth * scale, height = img.naturalHeight * scale;
      g.drawImage(img, (W - width) / 2, (H - height) / 2, width, height);
      if (scene.dim) {
        g.fillStyle = `rgba(0,0,0,${scene.dim})`;
        g.fillRect(0, 0, W, H);
      }
    }
    g.textAlign = "left";
    g.textBaseline = "alphabetic";
    if (!scene.text) return;
    if (style.pijalanceCaption && ["card", "panorama"].includes(scene.look)) {
      captionBox(g, W, H, scene.text, .86, 0, scene.look);
      return;
    }
    const size = Math.round(Math.min(W * .062, H * .081));
    g.font = `700 ${size}px ${style.font}`;
    const lines = wrapLines(g, scene.text, W * .78).slice(0, 7);
    const lineHeight = size * 1.22;
    const top = scene.look === "bold" ? H * .5 - (lines.length - 1) * lineHeight / 2 : H * .83 - (lines.length - 1) * lineHeight;
    g.fillStyle = style.accent;
    g.fillRect(W * .10, top - size * 1.19, W * .14, Math.max(3, W * .006));
    g.fillStyle = "#fff";
    lines.forEach((line, i) => g.fillText(line, W * .10, top + lineHeight * i, W * .78));
  }

  async function renderStoryVideo(scenes, opts, onp) {
    if (typeof VideoEncoder === "undefined" || typeof AudioEncoder === "undefined") throw new Error("Full story videos need a recent desktop Chrome or Edge.");
    scenes = (scenes || []).filter(scene => scene?.kind === "clip" ? scene.file : scene?.kind === "typed" && (scene.text || scene.file));
    if (!scenes.length) throw new Error("Add at least one clip, photo or line of story text.");
    const MB = await import("./mediabunny.mjs");
    if (!(await MB.canEncodeVideo("avc"))) throw new Error("This browser can't encode video. Try a recent desktop Chrome or Edge.");
    const musicCredit = opts.customMusic ? "Soundtrack · " + opts.customMusic.name : (style.soundtrackCredit || soundtrackCredit)(opts.soundtrack);
    const acodec = (await MB.canEncodeAudio("aac")) ? "aac" : (await MB.canEncodeAudio("opus")) ? "opus" : null;

    if (musicCredit && !opts.noSound && !acodec) throw new Error("This browser cannot encode the soundtrack. Try Chrome or Edge.");

    const FMT = { "9:16": [1080, 1920], "1:1": [1080, 1080], "4:5": [1080, 1350], "16:9": [1920, 1080] }[opts.format || ""] || [1080, 1920];
    const SC = Math.min(1, Math.max(0.4, Number(opts.scale) || 1)), W = Math.round(FMT[0] * SC / 2) * 2, H = Math.round(FMT[1] * SC / 2) * 2;
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H; const g = cv.getContext("2d");
    const within = (pr, ms, what) => Promise.race([pr, new Promise((_, no) => setTimeout(() => no(Object.assign(new Error(what + " took too long on this device"), { stage: "sound" })), ms))]);

    const AL = logos; const logo = AL.img;
    const DIM = Math.min(0.8, Math.max(0.1, Number(opts.dim) || 0.45)); // strength of the see-through black, set in the form

    // Open every clip up front so we know the real total duration before encoding a single frame,
    // and load every photo (lightly shrunk first, same as the rest of the admin's image uploads).
    const pendingCutaways = new Map();
    function loadCutaway(file) {
      if (!pendingCutaways.has(file)) pendingCutaways.set(file, (async () => {
        if (!file.type.startsWith("video/") && !/\.(mp4|mov|webm|m4v|mkv)$/i.test(file.name)) {
          const image = await imageFromFile(file);
          if (!image) throw new Error("Could not open cutaway image: " + file.name);
          return { image };
        }
        const source = new MB.Input({ formats: MB.ALL_FORMATS, source: new MB.BlobSource(file) });
        const track = await source.getPrimaryVideoTrack();
        if (!track || !await track.canDecode()) throw new Error("Could not open cutaway video: " + file.name);
        return { source, track, origin: await track.getFirstTimestamp() };
      })());
      return pendingCutaways.get(file);
    }

    let runningDur = 0;
    const prepared = [];
    for (const sc of scenes) {
      const cutaways = await Promise.all((sc.cutaways || []).map(file => file ? loadCutaway(file) : null));
      if (sc.kind === "clip") {
        const slow = 1 / Math.max(.5, Math.min(2, Number(sc.speed) || 1));
        const input = new MB.Input({ formats: MB.ALL_FORMATS, source: new MB.BlobSource(sc.file) });
        const vt = await input.getPrimaryVideoTrack();
        if (!vt || !await vt.canDecode()) throw new Error("Could not read clip: " + sc.file.name);
        const at = await input.getPrimaryAudioTrack().catch(() => null);
        const origin = await vt.getFirstTimestamp();
        const srcDur = (await vt.computeDuration()) - origin;
        if (!Number.isFinite(srcDur) || srcDur <= 0) throw new Error("Could not read clip duration: " + sc.file.name);
        const dur = srcDur * slow;
        prepared.push({ credit: String(sc.credit || "").trim(), kind: "clip", cutaways, vt, at, origin, srcDur, slow, dur, start: runningDur, vol: sc.vol === undefined || sc.vol === "" ? 1 : Math.max(0, Math.min(1, Number(sc.vol) / 100)), captions: String(sc.captions || "").split("\n").map((s) => s.trim()).filter(Boolean), dim: sc.dim ? DIM : 0 });
        runningDur += dur;
      } else {
        const img = sc.file ? await imageFromFile(sc.file) : null;
        if (sc.file && !img) throw new Error("Could not open image: " + sc.file.name);
        const captions = String(sc.text || "").split("\n").map(line => line.trim()).filter(Boolean);
        const words = captions.join(" ").split(/\s+/).length;
        const duration = Number(sc.duration);
        const dur = duration > 0 ? Math.max(1, Math.min(60, duration)) : Math.max(3, Math.min(12, words / 2.7 + 1));
        prepared.push({ credit: String(sc.credit || "").trim(), kind: "typed", cutaways, img, captions, dur, start: runningDur, look: opts.typeLook, dim: sc.dim ? DIM : 0 });
        runningDur += dur;
      }
    }
    if (!prepared.length) throw new Error("Couldn't read any of those files.");

    const INTRO_D = 2;
    let OUT = Math.max(5, Math.min(12, Number(opts.outroDuration) || 9));
    let outroImage, uploadedOutro;
    if (opts.outroFile) {
      if (opts.outroFile.type.startsWith("image/")) {
        outroImage = await imageFromFile(opts.outroFile);
        if (!outroImage) throw new Error("Could not open the uploaded outro image.");
      } else {
        const source = new MB.Input({ formats: MB.ALL_FORMATS, source: new MB.BlobSource(opts.outroFile) });
        const track = await source.getPrimaryVideoTrack();
        if (!track || !await track.canDecode()) throw new Error("Could not open the uploaded outro. Try an MP4 file.");
        const origin = await track.getFirstTimestamp();
        OUT = await track.computeDuration() - origin;
        if (!Number.isFinite(OUT) || OUT <= 0) throw new Error("Could not read the uploaded outro duration.");
        uploadedOutro = { track, origin, audio: await source.getPrimaryAudioTrack().catch(() => null) };
        if (uploadedOutro.audio && !acodec && !opts.noSound) throw new Error("This browser cannot preserve the uploaded outro audio.");
      }
    }
    const mainDur = INTRO_D + runningDur;

    let customMusic;
    if (opts.customMusic && !opts.noSound) {
      try {
        customMusic = await new OfflineAudioContext(2, 1, 48000).decodeAudioData(await opts.customMusic.arrayBuffer());
      } catch {
        throw new Error("Could not decode the uploaded soundtrack. Try an MP3 or WAV file.");
      }
    }
    const target = new MB.BufferTarget();
    const output = new MB.Output({ format: new MB.Mp4OutputFormat({ fastStart: "in-memory" }), target });
    if (musicCredit && !opts.noSound) output.setMetadataTags({ title: opts.intro?.line1, comment: musicCredit });
    const vsrc = new MB.CanvasSource(cv, { codec: "avc", bitrate: Math.min(3_000_000, Math.max(1_200_000, Math.round(W * H * 2.4))), keyFrameInterval: 2 });
    output.addVideoTrack(vsrc, { frameRate: 30 });
    const firstAt = prepared.find((p) => p.kind === "clip" && p.at)?.at || uploadedOutro?.audio;
    const sr = firstAt ? firstAt.sampleRate : 48000, chn = firstAt ? Math.min(2, firstAt.numberOfChannels || 2) : 2;
    let asrc = null; if (acodec && !opts.noSound) { asrc = new MB.AudioBufferSource({ codec: acodec, bitrate: 128_000 }); output.addAudioTrack(asrc); }
    await output.start();

    const FPS = 30, step = 1 / FPS;
    let cursor = 0;
    const cueAt = (scene, time) => {
      if (!scene.captions.length) return { cue: "", fraction: 0, cutaway: null, time: 0 };
      const progress = Math.min(scene.captions.length - .00001, Math.max(0, time / scene.dur) * scene.captions.length);
      const index = Math.floor(progress);
      return { cue: scene.captions[index], fraction: progress - index, cutaway: scene.cutaways[index],
        time: (progress - index) * scene.dur / scene.captions.length, index };
    };
    const logoOverlay = (p, t) => { const lw = Math.round(Math.min(W, H) * 0.22), lh = lw * (logo?.naturalHeight || 30) / (logo?.naturalWidth || 100), px = cornerSide(W, H, opts.safe), py = cornerTop(W, H, opts.safe);
      const logoX = style.logoPosition === "left" ? px : style.logoPosition === "center" ? (W - lw) / 2 : W - lw - px;
      g.save(); g.globalAlpha = 0.95; g.shadowColor = "rgba(0,0,0,.45)"; g.shadowBlur = 8; if (logo) g.drawImage(AL.pick(g, logoX, py, lw, lh), logoX, py, lw, lh); g.restore();
      if (!p) return; const gt = INTRO_D + p.start + t; let txt = "", a = 0;
      if (p.credit) { txt = p.credit; a = Math.min(1, (t + step) / Math.min(.22, p.dur / 3)); }
      else if (opts.credit && gt > INTRO_D + 1) { txt = opts.credit; const ph = (gt - INTRO_D - 1.5) % 14; a = creditAlpha(ph < 0 ? 99 : ph, 0, 4); if (gt > mainDur - 1) a = 0; }
      drawCredit(g, W, H, txt, style.logoPosition === "left" ? W - px : px, py, Math.max(lh, H * 0.03), a, true, style.logoPosition === "left"); };

    // 1) intro card
    for (let i = 0; i < INTRO_D * FPS; i++) { titleFrame(g, W, H, logo, opts.intro?.line1, opts.intro?.strap, "", opts.trans, i * step); await vsrc.add(cursor, step); cursor += step; }
    // Visual cutaways follow the caption clock. The main scene stays on its original audio track.
    async function cutawayFrame(cue, state) {
      if (state.index !== cue.index) {
        await state.iterator?.return();
        state.index = cue.index;
        state.iterator = null;
        state.next = null;
        state.current = null;
        if (cue.cutaway?.track) {
          const sink = new MB.CanvasSink(cue.cutaway.track, { width: W, height: H, fit: "cover", poolSize: 0 });
          state.iterator = sink.canvases();
          state.next = await state.iterator.next();
        }
      }
      if (!cue.cutaway) return null;
      if (cue.cutaway.image) return cue.cutaway.image;
      while (state.next && !state.next.done && (state.next.value.timestamp - cue.cutaway.origin <= cue.time || !state.current)) {
        state.current = state.next.value.canvas;
        state.next = await state.iterator.next();
      }
      if (!state.current) throw new Error("The cutaway video did not contain a usable frame.");
      return state.current;
    }

    for (const p of prepared) {
      const state = {};
      try {
        const compose = async (time, base = null) => {
          const cue = cueAt(p, time);
          const alternative = await cutawayFrame(cue, state);
          if (alternative || base || p.img) {
            const image = alternative || base || p.img;
            const zoom = Math.max(W / image.width, H / image.height);
            const w = image.width * zoom, h = image.height * zoom;
            g.drawImage(image, (W - w) / 2, (H - h) / 2, w, h);
            if (p.dim) {
              g.fillStyle = `rgba(0,0,0,${p.dim})`;
              g.fillRect(0, 0, W, H);
            }
            (style.paintMotion || paintMotion)(g, W, H, time, opts.trans, style);
            captionBox(g, W, H, cue.cue, .86, cue.fraction, opts.typeLook);
          } else {
            storyFrame(g, W, H, { ...p, text: cue.cue });
            (style.paintMotion || paintMotion)(g, W, H, time, opts.trans, style);
          }
          logoOverlay(p, time);
        };
        if (p.kind === "clip") {
          const sink = new MB.CanvasSink(p.vt, { width: W, height: H, fit: "cover" });
          for await (const fr of sink.canvases()) {
            const time = Math.max(0, (fr.timestamp - p.origin) * p.slow);
            if (time >= p.dur) break;
            await compose(time, fr.canvas);
            await vsrc.add(cursor + time, Math.min(p.dur - time, (fr.duration || step) * p.slow));
            onp && onp(Math.min(90, Math.round((cursor + time + step) / (mainDur + OUT) * 90)));
          }
        } else {
          for (let i = 0; i * step < p.dur - 1e-8; i++) {
            const time = i * step;
            await compose(time);
            await vsrc.add(cursor + time, Math.min(step, p.dur - time));
          }
          onp && onp(Math.min(90, Math.round((cursor + p.dur) / (mainDur + OUT) * 90)));
        }
      } finally {
        await state.iterator?.return();
      }
      cursor += p.dur;
    }
    for (const promise of pendingCutaways.values()) (await promise).source?.dispose();
    onp && onp(90, "Drawing the ending");
    if (uploadedOutro) {
      const sink = new MB.CanvasSink(uploadedOutro.track, { width: W, height: H, fit: "contain" });
      for await (const fr of sink.canvases()) {
        const time = Math.max(0, fr.timestamp - uploadedOutro.origin);
        if (time >= OUT) break;
        g.fillStyle = style.ink;
        g.fillRect(0, 0, W, H);
        g.drawImage(fr.canvas, 0, 0, W, H);
        await vsrc.add(cursor + time, Math.min(fr.duration || step, OUT - time));
      }
    } else {
      const design = { preset: opts.outroPreset, title: opts.outro?.line1, subtitle: opts.outro?.line2,
        accent: style.accent, ink: style.ink, socials: opts.outroSocials, font: style.font, logo };
      for (let i = 0; i * step < OUT - 1e-8; i++) {
        if (outroImage) {
          g.fillStyle = style.ink;
          g.fillRect(0, 0, W, H);
          const scale = Math.min(W / outroImage.width, H / outroImage.height);
          const ow = outroImage.width * scale, oh = outroImage.height * scale;
          g.drawImage(outroImage, (W - ow) / 2, (H - oh) / 2, ow, oh);
        } else {
          drawOutro(g, W, H, i * step, design);
        }
        await vsrc.add(cursor + i * step, Math.min(step, OUT - i * step));
      }
    }
    vsrc.close(); onp && onp(91, "Mixing the sound");

    if (asrc) {
      const addMusic = (context, gain, duration, offset = 0) => {
        if (!customMusic) {
          (style.scheduleSoundtrack || scheduleSoundtrack)(context, gain, duration, opts.soundtrack, offset > 0);
          return;
        }
        const source = context.createBufferSource();
        source.buffer = customMusic;
        source.loop = true;
        source.connect(gain);
        source.start(0, offset % customMusic.duration);
      };
      // The sound track, like a small video editor: music (with its own volume), each clip's own sound, an optional voice-over,
      // and automatic "ducking": the music dips while anyone is speaking (a clip or the voice) and comes back afterwards.
      const mix = opts.mix || { music: 1, clips: 0.35, duck: true, duckTo: 0.25, voice: 1, voiceAt: 2, voiceFile: null };
      const off = new OfflineAudioContext(chn, Math.ceil(mainDur * sr), sr);
      const bedGain = off.createGain();
      bedGain.gain.value = mix.music;
      bedGain.connect(off.destination);
      addMusic(off, bedGain, mainDur);
      const BIN = 0.05, env = new Float32Array(Math.ceil(mainDur / BIN) + 4);
      const addEnv = (buf, when, lvl, rate) => { const d = buf.getChannelData(0), sr2 = buf.sampleRate, blk = Math.max(1, Math.floor(sr2 * BIN)); for (let s0 = 0; s0 < d.length; s0 += blk) { let sum = 0, n = 0; for (let k = s0; k < Math.min(d.length, s0 + blk); k += 4) { sum += d[k] * d[k]; n++; } const rms = Math.sqrt(sum / Math.max(1, n)) * lvl, bin = Math.floor((when + (s0 / sr2) * rate) / BIN); if (bin >= 0 && bin < env.length && rms > env[bin]) env[bin] = rms; } };
      for (const p of prepared) {
        if (p.kind !== "clip" || !p.at) continue; const lvl = mix.clips * (p.vol == null ? 1 : p.vol); if (lvl <= 0.001) continue;
        const dry = off.createGain(); dry.gain.value = lvl; dry.connect(off.destination);
        for await (const ab of new MB.AudioBufferSink(p.at).buffers()) {
          const src = off.createBufferSource(); src.buffer = ab.buffer; src.playbackRate.value = 1 / p.slow;
          const local = ab.timestamp - p.origin;
          const trim = Math.max(0, -local);
          const length = Math.min(ab.buffer.duration - trim, p.srcDur - Math.max(0, local));
          if (length <= 0) continue;
          const when = INTRO_D + p.start + Math.max(0, local) * p.slow;
          src.connect(dry);
          src.start(when, trim, length);
          addEnv(ab.buffer, when, lvl, p.slow);
        }
      }
      if (mix.voiceFile) {
        try {
          const vb = await off.decodeAudioData(await mix.voiceFile.arrayBuffer()), vg = off.createGain(); vg.gain.value = mix.voice; vg.connect(off.destination);
          const vs = off.createBufferSource(); vs.buffer = vb; vs.connect(vg); vs.start(mix.voiceAt); addEnv(vb, mix.voiceAt, mix.voice, 1);
          if (mix.voiceAt + vb.duration > mainDur + 0.5 && opts.warn) opts.warn(`Your voice runs ${Math.round(mix.voiceAt + vb.duration - mainDur)} seconds past the end of the video scenes, so the last part is cut. Add a scene or shorten the voice.`);
        } catch (e) { if (opts.warn) opts.warn("I could not read that voice file, so the video was made without it."); }
      }
      if (mix.duck) {
        const thr = 0.012, HOLD = 7, spk = new Uint8Array(env.length); let last = -999; for (let i = 0; i < env.length; i++) { if (env[i] > thr) last = i; spk[i] = i - last <= HOLD ? 1 : 0; }
        const g0 = mix.music; let on = false; bedGain.gain.setValueAtTime(g0, 0);
        for (let i = 0; i < spk.length; i++) { const t = i * BIN; if (spk[i] && !on) { on = true; bedGain.gain.setTargetAtTime(g0 * mix.duckTo, Math.max(0, t - 0.08), 0.1); } else if (!spk[i] && on) { on = false; bedGain.gain.setTargetAtTime(g0, t, 0.35); } }
      }
      const mainBuf = await within(off.startRendering(), 120000, "Mixing the sound"); onp && onp(93, "Encoding the sound");
      await within(asrc.add(mainBuf), 120000, "Encoding the sound");
      const offOutro = new OfflineAudioContext(chn, Math.ceil(OUT * sr), sr), outroGain = offOutro.createGain(); outroGain.gain.value = mix.music; outroGain.connect(offOutro.destination);
      if (uploadedOutro) {
        if (uploadedOutro.audio) {
          for await (const packet of new MB.AudioBufferSink(uploadedOutro.audio).buffers()) {
            const start = packet.timestamp - uploadedOutro.origin;
            const trim = Math.max(0, -start);
            const length = Math.min(packet.buffer.duration - trim, OUT - Math.max(0, start));
            if (length <= 0) continue;
            const source = offOutro.createBufferSource();
            source.buffer = packet.buffer;
            source.connect(offOutro.destination);
            source.start(Math.max(0, start), trim, length);
          }
        }
      } else {
        addMusic(offOutro, outroGain, OUT, mainDur);
        if (customMusic) {
          outroGain.gain.setValueAtTime(mix.music, OUT - 1);
          outroGain.gain.linearRampToValueAtTime(0, OUT);
        }
      }
      await within(asrc.add(await within(offOutro.startRendering(), 60000, "Making the ending music")), 90000, "Encoding the ending music");
      asrc.close(); onp && onp(96, "Finishing the file");
    }
    await within(output.finalize(), 120000, "Finishing the file");
    onp && onp(100);
    const blob = new Blob([target.buffer], { type: "video/mp4" });
    if (blob.size < 1000) throw new Error("Rendering failed - please try again.");
    const baseName = (scenes.find((s) => s.file)?.file.name || "story").replace(/\.\w+$/, "");
    return new File([blob], baseName + "-story.mp4", { type: "video/mp4" });
  }


  function graphics(job) {
    const { width: W, height: H, title, layout, points: ALLPTS = [], pictures: PICS = [] } = job;
    const bg = PICS[0], logoPos = style.logoPosition, STRAP = job.category.toUpperCase(), MARK = STRAP;
    const LABELS = job.labels;
    const S = { red: style.accent, red2: style.secondary, ink: style.ink, font: style.font, serif: style.serif };
    const siteUrl = () => style.domain || style.name;
    const hasNum = (t) => /(₦|\$|£|€)?\s?\d[\d,.]*\s?(%|percent|million|billion|trillion|bn|m|k|people|killed|dead|states|days|years)?/i.test(t) && /\d/.test(t);
    const bigNum = (t) => { const m = String(t).match(/(₦|N|\$|£|€)?\s?\d[\d,.]*\s?(%|percent|million|billion|trillion|bn|m\b|k\b)?(\s(people|killed|states|days|years|persons|deaths))?/i); return m ? m[0].trim() : ""; };
    const isQuote = (t) => /["“”]/.test(t) && t.length > 30;
    let curBg = null, ZMODE = "", ZMIN = {}, ZKEY = "";
    function photo(g, x, y, w, h, focus = 0.5, zoom = 1) {
      const im = curBg || bg; if (!im) { g.fillStyle = "#26262b"; g.fillRect(x, y, w, h); return; }
      const whole = job.fit === "whole";
      if (job.focus != null && !whole) focus = job.focus;
      g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
      if (whole) {
        // Show the whole picture: a soft blurred copy fills the page, the real picture sits on top uncropped
        const rc = Math.max(w / im.width, h / im.height); g.filter = "blur(24px) brightness(.6)"; g.drawImage(im, x + (w - im.width * rc) / 2, y + (h - im.height * rc) / 2, im.width * rc, im.height * rc); g.filter = "none";
        const rf = Math.min(w / im.width, h / im.height), iw = im.width * rf, ih = im.height * rf; g.drawImage(im, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
      } else { const r = Math.max(w / im.width, h / im.height) * zoom, iw = im.width * r, ih = im.height * r; g.drawImage(im, x + (w - iw) * focus, y + (h - ih) / 2, iw, ih); }
      g.restore();
    }
    function logo(g, W, H, AL, onDark, yFrac = 0.028) {
      const lg = onDark ? AL.img : (AL.dark || AL.img); const lw = W * 0.25, lh = lg ? lw * (lg.height / lg.width) : H * .03, x = logoPos === "center" ? (W - lw) / 2 : logoPos === "right" ? W - lw - W * 0.04 : W * 0.04;
      if (lg && onDark === "photo") { g.save(); g.shadowColor = "rgba(0,0,0,.5)"; g.shadowBlur = 10; g.drawImage(AL.img, x, H * yFrac, lw, lh); g.restore(); } else if (lg) g.drawImage(lg, x, H * yFrac, lw, lh);
      const cr = job.credit; if (cr && cr.trim()) drawCredit(g, W, H, cr.trim(), logoPos === "right" || logoPos === "center" ? W * 0.04 : W - W * 0.04, H * yFrac, Math.max(lh, H * 0.03), 1, false, logoPos === "left");   // static, opposite the logo
    }
    // Fits text into a box (width, height and line count). All slides of one carousel then share the smallest size found, so the typography stays consistent. If it still cannot fit, the last line ends with an ellipsis instead of running into the footer.
    let BODYK = false, BW = 800;
    function fitLines(g, t, maxW, size, weight, family, maxLines, maxH, lead = 1.2, sub = "") {
      if (BODYK) { size *= 0.78; weight = 600; }
      const key = ZKEY + sub; let z = size; if (ZMODE === "apply" && ZMIN[key]) z = Math.min(z, ZMIN[key]); let lines;
      for (;;) { g.font = `${weight} ${z}px ${family}`; lines = wrapLines(g, t, maxW); if ((lines.length <= maxLines && (!maxH || lines.length * z * lead <= maxH) && lines.every((l) => g.measureText(l).width <= maxW + 1)) || z <= 20) break; z -= 2; }
      const keep = Math.max(1, Math.min(maxLines, maxH ? Math.floor(maxH / (z * lead)) : maxLines));
      if (lines.length > keep) { lines = lines.slice(0, keep); let l = lines[keep - 1]; while (l.length > 3 && g.measureText(l + "\u2026").width > maxW) l = l.slice(0, -1).replace(/\s+\S*$/, ""); lines[keep - 1] = l.replace(/[,;:\s]+$/, "") + "\u2026"; }
      if (ZMODE === "collect") ZMIN[key] = Math.min(ZMIN[key] || 1e9, z);
      return { lines, z };
    }
    // Draws centred or left text line by line; the keyword is drawn in red as part of the line, so nothing is painted twice.
    function drawLines(g, lines, x, y0, lh, align, kw, kwColor) {
      g.textAlign = "left";
      lines.forEach((l, k) => { const y = y0 + k * lh, x0 = align === "center" ? x - g.measureText(l).width / 2 : x, at = kw ? l.toLowerCase().indexOf(kw.toLowerCase()) : -1;
        if (at < 0) { g.fillText(l, x0, y); return; }
        const pre = l.slice(0, at), mid = l.slice(at, at + kw.length), post = l.slice(at + kw.length), fc = g.fillStyle; let cx = x0;
        g.fillText(pre, cx, y); cx += g.measureText(pre).width; g.fillStyle = kwColor || S.red; g.fillText(mid, cx, y); cx += g.measureText(mid).width; g.fillStyle = fc; g.fillText(post, cx, y); });
    }
    function logoBox(g, x, w, H, AL, onDark, yFrac = 0.04) { const lg = onDark ? AL.img : (AL.dark || AL.img); const lw = Math.min(w * 0.55, H * 0.5), lh = lg ? lw * (lg.height / lg.width) : H * .03, lx = logoPos === "center" ? x + (w - lw) / 2 : logoPos === "right" ? x + w - lw - w * 0.06 : x + w * 0.06; if (lg) g.drawImage(lg, lx, H * yFrac, lw, lh);
      const cr = job.credit; if (cr && cr.trim()) drawCredit(g, x + w, H, cr.trim(), logoPos === "right" || logoPos === "center" ? x + w * 0.06 : x + w - w * 0.06, H * yFrac, Math.max(lh, H * 0.03), 1, false, logoPos === "left"); }
    function footer(g, W, H, dark, y = 0.945) { g.textAlign = "center"; g.fillStyle = S.red2; g.fillRect(W * 0.36, H * (y - 0.06), W * 0.28, Math.max(4, H * 0.0055)); g.fillStyle = dark ? "#fff" : S.ink; g.font = `700 ${W * 0.031}px ${S.serif}`; g.textBaseline = "alphabetic"; g.fillText(siteUrl(), W / 2, H * y); g.textAlign = "left"; }
    function counter(g, W, H, n, total, dark) { if (total < 3) return; const bw = W * 0.84 / (total), x0 = W * 0.08, y = H * 0.985 - H * 0.012; for (let i = 0; i < total; i++) { g.fillStyle = i === n ? S.red : (dark ? "rgba(255,255,255,.28)" : "rgba(0,0,0,.15)"); g.fillRect(x0 + i * bw + 3, y, bw - 6, Math.max(5, H * 0.005)); } }
    const keyword = (t) => (t.match(/[\p{L}\p{N}₦%,.]+/gu) || []).filter((w) => w.length > 5).sort((a, b) => b.length - a.length)[0] || "";

    // ---- templates: each returns a canvas ----
    function slide(tpl, W, H, i, total, kind, text, AL) {
      const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d"); g.textBaseline = "alphabetic"; const u = W / 1080, wide = W / H > 1.5;
      const focus = [0.5, 0.15, 0.85, 0.35, 0.65, 0.5, 0.2, 0.8][i % 8], zoom = 1 + (i % 3) * 0.12; curBg = PICS.length ? PICS[i % PICS.length] : bg;
      const strap = STRAP, mark = MARK || STRAP; const endText = job.closing || "Read the full story on our website";
      let t = kind === "end" ? endText : text;
      let look = tpl;
      if ((tpl === "timeline" || tpl === "steps") && kind !== "point") look = "bold";
      if (tpl === "auto") look = kind === "cover" ? "bold" : kind === "end" ? "brief" : isQuote(t) ? "quote" : (hasNum(t) && bigNum(t).length >= 2 && bigNum(t).length < 16) ? "stat" : (["brief", "editorial", "dispatch"][i % 3]);
      // Page 1 is the headline (big, heavy). The pages after it are body text: lighter and smaller, so they read as the story, not as more headlines. The closing page keeps its own style.
      BODYK = kind === "point" && !["stat", "quote", "timeline", "steps"].includes(look); BW = BODYK ? 600 : 800;
      ZKEY = look + ":" + (kind === "cover" ? "c" : kind === "end" ? "e" : "p") + (wide ? "w" : "");
      const kw = kind === "cover" ? keyword(t) : "", footBottom = H * 0.865; // nothing but the footer is drawn below this line
      const shade = (a1, a2, from = 0.3) => { g.fillStyle = `rgba(0,0,0,${a1})`; g.fillRect(0, 0, W, H); const gr = g.createLinearGradient(0, H * from, 0, H); gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, `rgba(0,0,0,${a2})`); g.fillStyle = gr; g.fillRect(0, 0, W, H); };
      const swipe = (col) => { if (total > 2 && i === 0) { g.textAlign = "right"; g.fillStyle = col; g.fillText("Swipe →", W * 0.93, H * 0.955); g.textAlign = "left"; } };
      if (["brief", "feature", "dispatch"].includes(look)) {
        const light = look === "brief";
        const split = look === "feature";
        g.fillStyle = light ? "#fff" : S.ink;
        g.fillRect(0, 0, W, H);
        const px = W * .07, pw = W * .86;
        if (curBg) {
          if (split) photo(g, W * .57, H * .17, W * .43, H * .66, focus, zoom);
          else photo(g, px, H * .15, pw, H * .36, focus, zoom);
        }
        logo(g, W, H, AL, !light);
        const textWidth = split && curBg ? W * .45 : pw;
        const top = curBg && !split ? H * .60 : H * .36;
        g.fillStyle = light ? S.ink : "#fff";
        g.font = `750 ${Math.min(W, H) * .032}px ${S.font}`;
        g.fillText(mark, px, top - H * .016, textWidth);
        g.fillStyle = S.red;
        g.fillRect(px, top, textWidth * (look === "dispatch" ? .92 : .21), Math.max(3, H * .006));
        const f = fitLines(g, t, textWidth, Math.min(W * .077, H * .11), BW, split ? S.serif : S.font, 6, H * .81 - top, 1.12);
        g.fillStyle = light ? S.ink : "#fff";
        g.font = `${BW} ${f.z}px ${split ? S.serif : S.font}`;
        drawLines(g, f.lines, px, top + f.z * 1.36, f.z * 1.12, "left", "");
        footer(g, W, H, !light);
        counter(g, W, H, i, total, !light);
      } else if (look === "timeline") {
        photo(g, 0, 0, W, H, focus, zoom); g.fillStyle = "rgba(11,11,12,.88)"; g.fillRect(0, 0, W, H); logo(g, W, H, AL, true);
        const n = ALLPTS.length, x = W * 0.12, y0 = H * 0.25, y1 = H * 0.86, avail = y1 - y0, cur = kind === "point" ? i - 1 : -1, ah = cur >= 0 ? Math.min(H * 0.2, avail * 0.5) : 0, rh = (avail - ah) / Math.max(1, n - (cur >= 0 ? 1 : 0));
        g.strokeStyle = "rgba(255,255,255,.3)"; g.lineWidth = 4 * u; g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y1); g.stroke(); g.font = `800 ${26 * u}px ${S.font}`; g.fillStyle = S.red; g.fillText((strap + "  ·  HOW IT UNFOLDED").slice(0, 46), W * 0.07, H * 0.215);
        let yy = y0; const tz = Math.min(27 * u, rh * 0.62);
        ALLPTS.forEach((p, k) => { const on = k === cur, hh = on ? ah : rh, yc = yy + (on ? 0 : hh / 2); g.fillStyle = on ? S.red : (k < cur ? "#fff" : "rgba(255,255,255,.35)"); g.beginPath(); g.arc(x, on ? yy + 22 * u : yc, (on ? 18 : 9) * u, 0, 7); g.fill();
          if (on) { const f = fitLines(g, p, W * 0.72, 52 * u, 800, S.font, 4, ah - 8 * u, 1.15); g.font = `${BW} ${f.z}px ${S.font}`; g.fillStyle = "#fff"; f.lines.forEach((l, q) => g.fillText(l, x + 50 * u, yy + 22 * u + f.z * 0.35 + q * f.z * 1.15)); }
          else { g.font = `600 ${tz}px ${S.font}`; g.fillStyle = k < cur ? "rgba(255,255,255,.7)" : "rgba(255,255,255,.45)"; let tx = p; while (g.measureText(tx).width > W * 0.72 && tx.length > 8) tx = tx.slice(0, -2); g.fillText(tx === p ? p : tx.trim() + "…", x + 50 * u, yc + tz * 0.35); } yy += hh; });
        g.textAlign = "center"; g.fillStyle = "#fff"; g.font = `700 ${W * 0.026}px ${S.serif}`; g.fillText(siteUrl(), W / 2, H * 0.955); g.textAlign = "left"; counter(g, W, H, i, total, true);
      } else if (look === "steps") {
        photo(g, 0, 0, W, H, focus, zoom + 0.05); shade(0.62, 0.55, 0.5); logo(g, W, H, AL, "photo"); const n = Math.max(1, ALLPTS.length), num = String(i);
        g.font = `800 ${28 * u}px ${S.font}`; const lab = "STEP " + i + " OF " + n, cw = g.measureText(lab).width + 44 * u, cy = H * 0.2; g.fillStyle = S.red; g.fillRect(W * 0.07, cy, cw, 58 * u); g.fillStyle = "#fff"; g.fillText(lab, W * 0.07 + 22 * u, cy + 40 * u);
        g.font = `200 ${Math.min(300 * u, H * 0.26)}px ${S.font}`; g.fillText(num, W * 0.06, H * 0.2 + 58 * u + Math.min(300 * u, H * 0.26) * 0.92); const ry = H * 0.2 + 58 * u + Math.min(300 * u, H * 0.26) * 1.02 + 20 * u; g.fillStyle = S.red; g.fillRect(W * 0.07, ry, 80 * u, 8 * u);
        const aT = ry + 36 * u, aH = footBottom - aT, f = fitLines(g, t, W * 0.84, 62 * u, 700, S.font, 8, aH, 1.22); g.font = `700 ${f.z}px ${S.font}`; g.fillStyle = "#fff"; drawLines(g, f.lines, W * 0.07, aT + f.z * 0.9, f.z * 1.22, "left", ""); g.textAlign = "left"; g.font = `700 ${W * 0.026}px ${S.serif}`; g.fillText(siteUrl(), W * 0.07, H * 0.955); counter(g, W, H, i, total, true);
      } else if (look === "magazine") {
        photo(g, 0, 0, W, H, focus, zoom + 0.04); shade(0.18, 0.9, 0.35); logo(g, W, H, AL, "photo");
        const chip = kind === "point" ? String(i).padStart(2, "0") : kind === "end" ? style.name.toUpperCase() : (mark || style.name.toUpperCase()), bot = H * 0.875, topLim = H * 0.24 + 110 * u, f = fitLines(g, t, W * 0.84, 92 * u, 700, S.serif, 6, bot - topLim, 1.2), lh = f.z * 1.2, yb = bot - (f.lines.length - 1) * lh - f.z * 0.2, cy = yb - f.z - 90 * u;
        g.font = `800 ${34 * u}px ${S.serif}`; const cw = g.measureText(chip).width + 52 * u; g.fillStyle = "#fff"; g.fillRect(W * 0.07, cy, cw, 70 * u); g.fillStyle = S.red; g.fillText(chip, W * 0.07 + 26 * u, cy + 49 * u);
        g.font = `700 ${f.z}px ${S.serif}`; g.fillStyle = "#fff"; drawLines(g, f.lines, W * 0.07, yb, lh, "left", ""); g.font = `700 ${W * 0.026}px ${S.serif}`; g.fillText(siteUrl(), W * 0.07, H * 0.955); swipe("#fff"); counter(g, W, H, i, total, true);
      } else if (look.startsWith("african-angle-")) {
        if (!style.africanAngle) throw new Error("This layout is available only in the African Angle workspace.");
        style.africanAngle(look, {
          g, W, H, t, mark, kind, style, logos: AL, hasPhoto: Boolean(curBg), isBody: BODYK, credit: job.credit,
          photo: () => photo(g, 0, 0, W, H, focus),
          fit: (...args) => fitLines(g, ...args),
          drawCredit: (x, y, height) => drawCredit(g, W, H, job.credit.trim(), x, y, height, 1, false, false)
        });
      } else if (look === "editorial") {
        photo(g, 0, 0, W, H, focus, zoom + 0.05); g.fillStyle = "rgba(0,0,0,.5)"; g.fillRect(0, 0, W, H); logo(g, W, H, AL, "photo");
        g.fillStyle = "#fff"; g.font = `700 ${22 * u}px ${S.font}`; const lgE = AL.img, sy = H * 0.028 + (lgE ? W * 0.25 * (lgE.height / lgE.width) : 0) + 40 * u; g.textAlign = "right"; g.fillText((strap + "  ·  " + siteUrl().toUpperCase()).slice(0, 60), W * 0.93, sy); g.textAlign = "left";
        const up = t.toUpperCase(), isC = kind === "cover"; let aT = H * 0.5;
        if (!isC) { const nz = Math.min(300 * u, H * 0.24); g.font = `200 ${nz}px ${S.font}`; g.fillStyle = "#fff"; g.fillText(String(i).padStart(2, "0"), W * 0.06, H * 0.2 + nz); g.fillStyle = S.red; g.fillRect(W * 0.07, H * 0.2 + nz + 24 * u, 80 * u, 8 * u); aT = H * 0.2 + nz + 70 * u; }
        const aH = footBottom - aT, f = fitLines(g, up, W * (isC ? 0.86 : 0.7), (isC ? 92 : 44) * u, isC ? 800 : 600, S.font, isC ? 6 : 8, aH, 1.18), lh = f.z * 1.18; g.font = `${isC ? 800 : 600} ${f.z}px ${S.font}`; g.fillStyle = "#fff"; drawLines(g, f.lines, W * 0.07, aT + f.z * 0.9, lh, "left", "");
        g.strokeStyle = "#fff"; g.lineWidth = 3 * u; const ax = W * 0.9, ay = H * 0.92, r = 30 * u; g.beginPath(); g.moveTo(ax - r, ay - r); g.lineTo(ax + r, ay + r); g.moveTo(ax + r, ay - r * 0.2); g.lineTo(ax + r, ay + r); g.lineTo(ax - r * 0.2, ay + r); g.stroke(); counter(g, W, H, i, total, true);
      } else if (look === "breaking") {
        photo(g, 0, 0, W, H, focus, zoom + 0.05); shade(0.3, 0.92, 0.3); logo(g, W, H, AL, "photo");
        const isB = !mark || mark === "BREAKING", tag1 = kind === "point" ? "KEY POINT" : (isB ? "BREAKING" : mark), tag2 = kind === "point" ? String(i).padStart(2, "0") : (isB ? "NEWS" : ""), th = 62 * u, py2 = H * 0.865 - 56 * u, bot = py2 - 34 * u;
        const f = fitLines(g, t, W * 0.86, 76 * u, 700, S.font, 5, bot - (H * 0.24 + th + 40 * u), 1.18), lh = f.z * 1.18, yb = bot - (f.lines.length - 1) * lh - f.z * 0.2, ty2 = yb - f.z - 70 * u;
        g.font = `800 ${34 * u}px ${S.font}`; const w1 = g.measureText(tag1).width + 44 * u, w2 = tag2 ? g.measureText(tag2).width + 44 * u : 0; g.fillStyle = S.red; g.fillRect(W * 0.07, ty2, w1, th); g.fillStyle = "#fff"; if (w2) g.fillRect(W * 0.07 + w1, ty2, w2, th); g.fillText(tag1, W * 0.07 + 22 * u, ty2 + 44 * u); if (w2) { g.fillStyle = S.ink; g.fillText(tag2, W * 0.07 + w1 + 22 * u, ty2 + 44 * u); }
        g.font = `700 ${f.z}px ${S.font}`; g.fillStyle = "#fff"; drawLines(g, f.lines, W * 0.07, yb, lh, "left", "");
        g.font = `700 ${28 * u}px ${S.font}`; const lbl = "Full story on " + siteUrl().replace("www.", ""), pw2 = g.measureText(lbl).width + 56 * u; g.fillStyle = S.red; g.beginPath(); g.roundRect ? g.roundRect(W * 0.07, py2, pw2, 56 * u, 28 * u) : g.rect(W * 0.07, py2, pw2, 56 * u); g.fill(); g.fillStyle = "#fff"; g.fillText(lbl, W * 0.07 + 28 * u, py2 + 38 * u); counter(g, W, H, i, total, true);
      } else if (look === "bold") {
        photo(g, 0, 0, W, H, focus, zoom + 0.05); shade(0.32, 0.88, 0.3); logo(g, W, H, AL, "photo");
        const bot = H * 0.875, f = fitLines(g, t, W * 0.86, 104 * u, 800, S.font, 6, bot - (H * 0.24 + 80 * u), 1.08), lh = f.z * 1.08, yb = bot - (f.lines.length - 1) * lh - f.z * 0.2, ys = yb - f.z - 52 * u;
        g.fillStyle = S.red; g.fillRect(W * 0.07, ys, 90 * u, 9 * u); g.font = `800 ${28 * u}px ${S.font}`; g.fillStyle = "#fff"; g.fillText(strap, W * 0.07 + 112 * u, ys + 11 * u);
        g.font = `${BW} ${f.z}px ${S.font}`; g.fillStyle = "#fff"; drawLines(g, f.lines, W * 0.07, yb, lh, "left", kw); g.fillStyle = "#fff"; g.font = `700 ${W * 0.028}px ${S.serif}`; g.fillText(siteUrl(), W * 0.07, H * 0.955); swipe("#fff"); counter(g, W, H, i, total, true);
      } else if (look === "pan" || look === "light" || look === "house") {
        if (!style.pijalanceGraphics) throw new Error("This layout requires PIJAlance access.");
        style.pijalanceGraphics(look, { g, W, H, i, total, kind, t, kw, u, focus, zoom, S, PICS, bg, BW, footBottom,
          photo, shade, logo: (context, width, height, onDark) => logo(context, width, height, AL, onDark),
          logoBox: (context, x, width, height, onDark) => logoBox(context, x, width, height, AL, onDark),
          fitLines, drawLines, footer, counter, siteUrl
        });
      } else if (look === "stat") {
        const n = bigNum(t); g.fillStyle = S.ink; g.fillRect(0, 0, W, H); logo(g, W, H, AL, true); const nz = Math.min(300 * u, H * 0.26), f1 = fitLines(g, n, W * 0.86, nz, 800, S.font, 1, 0, 1.2, "n"); g.textAlign = "center"; g.font = `800 ${f1.z}px ${S.font}`; g.fillStyle = S.red; g.fillText(n, W / 2, H * 0.2 + f1.z * 1.05);
        const rest = t.replace(n, "").replace(/^[\s,.\-]+/, "") || t, aT = H * 0.2 + f1.z * 1.05 + 40 * u, aH = footBottom - aT, f = fitLines(g, rest, W * 0.84, 58 * u, 700, S.font, 6, aH, 1.2); g.font = `700 ${f.z}px ${S.font}`; g.fillStyle = "#fff"; drawLines(g, f.lines, W / 2, aT + f.z * 0.9, f.z * 1.2, "center", ""); footer(g, W, H, true); counter(g, W, H, i, total, true);
      } else if (look === "quote") {
        g.fillStyle = S.red; g.fillRect(0, 0, W, H); logo(g, W, H, AL, true); const qz = Math.min(300 * u, H * 0.22); g.fillStyle = "rgba(255,255,255,.28)"; g.font = `800 ${qz * 1.4}px ${S.serif}`; g.fillText("“", W * 0.06, H * 0.2 + qz * 0.9);
        const q = t.replace(/["“”]/g, ""), aT = H * 0.2 + qz * 0.7, aH = footBottom - aT, f = fitLines(g, q, W * 0.82, 72 * u, 800, S.serif, 8, aH, 1.2); g.font = `${BW} ${f.z}px ${S.serif}`; g.fillStyle = "#fff"; drawLines(g, f.lines, W * 0.09, aT + f.z * 0.9, f.z * 1.2, "left", ""); footer(g, W, H, true); counter(g, W, H, i, total, true);
      } else {
        g.fillStyle = S.ink;
        g.fillRect(0, 0, W, H);
        logo(g, W, H, AL, true);
        const f = fitLines(g, t, W * .84, Math.min(W * .075, H * .099), 800, S.font, 7, H * .50);
        g.fillStyle = "#fff";
        g.font = `${BW} ${f.z}px ${S.font}`;
        drawLines(g, f.lines, W / 2, H * .34 + f.z, f.z * 1.2, "center", "");
        footer(g, W, H, true);
      }
      if (LABELS && kind === "point" && look !== "timeline" && look !== "steps" && !look.startsWith("african-angle-")) { const P = ALLPTS.length, p = i, lab = p === 1 ? "WHAT HAPPENED" : p === P ? "WHAT'S NEXT" : p === P - 1 && P >= 3 ? "WHY IT MATTERS" : "THE DETAILS"; g.font = `800 ${24 * u}px ${S.font}`; const w = g.measureText(lab).width + 40 * u, x = logoPos === "left" ? W - w - W * 0.04 : W * 0.04; g.fillStyle = S.red; g.fillRect(x, H * 0.028, w, 48 * u); g.fillStyle = "#fff"; g.fillText(lab, x + 20 * u, H * 0.028 + 33 * u); }
      return c;
    }

    const plan = [["cover", title, layout]];
    if (ALLPTS.length) {
      for (const point of ALLPTS) {
        let look = job.carousel;
        if (look === "numbers") look = hasNum(point) ? "stat" : layout;
        plan.push(["point", point, look || layout]);
      }
      plan.push(["end", "", ["timeline", "steps"].includes(layout) ? "brief" : layout]);
    }
    const draw = ([kind, text, look], index) => slide(look, W, H, index, plan.length, kind, text, logos);
    ZMODE = "collect";
    plan.forEach(draw);
    ZMODE = "apply";
    return plan.map(draw);
  }

  return { graphics, video: renderStoryVideo };
}
