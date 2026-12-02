/**
 * Rede: quando o painel aparece, as barras sobem do chão uma depois da outra, variam por alguns
 * segundos e param; as velocidades contam até o valor. Repete ao voltar para a seção.
 * A altura muda por transform em cada barra, direto no elemento: nada de layout por quadro.
 */
import {
  burst,
  onEachEntry,
  prefersReducedMotion,
  random,
  required,
  reserveWidth,
  tween,
} from "@/scripts/motion";

const root = required(document, "[data-network]");
const tile = root.closest<HTMLElement>("[data-network-tile]") ?? root;
const bars = [...root.children] as HTMLElement[];
const stats = [...tile.querySelectorAll<HTMLElement>("[data-stat]")].map((el) => ({
  el,
  target: Number(el.textContent),
}));
const LIVE_TICKS = 4;
const RISE_GAP_MS = 18; // uma barra depois da outra, da esquerda para a direita

function vary(): void {
  for (const bar of bars) {
    const level = bar.classList.contains("up") ? random(0.2, 0.65) : random(0.3, 1);
    bar.style.transform = `scaleY(${level.toFixed(3)})`;
  }
}

function floor(): void {
  for (const bar of bars) bar.style.transform = "scaleY(0.02)";
}

const live = burst();
// com JavaScript o painel espera zerado até aparecer, para a contagem não piscar do valor final
if (!prefersReducedMotion()) {
  floor();
  for (const { el, target } of stats) {
    reserveWidth(el, String(target));
    el.textContent = "0";
  }
}
onEachEntry(
  tile,
  () => {
    floor();
    void root.getBoundingClientRect();
    bars.forEach((bar, i) => (bar.style.transitionDelay = `${i * RISE_GAP_MS}ms`));
    vary();
    window.setTimeout(() => {
      for (const bar of bars) bar.style.transitionDelay = "";
      live(vary, 1100, LIVE_TICKS);
    }, 1100);
    for (const { el, target } of stats) {
      void tween(1400, (k) => (el.textContent = String(Math.round(target * k))));
    }
  },
  0.5,
);
