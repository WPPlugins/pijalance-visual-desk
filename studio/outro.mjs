export const outroFormats = {
  "16:9": [1920, 1080], "9:16": [1080, 1920], "1:1": [1080, 1080],
  "4:5": [1080, 1350], "4:3": [1440, 1080], "21:9": [1920, 824]
};
const families = [
  ["masthead", "Masthead"], ["editorial", "Editorial Column"], ["spotlight", "Spotlight"],
  ["frame", "Picture Frame"], ["signal", "Signal"], ["stack", "Stacked Cards"],
  ["kinetic", "Kinetic Lines"], ["split", "Split Screen"], ["grid", "Grid Index"], ["ribbon", "Ribbon"]
];
const treatments = [
  ["ink", "Ink"], ["paper", "Paper"], ["solid", "Colour Block"], ["gradient", "Dusk"], ["glass", "Glass"]
];
export const outroGroups = Object.fromEntries(families.map(([id, name]) =>
  [name, treatments.map(([variant, label]) => [id + "-" + variant, name + " · " + label])]));

const styles = new Set(Object.values(outroGroups).flat().map(([id]) => id));

export const socialPlatforms = ["YouTube", "Instagram", "TikTok", "Facebook", "X", "LinkedIn", "Threads", "WhatsApp", "Bluesky"];

function contrast(hex) {
  const color = hex.replace("#", "");
  if (!/^[\da-f]{6}$/i.test(color)) return "#fff";
  const channel = i => parseInt(color.slice(i, i + 2), 16) / 255;
  const linear = x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4;
  const luminance = .2126 * linear(channel(0)) + .7152 * linear(channel(2)) + .0722 * linear(channel(4));
  return luminance > .18 ? "#101014" : "#fff";
}

export function drawOutro(ctx, W, H, time, options) {
  const [family, treatment] = styles.has(options.preset)
    ? options.preset.split("-") : ["masthead", "ink"];
  const u = Math.min(W, H), phase = Math.min(1, Math.max(0, time / .85)), ease = 1 - (1 - phase) ** 3;
  const accent = options.accent || "#f13e55", ink = options.ink || "#17141b";
  const dark = treatment !== "paper" && treatment !== "solid";
  const bg = treatment === "paper" ? "#f6f1f3" : treatment === "solid" ? accent : ink;
  const fg = treatment === "solid" ? contrast(accent) : dark ? "#fff" : ink;
  const font = options.font || "system-ui, sans-serif";
  const left = ["editorial", "split", "ribbon", "grid"].includes(family);
  const wide = W > H * 1.30;
  const x = left ? W * .09 : W / 2;
  const bodyWidth = family === "split" && wide ? W * .53 : W * .82;
  ctx.save();
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  if (treatment === "gradient" || treatment === "glass") {
    const gradient = treatment === "gradient"
      ? ctx.createLinearGradient(0, 0, W, H)
      : ctx.createRadialGradient(W * .21, H * .14, 0, W * .21, H * .14, Math.max(W, H));
    gradient.addColorStop(0, accent);
    gradient.addColorStop(1, ink);
    ctx.globalAlpha = treatment === "glass" ? .38 : .56;
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, W, H);
  }
  const outline = treatment === "solid" ? fg : accent;
  ctx.strokeStyle = outline;
  ctx.fillStyle = outline;
  ctx.lineWidth = Math.max(2, u * .004);
  ctx.globalAlpha = .7 * ease;
  switch (family) {
    case "masthead":
      ctx.fillRect(W * .08, H * .10, W * .84 * ease, u * .006);
      ctx.fillRect(W * .08, H * .90, W * .84 * ease, u * .006);
      break;
    case "editorial":
      ctx.fillRect(W * .045, H * .10, u * .014, H * .80 * ease);
      ctx.globalAlpha *= .32; ctx.fillRect(W * .72, H * .14, W * .22, H * .72);
      break;
    case "spotlight":
      for (const factor of [.30, .39, .48]) {
        ctx.beginPath(); ctx.arc(W * .5, H * .48, u * factor, -.8, Math.PI * 2 * ease - .8); ctx.stroke();
      }
      break;
    case "frame":
      ctx.strokeRect(W * .055, H * .067, W * .89, H * .866);
      ctx.strokeRect(W * .08, H * .098, W * .84, H * .804);
      break;
    case "signal":
      for (const [a, b, sign] of [[.08,.15,1],[.92,.85,-1]]) {
        ctx.fillRect(W * a, H * b, sign * W * .19 * ease, u * .007);
        ctx.fillRect(W * a, H * b, u * .007, sign * H * .16 * ease);
      }
      break;
    case "stack":
      ctx.strokeRect(W * .14, H * .15 + H * .05 * (1 - ease), W * .70, H * .65);
      ctx.strokeRect(W * .18, H * .19, W * .70, H * .65);
      break;
    case "kinetic":
      for (let i = 0; i < 5; i++) {
        ctx.fillRect(W * (.64 + i * .06), H * .10, u * .005, H * (.16 + i * .045) * ease);
        ctx.fillRect(W * (.05 + i * .06), H * (.78 - i * .025), u * .005, H * (.10 + i * .025));
      }
      break;
    case "split":
      ctx.globalAlpha *= .38;
      if (wide) ctx.fillRect(W * .69, 0, W * .31, H);
      else ctx.fillRect(0, H * .73, W, H * .27);
      break;
    case "grid":
      for (let i = 1; i <= 4; i++) {
        ctx.fillRect(W * i / 5, H * .12, u * .003, H * .10 * ease);
        ctx.fillRect(W * i / 5, H * .81, u * .003, H * .07 * ease);
      }
      break;
    case "ribbon":
      ctx.fillRect(0, H * .10, W * .64 * ease, H * .05);
      ctx.fillRect(W * .71, H * .84, W * .29 * ease, H * .045);
      break;
  }
  ctx.globalAlpha = 1;
  const panel = family === "spotlight" || family === "stack" || treatment === "glass";
  if (panel) {
    ctx.fillStyle = treatment === "paper" ? "rgba(255,255,255,.90)" : treatment === "solid" ? bg : "rgba(17,14,20,.85)";
    ctx.fillRect(W * .07, H * .24, W * .86, H * .55);
  }
  if (options.logo) {
    const logo = options.logo;
    const scale = Math.min(W * .24 / logo.naturalWidth, H * .13 / logo.naturalHeight);
    const lw = logo.naturalWidth * scale;
    ctx.drawImage(logo, left ? x : x - lw / 2, H * .29, lw, logo.naturalHeight * scale);
  }
  ctx.textAlign = left ? "left" : "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = fg;
  ctx.globalAlpha = .70 + .30 * ease;
  ctx.translate(0, (1 - ease) * H * .025);
  ctx.font = `${family === "editorial" ? 650 : 800} ${Math.round(u * .095)}px ${family === "editorial" ? "Georgia, serif" : font}`;
  ctx.fillText(options.title || "Follow us for more", x, H * .51, bodyWidth);
  ctx.font = `650 ${Math.round(u * .049)}px ${font}`;
  if (options.subtitle) ctx.fillText(options.subtitle, x, H * .595, bodyWidth);
  ctx.globalAlpha = 1;
  const socials = (options.socials || []).filter(item => item.platform && item.handle).slice(0, 4);
  ctx.font = `650 ${Math.round(u * .031)}px ${font}`;
  const rows = socials.length <= 2 ? [socials] : [socials.slice(0, 2), socials.slice(2)];
  for (const [row, entries] of rows.entries()) {
    const y = H * (.68 + row * .065);
    const labels = entries.map(({ platform, handle }) => platform + " · " + handle);
    const column = bodyWidth / Math.max(1, labels.length);
    for (const [index, label] of labels.entries()) {
      const center = x + (left ? 0 : -bodyWidth / 2 + column / 2) + index * column;
      ctx.fillText(label, center, y, column - u * .024);
    }
  }
  ctx.restore();
}

export async function exportOutro(canvas, duration, options, notify) {
  if (!globalThis.VideoEncoder) throw new Error("MP4 rendering needs a recent Chrome or Edge browser.");
  const MB = await import("./mediabunny.mjs");
  if (!await MB.canEncodeVideo("avc")) throw new Error("This browser cannot encode an MP4.");
  const target = new MB.BufferTarget();
  const deck = new MB.Output({ format: new MB.Mp4OutputFormat({ fastStart: "in-memory" }), target });
  const source = new MB.CanvasSource(canvas, { codec: "avc", bitrate: 2200000 });
  deck.addVideoTrack(source, { frameRate: 30 });
  const frames = Math.round(duration * 30), ctx = canvas.getContext("2d");
  await deck.start();
  try {
    for (let i = 0; i < frames; i++) {
      drawOutro(ctx, canvas.width, canvas.height, i / 30, options);
      await source.add(i / 30, 1 / 30);
      if (i % 15 === 0) notify(Math.round(i / frames * 100));
    }
    source.close();
    await deck.finalize();
    return new Blob([target.buffer], { type: "video/mp4" });
  } catch (error) {
    await deck.cancel().catch(() => {});
    throw error;
  }
}
