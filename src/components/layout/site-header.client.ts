/** Destaca a seção que cruza o centro da tela e atualiza a navegação compacta. */
import { openSheet } from "@/components/ui/sheet.client";
import { prefersReducedMotion, required } from "@/scripts/motion";

const header = required(document, "[data-header]");
const nav = required(header, "[data-nav]");
const marker = required(nav, "[data-marker]");
const navLinks = [...nav.querySelectorAll<HTMLAnchorElement>("[data-nav-link]")];
const where = required(header, "[data-where]");
const whereBox = required(header, "[data-where-box]");
const menu = required<HTMLDialogElement>(document, "#menu");
const menuLinks = [...menu.querySelectorAll<HTMLAnchorElement>("[data-menu-link]")];
const hero = document.querySelector<HTMLElement>("[data-hero]");
const sections = [...document.querySelectorAll<HTMLElement>("main section[id]")];

let current: HTMLAnchorElement | undefined;

function alignMarker(): void {
  if (!current || !nav.offsetWidth) return;
  const style = getComputedStyle(current);
  const padding = parseFloat(style.paddingInlineStart);
  const width = current.offsetWidth - padding - parseFloat(style.paddingInlineEnd);
  marker.style.setProperty("--start", current.offsetLeft + padding + "px");
  marker.style.setProperty("--length", width + "px");
}

function light(link: HTMLAnchorElement | undefined) {
  if (link === current) return;
  current?.removeAttribute("aria-current");
  current = link;
  if (!link) {
    marker.classList.remove("shown");
    return;
  }
  link.setAttribute("aria-current", "location");
  alignMarker();
  marker.classList.add("shown");
}

/**
 * Troca o nome no botão de seções. No celular o botão tem a largura do nome, então a caixa sai
 * da largura de agora (no meio de uma troca, de onde ela estiver) e anda até a do nome novo; no
 * fim, volta a seguir o nome sozinha. No tablet a caixa tem sempre a largura do maior nome, e
 * nas telas largas o botão fica escondido: as duas larguras dão o mesmo e nada anda.
 */
function say(text: string): void {
  if (where.textContent === text) return;
  const from = whereBox.getBoundingClientRect().width;
  where.textContent = text;
  whereBox.style.width = "";
  whereBox.removeAttribute("data-resizing");
  const to = whereBox.getBoundingClientRect().width;
  if (from > 0 && to > 0 && Math.abs(to - from) > 0.5 && !prefersReducedMotion()) {
    whereBox.style.width = `${from}px`;
    whereBox.setAttribute("data-resizing", "");
    void whereBox.offsetWidth;
    whereBox.style.width = `${to}px`;
  }
  where.classList.remove("swap");
  void where.offsetWidth;
  where.classList.add("swap");
}

whereBox.addEventListener("transitionend", (event) => {
  if (event.target !== whereBox || event.propertyName !== "width") return;
  whereBox.style.width = "";
  whereBox.removeAttribute("data-resizing");
});

function enter(section: HTMLElement | undefined): void {
  const id = section?.id ?? "";
  const label = menuLinks.find((l) => l.dataset["menuLink"] === id)?.querySelector("b");
  light(navLinks.find((l) => l.dataset["navLink"]?.split(" ").includes(id)));
  say(label?.textContent ?? "Seções");
  menuLinks.forEach((l) => l.setAttribute("aria-current", String(l.dataset["menuLink"] === id)));
}

if (hero) {
  new IntersectionObserver(
    ([entry]) => header.classList.toggle("is-stuck", entry ? !entry.isIntersecting : false),
    { rootMargin: "-50% 0px 0px 0px" },
  ).observe(hero);
}

// a seção atual é a que cruza a linha do meio da janela; a abertura e o fim não acendem nada
const middle = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const section = entry.target as HTMLElement;
      enter(menuLinks.some((l) => l.dataset["menuLink"] === section.id) ? section : undefined);
    }
  },
  { rootMargin: "-50% 0px -50% 0px" },
);
sections.forEach((s) => middle.observe(s));

// A medida muda ao carregar a fonte e ao alternar entre menu e folha.
new ResizeObserver(alignMarker).observe(nav);
void document.fonts.ready.then(alignMarker);

// ---- a folha das seções ----
required(header, "[data-menu-open]").addEventListener("click", () => openSheet(menu));

for (const link of menuLinks) {
  link.addEventListener("click", (event) => {
    event.preventDefault();
    const target = document.getElementById(link.dataset["menuLink"] ?? "");
    menu.close();
    if (!target) return;
    history.pushState(null, "", `#${target.id}`);
    target.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth" });
  });
}

// links da antiga versão do celular (#m-drivers) caem na seção de mesmo nome
const legacy = /^#m-(.+)$/.exec(location.hash);
if (legacy?.[1]) {
  const id = legacy[1] === "abertura" ? "inicio" : legacy[1];
  const target = document.getElementById(id);
  if (target) {
    history.replaceState(null, "", `#${id}`);
    target.scrollIntoView();
  }
}
