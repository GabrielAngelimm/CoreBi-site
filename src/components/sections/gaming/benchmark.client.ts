/**
 * Benchmark: roda sozinho uma vez, quando aparece; o anel do "depois" enche e o ganho sobe
 * junto. O botão roda de novo. Com movimento reduzido, fica o resultado pronto.
 */
import { decimal, integer } from "@/lib/format";
import { onceVisible, prefersReducedMotion, required, reserveWidth, tween } from "@/scripts/motion";

const gauge = required(document, "[data-bench]");
const tile = gauge.closest<HTMLElement>("[data-bench-tile]") ?? gauge;
const arc = required<SVGPathElement>(gauge, "[data-arc]");
const gain = required(gauge, "[data-gain]");
const state = required(gauge, "[data-state]");
const score = required(tile, "[data-score]");
const run = required<HTMLButtonElement>(tile, "[data-run]");
const label = required(run, "[data-label]");

const before = Number(gauge.dataset["before"]);
const after = Number(gauge.dataset["after"]);
const top = Number(gauge.dataset["top"]);

async function bench(): Promise<void> {
  run.disabled = true;
  label.textContent = "Medindo…";
  state.textContent = "medindo…";
  await tween(2600, (k) => {
    const value = after * k;
    score.textContent = integer(value);
    arc.setAttribute("stroke-dasharray", `${((value / top) * 100).toFixed(2)} 100`);
    gain.textContent = `+${decimal(Math.max(0, (value / before - 1) * 100))}`;
  });
  state.textContent = "mais rápido";
  label.textContent = "Rodar de novo";
  run.disabled = false;
}

// o placar e o ganho sobem do zero sem empurrar o que está ao lado, e o botão tem sempre a
// largura do rótulo mais comprido: trocar "Rodar de novo" por "Medindo…" não reflui a legenda
reserveWidth(score, integer(after));
reserveWidth(gain, `+${decimal((after / before - 1) * 100)}`);
reserveWidth(label, "Rodar de novo");

run.addEventListener("click", () => void bench());
if (!prefersReducedMotion()) onceVisible(tile, () => void bench(), 0.6);
