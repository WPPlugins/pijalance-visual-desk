export const eventLabels = Object.freeze({
  "graphic.ready": "Graphic exports prepared",
  "graphic.failed": "Graphic renders failed",
  "video.ready": "Video renders completed",
  "video.failed": "Video renders failed",
  "draft.ready": "Video previews completed",
  "draft.failed": "Video previews failed",
  "outro.ready": "Outro exports prepared",
  "outro.failed": "Outro renders failed",
  "story.ready": "Story imports prepared",
  "story.failed": "Story imports failed",
  "sound.preview": "Soundtrack previews started"
});

export function recordUsage(event) {
  if (!Object.hasOwn(eventLabels, event)) return;
  const config = new URLSearchParams(location.hash.slice(1));
  if (config.has("wpAjax") || location.hostname !== "studio.pijalance.com") return;
  fetch("/api/usage", {
    method: "POST", keepalive: true, headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ event })
  }).catch(() => {});
}
