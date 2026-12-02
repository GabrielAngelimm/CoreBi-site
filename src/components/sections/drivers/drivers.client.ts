/**
 * Drivers: os quatro passos correm em uns dois segundos, uma vez, quando a demonstração
 * aparece. A linha que liga os passos enche junto, o download conta os megabytes e, no fim, a
 * versão antiga é riscada. O botão roda de novo.
 */
import {
  onceVisible,
  prefersReducedMotion,
  required,
  reserveWidth,
  tween,
  wait,
} from "@/scripts/motion";

const demo = required(document, "[data-drivers]");
const fill = required(demo, "[data-rail-fill]");
const steps = [...demo.querySelectorAll<HTMLLIElement>("li")];
const button = required<HTMLButtonElement>(demo, "[data-run]");
const label = required(button, "[data-label]");
const last = steps.length - 1;

// o botão troca de rótulo ("Atualizando…", "Atualizado", "Atualizar de novo") sem mudar de tamanho
reserveWidth(label, "Atualizar de novo");

/** A linha enche até `progress` (0 a 1) em `ms`, com transform direto nela. */
function setRail(progress: number, ms: number): void {
  fill.style.transitionDuration = `${ms}ms`;
  fill.style.transform = `scaleY(${progress})`;
}

async function runStep(step: HTMLLIElement, index: number): Promise<void> {
  const ms = prefersReducedMotion() ? 0 : Number(step.dataset["ms"]);
  const detail = required(step, "[data-detail]");
  const total = Number(step.dataset["count"] ?? 0);
  const text = detail.textContent;

  step.className = "busy";
  // a linha cresce até este passo enquanto ele roda
  if (index > 0) setRail(index / last, ms);
  if (total > 0) {
    await tween(ms, (t) => (detail.textContent = `${Math.round(t * total)} de ${text}`));
    detail.textContent = text;
  } else {
    await wait(ms);
  }
  step.className = "done";
}

async function update(): Promise<void> {
  button.disabled = true;
  label.textContent = "Atualizando…";
  demo.classList.remove("done");
  steps.forEach((s) => (s.className = ""));
  setRail(0, 0);
  await wait(120);

  for (const [i, step] of steps.entries()) await runStep(step, i);

  demo.classList.add("done");
  label.textContent = "Atualizado";
  await wait(1600);
  button.disabled = false;
  label.textContent = "Atualizar de novo";
}

button.addEventListener("click", () => void update());
if (!prefersReducedMotion()) onceVisible(demo, () => void update(), 0.5);
