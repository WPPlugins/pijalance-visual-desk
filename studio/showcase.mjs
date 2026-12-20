import { recordUsage } from "./usage-events.mjs";
import { motionGroups, paintMotion } from "./motion.mjs";
import { scheduleSoundtrack, soundtrackGroups } from "./soundtracks.mjs";

const palette = { ink: "#18151b", accent: "#ff3d54" };
const canvas = document.querySelector("[data-motion-canvas]");
const context = canvas.getContext("2d");
const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
let animationFrame;

function renderPreview(time, effect) {
  const w = canvas.width, h = canvas.height;
  context.fillStyle = palette.ink;
  context.fillRect(0, 0, w, h);
  context.fillStyle = "#ff5b6b";
  context.font = "bold 20px system-ui, sans-serif";
  context.fillText("SAMPLE STORY", w * .12, h * .42);
  context.fillStyle = "#fff";
  context.font = "bold 42px system-ui, sans-serif";
  context.fillText("City library extends", w * .12, h * .56, w * .77);
  context.fillText("weekend hours", w * .12, h * .70, w * .77);
  context.save();
  if (canvas.closest(".production-board")) {
    context.beginPath();
    context.rect(0, 0, w, h);
    context.rect(w * .105, h * .34, w * .80, h * .40);
    context.clip("evenodd");
  }
  paintMotion(context, w, h, time, effect, palette);
  context.restore();
}

function playMotion(effect) {
  cancelAnimationFrame(animationFrame);
  if (motionPreference.matches) {
    renderPreview(.34, effect);
    return;
  }
  const start = performance.now();
  function step(now) {
    const elapsed = (now - start) / 1000;
    renderPreview(elapsed, effect);
    if (elapsed < 1.45) animationFrame = requestAnimationFrame(step);
  }
  animationFrame = requestAnimationFrame(step);
}

const steps = document.querySelectorAll("[data-show-step]");
if (steps.length) {
  const pause = document.querySelector("[data-toggle-showcase]");
  const graphic = document.querySelector('[data-show-panel="graphic"]');
  const examples = [
    { step: "headline" },
    { step: "graphic", file: "./demo-graphic.png", label: "Portrait graphic · 4:5" },
    { step: "graphic", file: "./demo-square.png", label: "Square graphic · 1:1" },
    { step: "graphic", file: "./demo-wide.png", label: "Wide graphic · 16:9" },
    { step: "motion" }
  ];
  let active = 0, timer, visible = false, paused = false;

  function show(index) {
    active = index;
    const example = examples[index];
    for (const button of steps) button.setAttribute("aria-pressed", String(button.dataset.showStep === example.step));
    for (const panel of document.querySelectorAll("[data-show-panel]")) panel.hidden = panel.dataset.showPanel !== example.step;
    if (example.file) {
      const image = graphic.querySelector("img");
      image.src = example.file;
      if (!motionPreference.matches) {
        image.getAnimations().forEach(animation => animation.cancel());
        image.animate([{ opacity: .25, transform: "scale(.97)" }, { opacity: 1, transform: "scale(1)" }], { duration: 280 });
      }
      graphic.querySelector("figcaption").textContent = example.label;
    }
    if (example.step === "motion") playMotion("shutter-open");
  }

  function schedule() {
    clearTimeout(timer);
    pause.disabled = motionPreference.matches;
    pause.textContent = motionPreference.matches ? "Auto-play off" : paused ? "Play previews" : "Pause previews";
    if (!paused && !motionPreference.matches && visible && !document.hidden) {
      timer = setTimeout(() => { show((active + 1) % examples.length); schedule(); }, 3100);
    }
  }
  pause.onclick = () => { paused = !paused; schedule(); };
  steps.forEach(button => button.addEventListener("click", () => {
    paused = true;
    show(examples.findIndex(example => example.step === button.dataset.showStep));
    schedule();
  }));
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule(); })
    .observe(document.querySelector(".production-board"));
  document.addEventListener("visibilitychange", schedule);
  motionPreference.addEventListener("change", schedule);
  show(0);
  schedule();
}

const effects = document.getElementById("motion-library");
if (effects) {
  let selected = "signal-lock";
  const useMotion = document.querySelector("[data-use-motion]");
  for (const [category, entries] of Object.entries(motionGroups)) {
    const group = document.createElement("optgroup");
    group.label = category;
    entries.forEach(([id, label]) => group.append(new Option(label, id)));
    effects.append(group);
  }
  function choose() {
    selected = effects.value;
    useMotion.href = "./editor.html?motion=" + encodeURIComponent(selected);
    playMotion(selected);
  }
  effects.addEventListener("change", choose);
  document.querySelector("[data-replay-motion]").addEventListener("click", choose);
  useMotion.href = "./editor.html?motion=" + selected;
  renderPreview(.34, selected);
}

const music = document.getElementById("soundtrack-library");
if (music) {
  const list = document.getElementById("soundtrack-list");
  const play = document.querySelector("[data-play-library]");
  const useTrack = document.querySelector("[data-use-track]");
  const notice = document.getElementById("soundtrack-notice");
  let player;
  let timer;

  function stop() {
    clearTimeout(timer);
    if (player) player.close().catch(() => {});
    player = null;
    play.textContent = "Listen to track";
  }

  for (const category of Object.keys(soundtrackGroups)) music.add(new Option(category));
  function updateTrack() {
    stop();
    useTrack.href = "./editor.html?track=" + encodeURIComponent(list.value);
    notice.textContent = "";
  }
  function updateList() {
    list.replaceChildren(...soundtrackGroups[music.value].map(([id, label]) => new Option(label, id)));
    updateTrack();
  }
  music.addEventListener("change", updateList);
  list.addEventListener("change", updateTrack);
  play.addEventListener("click", async () => {
    if (player) {
      stop();
      return;
    }
    try {
      const audio = new AudioContext();
      player = audio;
      await audio.resume();
      if (player !== audio) return;
      scheduleSoundtrack(audio, audio.destination, 12, list.value);
      recordUsage("sound.preview");
      play.textContent = "Stop preview";
      timer = setTimeout(stop, 12000);
    } catch {
      stop();
      notice.textContent = "This browser could not play the audio preview.";
    }
  });
  addEventListener("pagehide", stop);
  updateList();
}
