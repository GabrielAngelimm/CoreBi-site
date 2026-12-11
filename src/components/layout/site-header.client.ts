import { openSheet } from "@/components/ui/sheet.client";

const theme = document.querySelector<HTMLButtonElement>("[data-theme-button]");
if (theme) {
  const root = document.documentElement;
  const color = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  theme.setAttribute("aria-pressed", String(root.dataset["theme"] === "dark"));
  theme.addEventListener("click", () => {
    const dark = root.dataset["theme"] !== "dark";
    root.dataset["theme"] = dark ? "dark" : "light";
    theme.setAttribute("aria-pressed", String(dark));
    if (color) color.content = dark ? "#0e1214" : "#ffffff";
    try {
      localStorage.setItem("corebi-theme", root.dataset["theme"]);
    } catch {
      /* O modo atual permanece ativo até a página ser recarregada. */
    }
  });
}
const menu = document.querySelector<HTMLDialogElement>("#menu");
if (menu) {
  const opener = document.querySelector<HTMLButtonElement>(".menu");
  opener?.removeAttribute("hidden");
  opener?.addEventListener("click", () => openSheet(menu));
  menu.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => menu.close()));
  matchMedia("(min-width: 911px)").addEventListener("change", (event) => {
    if (event.matches) menu.close();
  });
}

// Mantém os links antigos da versão de celular funcionando também no desktop.
function followLegacyLink() {
  if (!location.hash.startsWith("#m-")) return;
  const target = document.getElementById(location.hash.slice(3));
  if (!target) return;
  history.replaceState(null, "", "#" + target.id);
  target.scrollIntoView({ behavior: "instant" });
}
followLegacyLink();
window.addEventListener("hashchange", followLegacyLink);

const links = [...document.querySelectorAll<HTMLAnchorElement>("[data-nav]")];
const sections = links.map((a) => document.getElementById(a.hash.slice(1)));
const header = document.querySelector<HTMLElement>("[data-header]");
let current = -1;
function highlight() {
  const top = (header?.offsetHeight ?? 0) + Math.min(200, innerHeight * 0.25);
  const active = sections.findIndex((section) => {
    const rect = section?.getBoundingClientRect();
    return rect && rect.top <= top && rect.bottom > top;
  });
  if (active === current) return;
  links[current]?.removeAttribute("aria-current");
  links[active]?.setAttribute("aria-current", "location");
  current = active;
}
highlight();
window.addEventListener("scroll", highlight, { passive: true });
window.addEventListener("resize", highlight);
