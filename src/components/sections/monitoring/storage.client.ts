/**
 * Armazenamento: quando o painel aparece, o medidor acende do zero até a vida útil e os
 * números contam junto; depois fica parado. Repete ao voltar para a seção.
 */
import { decimal } from "@/lib/format";
import { onEachEntry, prefersReducedMotion, required, reserveWidth, tween } from "@/scripts/motion";

const gauge = required(document, "[data-storage]");
const tile = gauge.closest<HTMLElement>("[data-storage-tile]") ?? gauge;
const life = required(gauge, "[data-life]");
const written = required(tile, '[data-stat="written"]');
const temp = required(tile, '[data-stat="temp"]');
const targets = { life: Number(life.textContent), written: 18.4, temp: Number(temp.textContent) };

// com JavaScript o painel espera zerado até aparecer, para a contagem não piscar do valor final
/** O número dentro do medidor tem sempre dois dígitos de largura (é texto SVG, centrado). */
const lifeText = (n: number) => String(n).padStart(2, "\u2007");

if (!prefersReducedMotion()) {
  reserveWidth(written, decimal(targets.written));
  reserveWidth(temp, String(targets.temp));
  tile.classList.add("armed");
  life.textContent = lifeText(0);
  written.textContent = decimal(0);
  temp.textContent = "0";
}
onEachEntry(
  tile,
  () => {
    tile.classList.remove("armed", "play");
    void tile.getBoundingClientRect();
    tile.classList.add("play");
    void tween(1400, (k) => {
      life.textContent = lifeText(Math.round(targets.life * k));
      written.textContent = decimal(targets.written * k);
      temp.textContent = String(Math.round(targets.temp * k));
    });
  },
  0.5,
);
