const picker = document.getElementById("media");
const list = document.getElementById("timeline");
const status = document.getElementById("media-status");
const scenes = [];
const mediaURLs = new Set();
const previewDisposers = new WeakMap();
const mediaKind = file => /^(image|video)\//.test(file.type) || /\.(mp4|mov|webm|m4v|mkv|png|jpe?g|webp|avif|gif)$/i.test(file.name)
  ? (file.type.startsWith("video/") || /\.(mp4|mov|webm|m4v|mkv)$/i.test(file.name) ? "clip" : "image")
  : null;
const cueLines = value => String(value || "").split("\n").map(line => line.trim()).filter(Boolean);

function mediaPreview(file, label) {
  const details = document.createElement("details");
  const summary = document.createElement("summary");
  summary.textContent = label;
  details.className = "timeline-preview";
  details.append(summary);
  let url, preview;
  function dispose() {
    if (!preview) return;
    preview.remove();
    preview = null;
    URL.revokeObjectURL(url);
    mediaURLs.delete(url);
  }
  previewDisposers.set(details, dispose);
  details.addEventListener("toggle", () => {
    if (!details.open) {
      dispose();
      return;
    }
    if (!details.isConnected || preview) return;
    url = URL.createObjectURL(file);
    mediaURLs.add(url);
    preview = document.createElement(mediaKind(file) === "clip" ? "video" : "img");
    if (preview instanceof HTMLVideoElement) {
      preview.controls = true;
      preview.playsInline = true;
      preview.preload = "metadata";
    } else preview.alt = file.name;
    preview.src = url;
    details.append(preview);
  });
  return details;
}

function chooseMedia(label, select) {
  const wrapper = document.createElement("label");
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/*,video/*";
  input.onchange = () => {
    const file = input.files[0];
    if (!file) return;
    const kind = mediaKind(file);
    if (kind) select(file, kind);
    else status.textContent = "Choose a supported image or video file.";
    input.value = "";
  };
  wrapper.append(label, input);
  return wrapper;
}

function cutawayFields(scene, captionInput, section) {
  const title = document.createElement("summary");
  title.textContent = "Media for individual captions";
  const hint = document.createElement("p");
  hint.className = "hint";
  hint.textContent = "Add an image or video cutaway for a caption. A cutaway changes the picture while the scene's original audio continues.";
  const rows = document.createElement("div");
  section.append(title, hint, rows);
  function draw() {
    rows.querySelectorAll(".timeline-preview").forEach(node => previewDisposers.get(node)?.());
    rows.replaceChildren();
    const captions = cueLines(scene.captions);
    if (!captions.length) rows.textContent = "Enter a caption above to add a cutaway.";
    captions.forEach((caption, index) => {
      const file = scene.cutaways?.[index];
      const row = document.createElement("div");
      row.className = "cue-media-row";
      const name = document.createElement("p");
      name.textContent = `${index + 1}. ${caption}`;
      row.append(name, chooseMedia(file ? "Replace cutaway" : "Add cutaway", selected => {
        (scene.cutaways ||= [])[index] = selected;
        draw();
        rows.children[index]?.querySelector("input")?.focus();
      }));
      if (file) {
        row.append(mediaPreview(file, "Preview cutaway · " + file.name));
        const clear = document.createElement("button");
        clear.type = "button";
        clear.textContent = "Remove cutaway";
        clear.onclick = () => {
          delete scene.cutaways[index];
          draw();
          rows.children[index]?.querySelector("input")?.focus();
        };
        row.append(clear);
      }
      rows.append(row);
    });
  }
  let before = cueLines(scene.captions);
  captionInput.addEventListener("input", () => {
    const after = cueLines(scene.captions);
    const previous = scene.cutaways || [];
    const claimed = new Set();
    const remapped = after.map(text => {
      const match = before.findIndex((value, index) => value === text && !claimed.has(index));
      if (match < 0) return null;
      claimed.add(match);
      return { file: previous[match] };
    });
    if (before.length === after.length) {
      remapped.forEach((value, index) => {
        if (value === null && !claimed.has(index)) remapped[index] = { file: previous[index] };
      });
    }
    scene.cutaways = remapped.map(value => value?.file);
    before = after;
    draw();
  });
  draw();
}

function field(row, label, name, type = "text", attributes = {}) {
  const wrap = document.createElement("label");
  const input = document.createElement(type === "textarea" ? "textarea" : "input");
  if (type !== "textarea") input.type = type;
  Object.assign(input, attributes);
  input.value = row[name] ?? "";
  input.addEventListener("input", () => { row[name] = input.value; });
  wrap.append(label, input);
  return wrap;
}

function render(focusRow, action) {
  for (const url of mediaURLs) URL.revokeObjectURL(url);
  mediaURLs.clear();
  list.replaceChildren();
  scenes.forEach((scene, index) => {
    const item = document.createElement("li");
    item.className = "timeline-scene";
    const top = document.createElement("div");
    top.className = "timeline-top";
    const title = document.createElement("strong");
    title.textContent = scene.file?.name || "Text card";
    top.append(title);
    const controls = document.createElement("div");
    controls.className = "buttons";
    for (const [name, offset] of [["Up", -1], ["Down", 1], ["Remove", 0]]) {
      const button = document.createElement("button");
      button.textContent = name;
      button.type = "button";
      button.dataset.action = name;
      button.setAttribute("aria-label", name + " scene " + (index + 1));
      button.disabled = offset !== 0 && !scenes[index + offset];
      button.onclick = () => {
        scenes.splice(index, 1);
        if (offset) scenes.splice(index + offset, 0, scene);
        render(offset ? scene : (scenes[index] || scenes[index - 1]), name);
        if (!scenes.length) picker.focus();
      };
      controls.append(button);
    }
    top.append(controls);
    item.append(top, chooseMedia(scene.file ? "Replace scene media" : "Add scene media", (file, kind) => {
      scene.file = file;
      scene.kind = kind;
      scene.vol ??= 100;
      scene.speed ??= 1;
      scene.duration ??= 5;
      render(scene, "replace");
    }));
    if (scene.file) item.append(mediaPreview(scene.file, "Preview scene media"));
    const captions = field(scene, "Captions · one line per cue", "captions", "textarea", { rows: 3, maxLength: 6000 });
    const cutaways = document.createElement("details");
    cutaways.className = "scene-cutaways";
    cutawayFields(scene, captions.querySelector("textarea"), cutaways);
    item.append(captions, cutaways);
    const details = document.createElement("div");
    details.className = "pair";
    details.append(field(scene, "Scene credit", "credit", "text", { maxLength: 100, placeholder: "Uses story credit when blank" }));
    if (scene.kind === "clip") {
      details.append(field(scene, "Clip volume (%)", "vol", "number", { min: 0, max: 100, step: 1 }),
        field(scene, "Playback speed (×)", "speed", "number", { min: .5, max: 2, step: .25 }));
    } else {
      details.append(field(scene, "Scene duration (seconds)", "duration", "number", { min: 1, max: 60, step: .5 }));
    }
    if (scene.file) {
      const label = document.createElement("label");
      const dim = document.createElement("input");
      dim.type = "checkbox";
      dim.checked = Boolean(scene.dim);
      dim.addEventListener("change", () => { scene.dim = dim.checked; });
      label.append(dim, " Dim this scene for readability");
      details.append(label);
    }
    item.append(details);
    list.append(item);
    if (scene === focusRow) {
      if (action === "replace") { item.querySelector('input[type="file"]')?.focus(); return; }
      const preferred = controls.querySelector(`button[data-action="${action}"]:not(:disabled)`);
      (preferred || controls.querySelector("button:not(:disabled)"))?.focus();
    }
  });
  status.textContent = scenes.length ? `${scenes.length} ${scenes.length === 1 ? "scene" : "scenes"} in order` : "Add clips, photos or a text card to build a timeline.";
}

picker.addEventListener("change", () => {
  const files = [...picker.files];
  const accepted = files.filter(mediaKind);
  for (const file of accepted) {
    const kind = mediaKind(file);
    scenes.push({ file, kind, captions: "", credit: "", vol: 100, speed: 1, duration: 5 });
  }
  picker.value = "";
  render();
  if (accepted.length !== files.length) status.textContent += " Some files were not recognised as video or images.";
});
document.getElementById("add-text-scene").onclick = () => {
  scenes.push({ kind: "text", captions: "", credit: "", duration: 5 });
  render();
  list.lastElementChild.querySelector("textarea").focus();
};
render();

export function readScenes() {
  return scenes.map(scene => ({ ...scene, cutaways: [...(scene.cutaways || [])] }));
}

export function replaceImportedScenes(items) {
  scenes.splice(0, scenes.length, ...items);
  render();
}
