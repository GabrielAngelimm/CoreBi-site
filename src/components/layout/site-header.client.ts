/**
 * Cabeçalho: o vidro fica mais denso depois da abertura, o menu acende a seção que cruza o
 * meio da tela (o recorte da cópia acesa anda até ela) e, nas telas estreitas, o botão mostra
 * o nome da seção atual e abre a folha com todas as seções.
 */
import { openSheet } from "@/components/ui/sheet.client";
import { prefersReducedMotion, required } from "@/scripts/motion";

const header = required(document, "[data-header]");
const nav = required(header, "[data-nav]");
const lit = required(nav, "[data-nav-lit]");
const navLinks = [...nav.querySelectorAll<HTMLAnchorElement>("[data-nav-link]")];
const where = required(header, "[data-where]");
const whereBox = required(header, "[data-where-box]");
const menu = required<HTMLDialogElement>(document, "#menu");
const menuLinks = [...menu.querySelectorAll<HTMLAnchorElement>("[data-menu-link]")];
const hero = document.querySelector<HTMLElement>("[data-hero]");
const sections = [...document.querySelectorAll<HTMLElement>("main section[id]")];

/** O recorte da cópia acesa em volta de um item do menu. */
function clipTo(link: HTMLAnchorElement): string {
  const left = link.offsetLeft;
  const right = nav.offsetWidth - left - link.offsetWidth;
  return `inset(0 ${right}px 0 ${left}px round 999px)`;
}

let current: HTMLAnchorElement | undefined;

function light(link: HTMLAnchorElement | undefined): void {
  if (link === current) return;
  navLinks.forEach((l) => l.toggleAttribute("aria-current", l === link));
  if (!link) {
    lit.classList.remove("shown");
  } else if (!current) {
    // vindo do nada, o recorte já nasce no item, sem atravessar o menu
    lit.style.transition = "none";
    lit.style.clipPath = clipTo(link);
    void lit.offsetWidth;
    lit.style.transition = "";
    lit.classList.add("shown");
  } else {
    lit.style.clipPath = clipTo(link);
  }
  current = link;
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
    { rootMargin: "-120px 0px 0px 0px" },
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

// a largura dos itens muda com a fonte e com a janela; o recorte acompanha
const refit = () => current && (lit.style.clipPath = clipTo(current));
window.addEventListener("resize", refit);
void document.fonts.ready.then(refit);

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
