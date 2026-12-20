import { imageFromFile } from "./renderer.mjs?v=147";
import { recordUsage } from "./usage-events.mjs";
import { replaceImportedScenes } from "./timeline.mjs";

const el = id => document.getElementById(id);
const config = new URLSearchParams(location.hash.slice(1));
const wpNonce = config.get("wpNonce");
const wpURL = config.get("wpAjax");
const fromWordPress = Boolean(wpNonce && wpURL && new URL(wpURL, location.href).origin === location.origin);

async function wpCall(operation, values = {}) {
  const body = new URLSearchParams({ action: "pijalance_studio_stories", _ajax_nonce: wpNonce, operation, ...values });
  const response = await fetch(wpURL, { method: "POST", body, signal: AbortSignal.timeout(20000) });
  const result = await response.json();
  if (!response.ok || !result.success) throw new Error(result?.data?.message || "WordPress could not complete this request.");
  return result.data;
}

async function webCall(path, url, asImage = false) {
  const response = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url }) });
  if (response.ok && asImage) return response.blob();
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "The story could not be imported.");
  return result;
}

export function suggestedCaptions(story) {
  const source = [story.description, story.body].filter(Boolean).join("\n");
  const candidates = source.split(/\n+|(?<=[.!?])\s+(?=[\p{Lu}\d“‘])/u)
    .map(value => value.replace(/\s+/g, " ").trim()).filter(value => value.length >= 22);
  const captions = [];
  const seen = new Set();
  for (const sentence of candidates) {
    const key = sentence.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
    if (seen.has(key)) continue;
    seen.add(key);
    const words = sentence.split(" ");
    for (let i = 0; i < words.length && captions.length < 8; i += 20) {
      const next = words.length - i < 25 ? words.length : i + 20;
      captions.push(words.slice(i, next).join(" "));
      if (next === words.length) break;
    }
    if (captions.length >= 8) break;
  }
  return captions.length ? captions : [story.headline];
}

async function loadPictures(images) {
  const items = [...new Set(images || [])].slice(0, 8);
  const results = await Promise.allSettled(items.map(async (source, index) => {
    let blob;
    if (fromWordPress) {
      const url = new URL(source, location.href);
      const response = await fetch(url, { signal: AbortSignal.timeout(13000), credentials: url.origin === location.origin ? "same-origin" : "omit" });
      if (!response.ok) throw new Error("Image unavailable");
      blob = await response.blob();
    } else {
      blob = await webCall("/api/import-image", source, true);
    }
    if (!/^image\/(?:avif|webp|png|jpeg|gif)$/.test(blob.type) || blob.size > 8 * 1024 * 1024) throw new Error("Unsupported image");
    if (fromWordPress && !await imageFromFile(blob)) throw new Error("Unreadable image");
    return new File([blob], `story-image-${index + 1}.${blob.type.split("/")[1]}`, { type: blob.type });
  }));
  return results.filter(result => result.status === "fulfilled").map(result => result.value);
}

export function setupStoryWorkflow({ readProfile, applyProfile, loadSiteBrand, begin }) {
  const status = el("import-status");

  let brandReady, customBrand = false, customSlides = false;
  async function prepare(story, output) {
    if (fromWordPress) await brandReady;
    const captions = suggestedCaptions(story);
    status.textContent = "Preparing article images…";
    const pictures = await loadPictures(story.images);
    el("title").value = story.headline;
    el("category").value = story.category || "";
    el("points").value = captions.join("\n");
    const scenes = [];
    if (output === "video") {
      const count = Math.max(captions.length, pictures.length);
      for (let i = 0; i < count; i++) {
        const file = pictures.length ? pictures[i % pictures.length] : null;
        const caption = captions[i] || "";
        scenes.push({ file, kind: file ? "image" : "text", captions: caption,
          credit: "", duration: Math.max(4, Math.ceil(caption.split(/\s+/).length / 2.7) + 1) });
      }
    } else {
      for (const file of pictures) scenes.push({ file, kind: "image", captions: "", credit: "", duration: 5 });
    }
    if (fromWordPress && output === "graphics" && !customSlides) {
      el("carousel").value = pictures.length > 1 ? "" : "single";
    }
    replaceImportedScenes(scenes);
    el(output === "video" ? "video-tab" : "graphics-tab").click();
    let ready = true;
    if (output === "graphics") ready = await begin("graphics");
    else if (fromWordPress) {
      status.textContent = "Building your branded video preview…";
      ready = await begin("draft");
    }
    const missing = Math.min(8, story.images?.length || 0) - pictures.length;
    const note = missing > 0 ? ` ${missing} source images could not be read. Add replacements if needed.` : "";
    if (!ready) {
      status.textContent = "Story loaded for editing. Preview unavailable. " + el("status").textContent + note;
      return;
    }
    status.textContent = (output === "video" ? "Video draft prepared. Review each caption before rendering." :
      "Story imported. Edit the text or template to make another graphic.") + note;
  }

  function replaceAllowed() {
    return !(el("title").value.trim() || el("timeline").children.length) ||
      confirm("Replace the current story and timeline with this article?");
  }

  const form = el("import-story");
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (!replaceAllowed()) return;
    const submit = form.querySelector("button");
    const output = el("import-output").value;
    submit.disabled = true;
    status.textContent = "Reading the story…";
    try {
      const url = el("story-url").value;
      await prepare(fromWordPress ? await wpCall("story", { url }) : await webCall("/api/import-story", url), output);
      recordUsage("story.ready");
    } catch (error) {
      recordUsage("story.failed");
      status.textContent = error.message || "Could not import the story.";
    } finally { submit.disabled = false; }
  });

  const templates = el("saved-templates");
  function openDB() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open("newsroom-studio", 1);
      request.onupgradeneeded = () => request.result.createObjectStore("templates");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(new Error("This browser could not open its template storage."));
    });
  }

  async function records(mode, operation) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("templates", mode);
      const request = operation(tx.objectStore("templates"));
      tx.oncomplete = () => { db.close(); resolve(request.result); };
      tx.onabort = tx.onerror = () => { db.close(); reject(new Error("This browser could not save or read your template.")); };
    });
  }

  async function refresh(selected) {
    const names = await records("readonly", store => store.getAllKeys());
    templates.replaceChildren(new Option("Choose a saved template", ""), ...names.map(name => new Option(name, name)));
    if (selected) templates.value = selected;
  }

  const templateStatus = el("template-status");
  refresh().catch(error => { templateStatus.textContent = error.message; });
  el("save-template").onclick = async () => {
    const name = el("template-name").value.trim();
    if (!name) { templateStatus.textContent = "Enter a name for the template."; return; }
    if ([...templates.options].some(option => option.value === name) && !confirm(`Update “${name}”?`)) return;
    try {
      await records("readwrite", store => store.put(readProfile(), name));
      await refresh(name);
      templateStatus.textContent = "Template saved in this browser.";
    } catch (error) { templateStatus.textContent = error.message; }
  };
  el("load-template").onclick = async () => {
    if (!templates.value) return;
    try {
      const profile = await records("readonly", store => store.get(templates.value));
      if (profile) {
        applyProfile(profile);
        el("template-name").value = templates.value;
        templateStatus.textContent = "Template applied.";
      }
    } catch (error) { templateStatus.textContent = error.message; }
  };

  if (!fromWordPress) return;
  const sidebar = document.querySelector(".workspace aside");
  sidebar.addEventListener("input", () => { customBrand = true; });
  sidebar.addEventListener("click", event => {
    if (event.target.closest("button")) customBrand = true;
  });
  el("carousel").addEventListener("change", () => { customSlides = true; });
  const wp = el("wp-stories");
  const list = el("wp-story-list");
  const message = el("wp-message");
  const rows = el("wp-rows");
  const originalPanel = form.closest(".panel");
  // Preserve the signed WordPress context when the editor navigation is used.
  for (const link of document.querySelectorAll('a[href="./editor.html"]')) {
    link.textContent = "Published stories";
    link.addEventListener("click", event => {
      event.preventDefault();
      link.closest("dialog")?.close();
      wp.scrollIntoView();
      el("wp-query").focus({ preventScroll: true });
    });
  }
  wp.hidden = false;
  document.querySelector(".intro").hidden = true;
  el("wp-manual").append(form);
  wp.insertBefore(status, rows);
  originalPanel.hidden = true;
  let page = 1, search = "", firstLoad = true;

  function storyRow(post) {
    const row = document.createElement("article");
    row.className = "wp-row";
    if (post.thumbnail) {
      const img = new Image(62, 62);
      img.alt = "";
      img.onerror = () => img.remove();
      img.src = post.thumbnail;
      row.append(img);
    }
    const copy = document.createElement("div");
    copy.className = "wp-copy";
    const date = document.createElement("time");
    date.textContent = post.date;
    const title = document.createElement("strong");
    title.textContent = post.title || "Untitled post";
    copy.append(date, title);
    const actions = document.createElement("div");
    actions.className = "wp-actions";
    for (const output of ["graphics", "video"]) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = output === "graphics" ? "Graphics" : "Video";
      button.setAttribute("aria-label", button.textContent + " — " + title.textContent);
      if (output === "graphics") button.className = "primary";
      button.onclick = async () => {
        if (!replaceAllowed()) return;
        wp.inert = true;
        list.value = post.id;
        el("import-output").value = output;
        status.textContent = "Loading " + title.textContent + "…";
        try {
          await prepare(await wpCall("story", { id: post.id }), output);
          el("title").closest(".panel").scrollIntoView({block:"start"});
        } catch (error) {
          status.textContent = error.message;
        } finally { wp.inert = false; }
      };
      actions.append(button);
    }
    row.append(copy, actions);
    return row;
  }

  let request = 0;
  async function listStories(target = page, query = search) {
    const current = ++request;
    message.textContent = "Loading published stories…";
    rows.inert = true;
    try {
      const data = await wpCall("list", { page: target, search: query });
      if (current !== request) return;
      const { posts, canConfigure, activeTemplate, pages, site, domain } = data;
      page = target;
      search = query;
      el("wp-site").textContent = site || domain || "Your website";
      if (firstLoad) {
        brandReady = loadSiteBrand(data).then(restore => {
          if (!customBrand) restore();
        }).catch(() => {
          el("style-status").textContent = "Site branding unavailable. Choose your logo and colours below.";
        });
        firstLoad = false;
      }
      rows.replaceChildren(...posts.map(storyRow));
      list.replaceChildren(new Option("Choose a published story", ""), ...posts.map(post => new Option(post.title, post.id)));
      el("wp-pages").hidden = pages <= 1;
      el("wp-previous").disabled = page <= 1;
      el("wp-next").disabled = page >= pages;
      el("wp-page").textContent = "Page " + page.toLocaleString() + " of " + pages.toLocaleString();
      el("wp-autocover").hidden = !canConfigure;
      el("wp-auto-status").textContent = activeTemplate ? "Automatic covers use “" + activeTemplate + "”." : "Automatic covers are off.";
      message.textContent = posts.length ? "Choose Graphics or Video beside a story to start editing."
        : query ? "No matching posts. Try another search or refresh to see all stories."
        : "No published posts yet. Start manually below or publish a post and refresh.";
    } catch {
      if (current === request) message.textContent = "Could not load stories. Try Refresh or reopen Visual Desk from WordPress to renew your session.";
    } finally { if (current === request) rows.inert = false; }
  }
  el("wp-search").onsubmit = event => {
    event.preventDefault();
    listStories(1, el("wp-query").value.trim());
  };
  el("wp-refresh").onclick = () => {
    el("wp-query").value = "";
    listStories(1, "");
  };
  el("wp-previous").onclick = () => listStories(page - 1);
  el("wp-next").onclick = () => listStories(page + 1);
  listStories();
  el("wp-download-cover").onclick = async () => {
    if (!list.value) return;
    try {
      const { svg, filename } = await wpCall("cover", { id: list.value });
      const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) { status.textContent = error.message; }
  };
  el("wp-enable-auto").onclick = async () => {
    try {
      const profile = readProfile();
      for (const key of ["logo", "darkLogo"]) {
        if (!profile[key]?.startsWith("./")) continue;
        const asset = await (await fetch(profile[key])).blob();
        profile[key] = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = reject;
          reader.readAsDataURL(asset);
        });
      }
      profile.credit = el("credit").value.trim();
      const name = el("template-name").value.trim() || profile.name;
      await wpCall("configure", { profile: JSON.stringify(profile), name });
      await listStories();
    } catch (error) { el("wp-auto-status").textContent = error.message; }
  };
  el("wp-disable-auto").onclick = async () => {
    try { await wpCall("configure", { profile: "" }); await listStories(); }
    catch (error) { el("wp-auto-status").textContent = error.message; }
  };
}
