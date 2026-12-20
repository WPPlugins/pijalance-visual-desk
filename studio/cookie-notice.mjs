const key = "newsroom-studio-cookie-notice-v1";
let seen = false;
try { seen = localStorage.getItem(key) === "seen"; } catch {}
if (!seen) {
  const notice = document.createElement("aside");
  notice.className = "cookie-notice";
  notice.setAttribute("aria-label", "Cookie and storage notice");
  const heading = document.createElement("strong");
  heading.textContent = "Cookies and device storage";
  const text = document.createElement("p");
  text.textContent = "Studio uses sign-in cookies and saves template preferences on this device. ";
  const more = document.createElement("a");
  more.href = "https://studio.pijalance.com/privacy.html";
  more.textContent = "Read the privacy notice";
  text.append(more);
  const button = document.createElement("button");
  button.className = "site-button";
  button.type = "button";
  button.textContent = "Got it";
  button.onclick = () => {
    try { localStorage.setItem(key, "seen"); } catch {}
    notice.remove();
  };
  const copy = document.createElement("div");
  copy.append(heading, text);
  notice.append(copy, button);
  document.body.append(notice);
}
