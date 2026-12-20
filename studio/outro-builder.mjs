import { recordUsage } from "./usage-events.mjs";
import { drawOutro, exportOutro, outroFormats, outroGroups } from "./outro.mjs";
import { setupOutroFields } from "./outro-fields.mjs";
import { imageFromFile } from "./renderer.mjs";

const el = id => document.getElementById(id);
const canvas = el("outro-canvas");
const context = canvas.getContext("2d");
const status = el("outro-status");
const social = setupOutroFields(el("outro-preset"), el("outro-socials"));
let logo = null, frame, rendering = false, cloud, lastExport;

const styleSelect = el("outro-preset");
const familySelect = el("outro-family");
const gallery = el("outro-gallery");
const galleryCards = [];
let playing = null;
let galleryFrame;

function stopGalleryPlayback() {
  cancelAnimationFrame(galleryFrame);
  if (!playing) return;
  playing.button.textContent = "Play";
  playing.button.setAttribute("aria-pressed", "false");
  playing.paint(1);
  playing = null;
}

function playGalleryPreview(card) {
  const wasPlaying = playing === card;
  stopGalleryPlayback();
  if (wasPlaying) return;
  playing = card;
  card.button.textContent = "Stop";
  card.button.setAttribute("aria-pressed", "true");
  const start = performance.now();
  function tick(now) {
    const time = (now - start) / 1000;
    if (time >= 2.4) stopGalleryPlayback();
    else {
      card.paint(time);
      galleryFrame = requestAnimationFrame(tick);
    }
  }
  galleryFrame = requestAnimationFrame(tick);
}

function syncGallerySelection() {
  for (const { id, choose } of galleryCards) {
    const selected = id === styleSelect.value;
    choose.textContent = selected ? "Edit selected" : "Use style";
    choose.setAttribute("aria-label", (selected ? "Edit " : "Use ") + choose.dataset.title);
  }
}

for (const [family, presets] of Object.entries(outroGroups)) {
  familySelect.add(new Option(family, family));
  for (const [id, title] of presets) {
    const card = document.createElement("article");
    card.className = "outro-card";
    const sample = document.createElement("canvas");
    sample.width = 320;
    sample.height = 180;
    sample.setAttribute("aria-hidden", "true");
    const sampleContext = sample.getContext("2d");
    const paint = time => drawOutro(sampleContext, sample.width, sample.height, time, {
      preset: id, title: "Follow the story", subtitle: "Your Newsroom",
      socials: [{ platform: "YouTube", handle: "@yournewsroom" }]
    });
    const heading = document.createElement("h3");
    heading.textContent = title;
    const actions = document.createElement("div");
    actions.className = "outro-card-actions";
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "Play";
    button.setAttribute("aria-label", "Play preview of " + title);
    button.setAttribute("aria-pressed", "false");
    const choose = document.createElement("button");
    choose.type = "button";
    choose.dataset.title = title;
    const item = { id, family, card, button, choose, paint };
    button.addEventListener("click", () => playGalleryPreview(item));
    choose.addEventListener("click", () => {
      stopGalleryPlayback();
      styleSelect.value = id;
      styleSelect.dispatchEvent(new Event("input"));
      el("outro-settings-title").focus();
    });
    actions.append(button, choose);
    card.append(sample, heading, actions);
    gallery.append(card);
    galleryCards.push(item);
    paint(1);
  }
}

familySelect.addEventListener("change", () => {
  stopGalleryPlayback();
  for (const { family, card } of galleryCards) card.hidden = Boolean(familySelect.value && family !== familySelect.value);
});
styleSelect.addEventListener("input", syncGallerySelection);
syncGallerySelection();

function settings() {
  return {
    preset: el("outro-preset").value, logo,
    title: el("outro-title").value.trim(), subtitle: el("outro-subtitle").value.trim(),
    accent: el("outro-accent").value, ink: el("outro-ink").value, socials: social.read()
  };
}

function preview(animate = false) {
  cancelAnimationFrame(frame);
  if (rendering) return;
  const [width, height] = outroFormats[el("outro-ratio").value];
  canvas.width = width / 2;
  canvas.height = height / 2;
  const options = settings();
  const paint = time => drawOutro(context, canvas.width, canvas.height, time, options);
  if (!animate || matchMedia("(prefers-reduced-motion: reduce)").matches) { paint(1); return; }
  const start = performance.now();
  function next(now) {
    const time = (now - start) / 1000;
    paint(time);
    if (time < .95) frame = requestAnimationFrame(next);
  }
  frame = requestAnimationFrame(next);
}

function save(blob, name) {
  lastExport = { blob, name };
  if (cloud) el("outro-save-export").hidden = false;
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

for (const id of ["outro-preset", "outro-ratio", "outro-title", "outro-subtitle", "outro-accent", "outro-ink", "outro-socials"]) {
  el(id).addEventListener("input", () => preview(id === "outro-preset"));
}
el("outro-logo").onchange = async event => {
  const file = event.target.files[0];
  const decoded = file ? await imageFromFile(file) : null;
  if (event.target.files[0] !== file) return;
  logo = decoded;
  status.textContent = file && !logo ? "This logo could not be opened. Try PNG, JPEG, or WebP." : "";
  preview();
};
el("outro-replay").onclick = () => preview(true);
el("outro-png").onclick = async () => {
  const exportCanvas = document.createElement("canvas");
  [exportCanvas.width, exportCanvas.height] = outroFormats[el("outro-ratio").value];
  drawOutro(exportCanvas.getContext("2d"), exportCanvas.width, exportCanvas.height, 1, settings());
  const image = await new Promise(resolve => exportCanvas.toBlob(resolve, "image/png"));
  if (image) {
    save(image, "newsroom-outro.png");
    recordUsage("outro.ready");
  } else recordUsage("outro.failed");
};
el("outro-export").onclick = async () => {
  stopGalleryPlayback();
  rendering = true;
  cancelAnimationFrame(frame);
  el("outro-export").disabled = true;
  try {
    const exportCanvas = document.createElement("canvas");
    [exportCanvas.width, exportCanvas.height] = outroFormats[el("outro-ratio").value];
    const duration = Math.min(20, Math.max(2, Number(el("outro-duration").value) || 5));
    const blob = await exportOutro(exportCanvas, duration, settings(), progress => { status.textContent = `Rendering · ${progress}%`; });
    save(blob, "newsroom-outro.mp4");
    status.textContent = "Outro ready.";
    recordUsage("outro.ready");
  } catch (error) {
    status.textContent = error.message || "Could not render the outro.";
    recordUsage("outro.failed");
  } finally { rendering = false; el("outro-export").disabled = false; preview(); }
};
preview();

if ((location.hostname === "studio.pijalance.com" || ["127.0.0.1", "localhost"].includes(location.hostname)) && el("cloud-project")) {
  const fields = ["outro-preset", "outro-ratio", "outro-title", "outro-subtitle", "outro-accent", "outro-ink", "outro-duration"];
  import("./project-files.mjs").then(({ cloudEditor }) => cloudEditor({
    kind: "outro", title: () => el("outro-title").value.trim(),
    snapshot: () => ({
      fields: Object.fromEntries(fields.map(key => [key, el(key).value])),
      socials: social.read(), logo: el("outro-logo").files[0] || null
    }),
    async restore(data) {
      if (!data.fields?.["outro-preset"]) throw new Error("This is not an outro draft.");
      for (const key of fields) if (typeof data.fields[key] === "string") el(key).value = data.fields[key];
      social.apply(data.socials);
      if (data.logo instanceof File) {
        const transfer = new DataTransfer();
        transfer.items.add(data.logo);
        el("outro-logo").files = transfer.files;
        logo = await imageFromFile(data.logo);
      }
      syncGallerySelection();
      preview();
    }
  })).then(value => {
    cloud = value;
    const button = el("outro-save-export");
    button.hidden = !lastExport;
    button.onclick = async () => {
      button.disabled = true;
      try {
        await cloud.saveExport(lastExport.blob, lastExport.name);
        status.textContent = "Saved to My Projects.";
      } catch (error) { status.textContent = error.message; }
      finally { button.disabled = false; }
    };
  }).catch(error => { el("cloud-status").textContent = error.message; });
}
