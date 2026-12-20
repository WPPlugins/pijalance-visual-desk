const menu = document.getElementById("studio-menu");
const toggle = document.querySelector(".menu-toggle");
const mobile = matchMedia("(max-width: 860px)");

toggle.addEventListener("click", () => {
  menu.showModal();
  toggle.setAttribute("aria-expanded", "true");
});

menu.querySelector(".menu-close").addEventListener("click", () => menu.close());
menu.addEventListener("close", () => {
  toggle.setAttribute("aria-expanded", "false");
  if (mobile.matches) toggle.focus({ preventScroll: true });
});

function setLayout() {
  if (!mobile.matches && menu.open) menu.close();
  for (const group of document.querySelectorAll(".footer-group")) group.open = !mobile.matches;
}

mobile.addEventListener("change", setLayout);
setLayout();
