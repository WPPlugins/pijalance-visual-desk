import { recordUsage } from "./usage-events.mjs";
import { setupOutroFields } from "./outro-fields.mjs";
import { setupStoryWorkflow } from "./story-workflow.mjs?v=147";
import { readScenes, replaceImportedScenes } from "./timeline.mjs";
import { motionGroups } from "./motion.mjs";
import { scheduleSoundtrack, soundtrackCredit, soundtrackGroups } from "./soundtracks.mjs";
import { createRenderer, imageAt, imageFromFile } from "./renderer.mjs?v=147";

const el = id => document.getElementById(id);
function addOptions(select, groups) {
  for (const [label, entries] of Object.entries(groups)) {
    const group = document.createElement("optgroup");
    group.label = label;
    entries.forEach(([id, title]) => group.append(new Option(title, id)));
    select.append(group);
  }
}
addOptions(el("transition"), motionGroups);
addOptions(el("sound"), soundtrackGroups);
const sizes = { "4:5": [1080, 1350], "9:16": [1080, 1920], "1:1": [1080, 1080], "16:9": [1920, 1080] };
const outroFields = setupOutroFields(el("outro-preset"), el("outro-socials"));
const defaults = {
  name: "Your newsroom", domain: "", accent: "#ba1230", secondary: "#f14c60", ink: "#141216",
  font: "system-ui", serif: "Georgia", logoPosition: "left", logoSafe: "on", tagline: "Follow us for more",
  layout: "auto", carousel: "single", transition: "plain", caption: "news", sound: "none", "outro-preset": "masthead-ink", videoAccent: "#ff3346", videoInk: "#141216", duration: "5", format: "4:5"
};
const profileFields = Object.keys(defaults);
let logoSources = {};
let fontSources = {};
const fontSlots = { customSans: "Sans", customSerif: "Serif", customVideo: "Video" };
const fontData = /^data:(?:font\/[a-z0-9.+-]+|application\/[a-z0-9.+-]+);base64,([a-z0-9+/=]+)$/i;
let fontSerial = 0;
const resultUrls = [];

function applyProfile(profile) {
  outroFields.apply(profile.outroSocials);
  for (const key of profileFields) {
    const field = el(key);
    const value = typeof profile[key] === "string" ? profile[key] : defaults[key];
    const valid = field.tagName === "SELECT" ? [...field.options].some(option => option.value === value)
      : field.type === "color" ? /^#[0-9a-f]{6}$/i.test(value)
      : field.type === "number" ? Number.isFinite(Number(value)) && Number(value) >= 5 && Number(value) <= 12
      : true;
    field.value = valid ? value.slice(0, field.maxLength > 0 ? field.maxLength : 100) : defaults[key];
  }
  el("useVideoColors").checked = profile.useVideoColors === true;
  logoSources = {};
  for (const key of ["logo", "darkLogo"]) {
    el(key).value = "";
    const source = profile[key];
    if (typeof source === "string" && (["./logo-light-600.png", "./logo-600.png"].includes(source) ||
      (source.length < 5_600_000 && /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(source)))) logoSources[key] = source;
  }
  fontSources = {};
  for (const key of Object.keys(fontSlots)) {
    el(key).value = "";
    const asset = profile.fonts?.[key];
    if (typeof asset?.name === "string" && typeof asset.data === "string" &&
      asset.data.length < 2_800_000 && fontData.test(asset.data)) {
      fontSources[key] = { name: asset.name.slice(0, 100), data: asset.data };
    }
  }
  showFonts();
  el("sound").dispatchEvent(new Event("change"));
  el("style-status").textContent = logoSources.logo || logoSources.darkLogo ? "Brand logo loaded." : "";
}

function readProfile() {
  const profile = { version: 1, outroSocials: outroFields.read(), ...logoSources, fonts: { ...fontSources }, useVideoColors: el("useVideoColors").checked };
  for (const key of profileFields) profile[key] = el(key).value.trim();
  return profile;
}

const roomQuery = new URLSearchParams({ room: new URLSearchParams(location.search).get("room") || "" });
const hostedEditor = (location.hostname === "studio.pijalance.com" || ["127.0.0.1", "localhost"].includes(location.hostname))
  && !new URLSearchParams(location.hash.slice(1)).has("wpAjax");
const africanAngleURL = "/api/african-angle-renderer?" + roomQuery;
let africanAngle, pijaMedia;
const pijaURL = asset => "/api/pijalance-media?" + new URLSearchParams({ ...Object.fromEntries(roomQuery), asset });
const pijaLayouts = new Set(["house", "light", "pan"]);
const pijaCaptions = new Set(["card", "panorama"]);
const groupIds = groups => new Set(Object.values(groups).flat().map(([id]) => id));
const brandReady = hostedEditor ? fetch("/api/private-styles?" + roomQuery).then(async response => {
  if (!response.ok) return;
  const brands = await response.json();
  if (brands.pijalance) {
    const [tracks, motion, graphics] = await Promise.all(["tracks", "motion", "graphics"].map(asset => import(pijaURL(asset))));
    pijaMedia = { tracks, motion, graphics, trackIds: groupIds(tracks.soundtrackGroups), motionIds: groupIds(motion.motionGroups) };
    addOptions(el("sound"), Object.fromEntries(Object.entries(tracks.soundtrackGroups).map(([name, group]) => ["PIJAlance · " + name, group])));
    addOptions(el("transition"), Object.fromEntries(Object.entries(motion.motionGroups).map(([name, group]) => ["PIJAlance · " + name, group])));
    const group = document.createElement("optgroup");
    group.label = "PIJAlance Magazine";
    for (const [id, label] of [["house", "PIJAlance · News Post"], ["light", "PIJAlance · Clean White"], ["pan", "PIJAlance · Panorama"]]) group.append(new Option(label, id));
    el("layout").append(group);
    el("caption").add(new Option("PIJAlance · White Card", "card"));
    el("caption").add(new Option("PIJAlance · Panorama", "panorama"));
    el("preset").hidden = false;
    el("preset").onclick = async () => {
      try {
        const response = await fetch("/api/private-styles?" + roomQuery);
        const preset = response.ok && (await response.json()).pijalance;
        if (!preset) throw new Error("The PIJAlance preset requires PIJAlance access.");
        applyProfile(preset);
      } catch (error) { el("style-status").textContent = error.message; }
    };
  }
  if (!brands.africanAngle) return;
  africanAngle = await import(africanAngleURL);
  const options = document.createElement("optgroup");
  options.label = "African Angle";
  for (const [id, title] of africanAngle.layouts) options.append(new Option(title, id));
  el("layout").append(options);
}).catch(() => {}) : Promise.resolve();

el("reset").onclick = () => applyProfile(defaults);
applyProfile(defaults);

const asDataUrl = file => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = () => reject(new Error("The logo could not be read."));
  reader.readAsDataURL(file);
});

let pendingLogo = Promise.resolve();
for (const key of ["logo", "darkLogo"]) {
  el(key).onchange = async event => {
    const file = event.target.files[0];
    if (!file) return;
    pendingLogo = pendingLogo.then(async () => {
      if (file.size > 4_000_000 || !/^image\/(png|jpeg|webp)$/.test(file.type) || !await imageFromFile(file)) {
        throw new Error("Choose a PNG, JPEG or WebP logo under 4 MB.");
      }
      logoSources[key] = await asDataUrl(file);
      el("style-status").textContent = "Brand logo loaded.";
    }).catch(error => { el("style-status").textContent = error.message; });
    await pendingLogo;
  };
}

function showFonts() {
  const container = el("font-files");
  container.replaceChildren();
  for (const [key, asset] of Object.entries(fontSources)) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "Remove " + fontSlots[key] + " · " + asset.name;
    button.onclick = () => {
      delete fontSources[key];
      el(key).value = "";
      showFonts();
    };
    container.append(button);
  }
}

async function loadFont(asset, family) {
  const encoded = fontData.exec(asset.data)?.[1];
  if (!encoded) throw new Error("Invalid font file.");
  const bytes = Uint8Array.from(atob(encoded), char => char.charCodeAt(0));
  const face = new FontFace(family, bytes);
  return face.load();
}

let pendingFont = Promise.resolve();
for (const key of Object.keys(fontSlots)) {
  el(key).onchange = event => {
    const file = event.target.files[0];
    if (!file) return;
    pendingFont = pendingFont.then(async () => {
      if (file.size > 2_000_000 || !/\.(woff2?|ttf|otf)$/i.test(file.name)) {
        throw new Error("Choose a WOFF2, WOFF, TTF or OTF font under 2 MB.");
      }
      const data = await asDataUrl(new Blob([file], { type: "application/octet-stream" }));
      const asset = { name: file.name, data };
      await loadFont(asset, "NewsroomFontCheck");
      if (el(key).files[0] !== file) return;
      fontSources[key] = asset;
      showFonts();
      el("style-status").textContent = "Font loaded.";
    }).catch(() => {
      el("style-status").textContent = "Could not read this font. Use a valid WOFF2, WOFF, TTF or OTF file under 2 MB.";
    });
  };
}

function downloadLink(blob, name, label, urls) {
  const url = URL.createObjectURL(blob);
  urls.push(url);
  const link = document.createElement("a");
  link.className = "export";
  link.href = url;
  link.download = name;
  link.textContent = label;
  return link;
}

const slug = text => text.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 65) || "story";
el("save").onclick = async () => {
  await Promise.all([pendingLogo, pendingFont]);
  const profile = readProfile(), urls = [];
  for (const key of ["logo", "darkLogo"]) {
    if (profile[key]?.startsWith("./")) {
      const response = await fetch(profile[key]);
      if (!response.ok) throw new Error("The preset logo could not be loaded.");
      profile[key] = await asDataUrl(await response.blob());
    }
  }
  const blob = new Blob([JSON.stringify(profile, null, 2)], { type: "application/json" });
  downloadLink(blob, slug(profile.name) + ".json", "", urls).click();
  setTimeout(() => URL.revokeObjectURL(urls[0]), 1000);
};

el("import").onchange = async event => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    await Promise.all([pendingLogo, pendingFont]);
    if (file.size > 20_000_000) throw new Error();
    const data = JSON.parse(await file.text());
    if (data?.version !== 1 || typeof data.name !== "string") throw new Error();
    applyProfile(data);
    el("style-status").textContent = "House style imported.";
  } catch {
    el("style-status").textContent = "Choose a PIJAlance Visual Desk profile JSON.";
  } finally {
    event.target.value = "";
  }
};

function until(target, event, start) {
  return new Promise((resolve, reject) => {
    const finish = error => {
      clearTimeout(timer);
      target.removeEventListener(event, ready);
      target.removeEventListener("error", failed);
      if (error) reject(error);
      else resolve();
    };
    const ready = () => finish();
    const failed = () => finish(new Error("Could not read this reference video."));
    const timer = setTimeout(failed, 10000);
    target.addEventListener(event, ready, { once: true });
    target.addEventListener("error", failed, { once: true });
    start();
  });
}

function sampleFrame(canvas, source) {
  const context = canvas.getContext("2d", { willReadFrequently: true });
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  return context.getImageData(0, 0, canvas.width, canvas.height).data;
}

async function sampleReference(file) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 80;
  if (file.type.startsWith("image/")) {
    const image = await imageFromFile(file);
    if (!image) throw new Error("Could not read this reference image.");
    return { samples: [sampleFrame(canvas, image)], ratio: image.width / image.height };
  }
  const video = document.createElement("video");
  const url = URL.createObjectURL(file);
  try {
    video.preload = "auto";
    await until(video, "loadeddata", () => { video.src = url; });
    const samples = [sampleFrame(canvas, video)];
    if (Number.isFinite(video.duration) && video.duration > .3) {
      for (const fraction of [.45, .88]) {
        await until(video, "seeked", () => { video.currentTime = video.duration * fraction; });
        samples.push(sampleFrame(canvas, video));
      }
    }
    return { samples, ratio: video.videoWidth / video.videoHeight };
  } finally {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
}

function palette(samples) {
  const bins = new Map();
  for (const pixels of samples) {
    for (let index = 0; index < pixels.length; index += 4) {
      if (pixels[index + 3] < 200) continue;
      const rgb = [pixels[index], pixels[index + 1], pixels[index + 2]];
      const key = rgb.map(value => Math.round(value / 32)).join(",");
      const bin = bins.get(key) || { rgb: [0, 0, 0], count: 0 };
      bin.count++;
      rgb.forEach((value, channel) => { bin.rgb[channel] += value; });
      bins.set(key, bin);
    }
  }
  const ranked = [...bins.values()].sort((a, b) => b.count - a.count);
  return ranked.slice(0, 6).map(bin => "#" + bin.rgb.map(channel => Math.round(channel / bin.count).toString(16).padStart(2, "0")).join(""));
}

el("reference").onchange = async event => {
  const file = event.target.files[0], container = el("swatches");
  container.replaceChildren();
  if (!file) return;
  container.textContent = "Sampling reference…";
  try {
    const { samples, ratio } = await sampleReference(file);
    if (event.target.files[0] !== file) return;
    container.replaceChildren();
    const colors = palette(samples);
    for (const color of colors) {
      const button = document.createElement("button");
      button.textContent = color;
      button.style.borderLeft = "9px solid " + color;
      button.onclick = () => { el(target.value).value = color; if (target.value.startsWith("video")) el("useVideoColors").checked = true; };
      container.append(button);
    }
    const target = document.createElement("select");
    target.setAttribute("aria-label", "Apply selected colour to");
    for (const [id, label] of [["accent", "Accent"], ["secondary", "Secondary"], ["ink", "Ink"], ["videoAccent", "Video accent"], ["videoInk", "Video ink"]]) {
      target.add(new Option("Apply to " + label, id));
    }
    if (colors.length) container.prepend(target);
    const nearest = Object.keys(sizes).sort((a, b) => {
      const distance = key => Math.abs(Math.log(ratio / (sizes[key][0] / sizes[key][1])));
      return distance(a) - distance(b);
    })[0];
    const aspect = document.createElement("button");
    aspect.textContent = "Use " + nearest + " format";
    aspect.onclick = () => { el("format").value = nearest; };
    container.append(aspect);
  } catch (error) {
    if (event.target.files[0] === file) container.textContent = error.message;
  }
};

async function createJob(mode, fonts) {
  await Promise.all([pendingLogo, pendingFont]);
  const style = readProfile();
  const title = el("title").value.trim();
  if (!style.name || !title) throw new Error("Enter a newsroom name and story headline.");
  const primary = await imageAt(style.logo);
  const alternate = await imageAt(style.darkLogo);
  const img = primary || alternate, dark = alternate || primary;
  const logos = { img, dark, pick: (context, x, y, w, h) => {
    if (img === dark) return img;
    const sample = context.getImageData(Math.floor(x + w / 2), Math.floor(y + h / 2), 1, 1).data;
    return sample[0] * .213 + sample[1] * .715 + sample[2] * .072 > 165 ? dark : img;
  } };
  const renderStyle = { ...style, font: '"' + style.font + '", system-ui, sans-serif', serif: '"' + style.serif + '", Georgia, serif' };
  if (mode === "graphics" && style.layout.startsWith("african-angle-")) {
    if (!africanAngle || !(await fetch(africanAngleURL, { method: "HEAD" })).ok) {
      throw new Error("Open the African Angle workspace to use this layout.");
    }
    renderStyle.africanAngle = africanAngle.draw;
  }
  const privateGraphics = mode === "graphics" && pijaLayouts.has(style.layout);
  const privateVideo = mode !== "graphics" && (pijaCaptions.has(style.caption) ||
    pijaMedia?.trackIds.has(style.sound) || pijaMedia?.motionIds.has(style.transition));
  if (privateGraphics || privateVideo) {
    if (!pijaMedia || !(await fetch(pijaURL("graphics"), { method: "HEAD" })).ok) {
      throw new Error("These templates and media require PIJAlance access.");
    }
    renderStyle.pijalanceGraphics = pijaMedia.graphics.drawGraphics;
    renderStyle.pijalanceCaption = pijaMedia.graphics.drawVideoCaption;
    if (pijaMedia.trackIds.has(style.sound)) {
      renderStyle.scheduleSoundtrack = pijaMedia.tracks.scheduleSoundtrack;
      renderStyle.soundtrackCredit = pijaMedia.tracks.soundtrackCredit;
    }
    if (pijaMedia.motionIds.has(style.transition)) renderStyle.paintMotion = pijaMedia.motion.paintMotion;
  }
  if (style.font === "system-ui") renderStyle.font = "system-ui, sans-serif";
  if (mode !== "graphics" && style.useVideoColors) {
    renderStyle.accent = style.videoAccent;
    renderStyle.ink = style.videoInk;
  }
  const slots = mode === "graphics" ? { font: "customSans", serif: "customSerif" }
    : { font: style.fonts.customVideo ? "customVideo" : "customSans" };
  for (const [property, slot] of Object.entries(slots)) {
    const asset = style.fonts[slot];
    if (!asset) continue;
    try {
      const family = "NewsroomFont" + (++fontSerial);
      const face = await loadFont(asset, family);
      document.fonts.add(face);
      fonts.push(face);
      renderStyle[property] = family + ", " + renderStyle[property];
    } catch {
      throw new Error("Could not load " + asset.name + ". Replace or remove it in House style.");
    }
  }
  return {
    renderer: createRenderer(renderStyle, logos), style, title, category: el("category").value.trim() || "News",
    credit: el("credit").value.trim(), points: el("points").value.split("\n").map(point => point.trim()).filter(Boolean).slice(0, 8),
    media: readScenes()
  };
}

let cloud;
const cloudFields = ["title", "category", "credit", "points", "music-level", "clip-level"];
const cloudFiles = ["custom-music", "voice", "outro-file"];
if (location.hostname === "studio.pijalance.com" || ["127.0.0.1", "localhost"].includes(location.hostname)) {
  if (!new URLSearchParams(location.hash.slice(1)).has("wpAjax") && el("cloud-project")) {
    brandReady.then(() => import("./project-files.mjs")).then(({ cloudEditor }) => cloudEditor({
      kind: "story", title: () => el("title").value.trim() || el("name").value,
      snapshot: kind => ({
        profile: readProfile(),
        ...(kind !== "template" && {
          fields: Object.fromEntries(cloudFields.map(key => [key, el(key).value])),
          files: Object.fromEntries(cloudFiles.map(key => [key, el(key).files[0] || null])),
          scenes: readScenes(), video: el("video-tab").getAttribute("aria-pressed") === "true",
          duckMusic: el("duck-music").checked
        })
      }),
      restore(data) {
        if (!data.profile) throw new Error("This is not a Studio story or house style.");
        applyProfile(data.profile);
        if (!data.fields) return;
        for (const key of cloudFields) if (typeof data.fields[key] === "string") el(key).value = data.fields[key];
        for (const key of cloudFiles) {
          const transfer = new DataTransfer();
          if (data.files?.[key] instanceof File) transfer.items.add(data.files[key]);
          el(key).files = transfer.files;
        }
        el("duck-music").checked = Boolean(data.duckMusic);
        replaceImportedScenes(data.scenes || []);
        el(data.video ? "video-tab" : "graphics-tab").click();
      }
    })).then(value => { cloud = value; }).catch(error => { el("cloud-status").textContent = error.message; });
  }
}

function previewResult(element, blob, name, label) {
  const figure = document.createElement("figure");
  const link = downloadLink(blob, name, label, resultUrls);
  if (element instanceof HTMLVideoElement) element.src = link.href;
  figure.append(element, link);
  if (cloud) {
    const save = document.createElement("button");
    save.type = "button";
    save.textContent = "Save export to cloud";
    save.onclick = async () => {
      save.disabled = true;
      try {
        await cloud.saveExport(blob, name);
        save.textContent = "Saved to My Projects";
      } catch (error) {
        el("status").textContent = error.message;
        save.disabled = false;
      }
    };
    figure.append(save);
  }
  el("results").append(figure);
}

async function run(mode) {
  const buttons = ["make-graphics", "make-video", "preview", "graphics-tab", "video-tab"];
  buttons.forEach(id => { el(id).disabled = true; });
  resultUrls.splice(0).forEach(url => URL.revokeObjectURL(url));
  el("results").replaceChildren();
  el("status").textContent = "Preparing the story…";
  const fonts = [];
  const metric = mode === "graphics" ? "graphic" : mode === "draft" ? "draft" : "video";
  let started = false;
  try {
    const { renderer, style, title, category, credit, points, media } = await createJob(mode, fonts);
    if (mode === "graphics") {
      const pics = await Promise.all(media.filter(scene => scene.kind === "image").map(scene => imageFromFile(scene.file)));
      const [width, height] = sizes[style.format];
      started = true;
      const canvases = renderer.graphics({ title, category, credit, width, height, layout: style.layout,
        carousel: style.carousel, points: style.carousel === "single" ? [] : points, pictures: pics.filter(Boolean) });
      for (const [index, canvas] of canvases.entries()) {
        const image = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
        if (!image) throw new Error("Could not export this graphic.");
        previewResult(canvas, image, slug(title) + "-" + (index + 1) + ".png", "Download PNG");
      }
      el("status").textContent = canvases.length === 1 ? "Graphic ready." : canvases.length + " slides ready.";
    } else {
      const draft = mode === "draft";
      const scenes = media.map(scene => ({
        ...scene,
        kind: scene.kind === "clip" ? "clip" : "typed",
        captions: scene.captions.trim(),
        text: scene.captions.trim(),
        credit: scene.credit.trim() || credit
      }));
      if (!scenes.length) scenes.push(...(points.length ? points : [title]).map(text => ({ kind: "typed", text, credit })));
      if (scenes.some(scene => scene.kind === "typed" && !scene.file && !scene.text)) throw new Error("Enter a caption for each text card, or remove the empty card.");
      const musicFile = el("custom-music").files[0];
      const level = id => Math.max(0, Math.min(100, Number(el(id).value))) / 100;
      started = true;
      const blob = await renderer.video(scenes, {
        format: style.format, safe: style.logoSafe, scale: draft ? .4 : 1, noSound: draft,
        intro: { strap: category.toUpperCase(), line1: title }, outro: { line1: style.tagline || style.name, line2: style.domain || style.name },
        outroDuration: style.duration, outroPreset: style["outro-preset"], outroSocials: style.outroSocials, outroFile: el("outro-file").files[0], typeLook: style.caption === "center" ? "bold" : style.caption,
        trans: style.transition, soundtrack: musicFile ? "none" : style.sound, customMusic: musicFile,
        mix: { music: level("music-level"), clips: level("clip-level"), duck: el("duck-music").checked, duckTo: .25, voice: 1, voiceAt: 2, voiceFile: el("voice").files[0] },
        warn: message => { el("style-status").textContent = message; }
      }, (percent, stage) => { el("status").textContent = (stage || "Rendering") + " · " + percent + "%"; });
      const player = document.createElement("video");
      player.controls = true;
      player.playsInline = true;
      previewResult(player, blob, slug(title) + (draft ? "-draft" : "") + ".mp4", "Download MP4");
      el("status").textContent = draft ? "Silent draft ready." : "Video ready.";
    }
    recordUsage(metric + ".ready");
    return true;
  } catch (error) {
    if (started) recordUsage(metric + ".failed");
    el("status").textContent = error.message || "Could not create this export.";
  } finally {
    fonts.forEach(face => document.fonts.delete(face));
    buttons.forEach(id => { el(id).disabled = false; });
  }
}

for (const type of ["graphics", "video"]) {
  el(type + "-tab").onclick = () => {
    for (const panel of ["graphics", "video"]) {
      el(panel).hidden = panel !== type;
      el(panel + "-tab").setAttribute("aria-pressed", String(panel === type));
    }
  };
}
el("make-graphics").onclick = () => run("graphics");
el("preview").onclick = () => run("draft");
el("make-video").onclick = () => run("video");

const updateMusicCredit = () => {
  const note = el("music-credit");
  const id = el("sound").value;
  const credit = soundtrackCredit(id) || pijaMedia?.tracks.soundtrackCredit(id);
  note.hidden = !credit;
  note.textContent = credit ? "The soundtrack name is saved in the MP4 file details." : "";
};
el("sound").addEventListener("change", updateMusicCredit);
updateMusicCredit();

if (new URLSearchParams(location.search).has("demo")) {
  applyProfile({ ...defaults, name: "Sample newsroom" });
  el("logoPosition").value = "right";
  el("transition").value = "shutter-open";
  el("sound").value = "studio-daybook";
  el("title").value = "City library extends weekend hours";
  el("category").value = "Sample story";
  el("points").value = "The library will open on Saturdays from 9 a.m. to 6 p.m.\nReaders can borrow books and use the study rooms.";
  updateMusicCredit();
  run("graphics");
}

if (!new URLSearchParams(location.search).has("demo")) {
  const params = new URLSearchParams(location.search);
  for (const [name, id] of [["motion", "transition"], ["track", "sound"]]) {
    const value = params.get(name);
    if ([...el(id).options].some(option => option.value === value)) el(id).value = value;
  }
  updateMusicCredit();
}

let audition;
el("sound-preview").onclick = async () => {
  const button = el("sound-preview");
  if (audition) {
    await audition.close();
    audition = null;
    button.textContent = "Listen to soundtrack";
    return;
  }
  const musicFile = el("custom-music").files[0];
  if (!musicFile && el("sound").value === "none") {
    el("status").textContent = "Choose a soundtrack to listen.";
    return;
  }
  const context = new AudioContext();
  audition = context;
  await context.resume();
  const selection = el("sound").value;
  try {
    if (musicFile) {
      const buffer = await context.decodeAudioData(await musicFile.arrayBuffer());
      if (audition !== context) return;
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(context.destination);
      source.start(0, 0, Math.min(12, buffer.duration));
    } else {
      if (pijaMedia?.trackIds.has(selection)) {
        if (!(await fetch(pijaURL("tracks"), { method: "HEAD" })).ok) throw new Error("This soundtrack requires PIJAlance access.");
        pijaMedia.tracks.scheduleSoundtrack(context, context.destination, 12, selection);
      } else scheduleSoundtrack(context, context.destination, 12, selection);
    }
  } catch (error) {
    if (audition === context) audition = null;
    if (context.state !== "closed") await context.close();
    el("status").textContent = error.message;
    return;
  }
  button.textContent = "Stop soundtrack";
  setTimeout(async () => {
    if (audition !== context) return;
    audition = null;
    await context.close();
    button.textContent = "Listen to soundtrack";
  }, 12000);
};

// Keep site branding independent of the selected story and saved house styles.
async function siteLogo(urls, name) {
  for (const src of urls) {
    try {
      const url = new URL(src, location.href);
      if (!["http:", "https:"].includes(url.protocol)) continue;
      const response = await fetch(url, {signal: AbortSignal.timeout(6000), credentials: "same-origin"});
      if (!response.ok) continue;
      const blob = await response.blob();
      if (!blob.type.startsWith("image/") || blob.size > 8 * 1024 * 1024) continue;
      const image = await imageFromFile(blob);
      if (!image?.naturalWidth) continue;
      const sample = document.createElement("canvas");
      sample.width = sample.height = 80;
      const colors = palette([sampleFrame(sample, image)]);
      // Fit square icons and wide wordmarks inside the same safe header area.
      const canvas = document.createElement("canvas");
      canvas.width = 720;
      canvas.height = 240;
      const ctx = canvas.getContext("2d");
      const scale = Math.min(680 / image.naturalWidth, 208 / image.naturalHeight);
      const w = image.naturalWidth * scale, h = image.naturalHeight * scale;
      ctx.fillStyle = brightness(colors[0] || "#000000") > 175 ? "#17191f" : "#ffffff";
      ctx.fillRect((720 - w) / 2 - 16, 0, w + 32, 240);
      ctx.drawImage(image, (720 - w) / 2, (240 - h) / 2, w, h);
      return {logo:canvas.toDataURL(), colors, source:"Website logo"};
    } catch { /* Try the site icon if the logo cannot be read. */ }
  }
  // A site without an accessible logo still gets a readable name on its scenes.
  const canvas = document.createElement("canvas");
  canvas.width = 720;
  canvas.height = 180;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0,0,720,180);
  ctx.fillStyle = "#17191f";
  ctx.font = "bold 84px system-ui";
  ctx.fillText(name, 24, 118, 672);
  return {logo:canvas.toDataURL(), colors:[], source:"Site name used as logo"};
}

function brightness(hex) {
  const rgb = hex.slice(1).match(/../g).map(c => parseInt(c,16));
  return rgb[0]*.213 + rgb[1]*.715 + rgb[2]*.072;
}

async function loadSiteBrand({site, domain, brand}) {
  const name = (site || domain || defaults.name).slice(0,60);
  const mark = await siteLogo(brand?.logos || [], name);
  const colors = (brand?.colors || []).map(({slug,color}) => ({
    slug, color:color.length === 4 ? "#" + [...color.slice(1)].map(c=>c+c).join("") : color
  }));
  const named = pattern => colors.find(item => pattern.test(item.slug))?.color;
  const usable = color => brightness(color) > 35 && brightness(color) < 225;
  const logoAccent = mark.colors.find(usable);
  const accent = named(/^(brand|primary|accent|accent-1|brand-primary)$/) ||
    logoAccent || colors.map(c=>c.color).find(usable) || "#375776";
  const secondary = named(/^(secondary|accent-2|brand-secondary)$/) ||
    mark.colors.find(c=>c!==accent && usable(c)) || accent;
  const ink = [named(/^(contrast|foreground|text|ink)$/), ...mark.colors.filter(c=>brightness(c)<50)].find(c=>c && brightness(c)<95) || defaults.ink;
  const values = {name, domain:(domain || "").slice(0,70), accent, secondary, ink, videoAccent:accent, videoInk:ink};
  function restore() {
    for (const [id,value] of Object.entries(values)) el(id).value = value;
    el("useVideoColors").checked = false;
    logoSources = {logo:mark.logo};
    el("logo").value = el("darkLogo").value = "";
    el("style-status").textContent = mark.source + " applied.";
  }
  el("wp-logo").src = mark.logo;
  el("wp-brand-info").textContent = mark.source + " · " +
    (colors.some(c=>c.color===accent) ? "Theme colours" : logoAccent ? "Colours from logo" : "Default colours");
  el("wp-restore").onclick = restore;
  el("wp-brand").hidden = false;
  return restore;
}

setupStoryWorkflow({ readProfile, applyProfile, loadSiteBrand, begin: run });
