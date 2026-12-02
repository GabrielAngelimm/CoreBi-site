/**
 * Teste de carga: o gráfico se desenha da esquerda para a direita, um passo a cada 50 ms.
 * Ao chegar na seção, roda uma vez o PC com cooler bom, espera um pouco, roda o de cooler
 * fraco e para no resultado dele (o teste interrompido no limite, que é o que a seção conta).
 * Só recomeça quando a pessoa sai da seção e volta, ou quando escolhe um PC no botão.
 */
import { scenarios, stress } from "@/data/stress";
import { clock, decimal } from "@/lib/format";
import {
  loopWhileVisible,
  onEachEntry,
  prefersReducedMotion,
  random,
  required,
} from "@/scripts/motion";

const card = required(document, "[data-stress]");
const cpuLine = required<SVGPathElement>(card, "[data-cpu-line]");
const gpuLine = required<SVGPathElement>(card, "[data-gpu-line]");
const area = required<SVGPathElement>(card, "[data-area]");
const cpuTip = required(card, "[data-cpu-tip]");
const gpuTip = required(card, "[data-gpu-tip]");
const cpuText = required(card, "[data-cpu]");
const gpuText = required(card, "[data-gpu]");
const time = required(card, "[data-clock]");
const message = required(card, "[data-message]");
const buttons = [...card.querySelectorAll<HTMLButtonElement>("[data-scenario]")];
const group = required(card, "[data-pcs]");
const lit = required(card, "[data-pcs-lit]");

/** Recorta a cópia acesa em volta do botão do PC escolhido; `instant` pula a transição. */
function lightPc(index: number, instant = false): void {
  const button = buttons[index];
  if (!button) return;
  const left = button.offsetLeft;
  const right = group.offsetWidth - left - button.offsetWidth;
  if (instant) lit.style.transition = "none";
  lit.style.clipPath = `inset(3px ${right}px 3px ${left}px round 999px)`;
  if (instant) {
    void lit.offsetWidth;
    lit.style.transition = "";
  }
}

const { min, max, cut, steps, start } = stress;
const W = 600;
const H = 220;
const HOLD = 60; // passos parado no resultado antes de passar para o outro PC (3 s)

const x = (step: number) => (step / steps) * W;
const y = (t: number) => H - ((t - min) / (max - min)) * H;
const path = (values: number[]) =>
  values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join("");

let current = 0;
let step = 0;
let hold = 0;
let cpu: number[] = [];
let gpu: number[] = [];
let auto = true; // na sequência sozinha; um clique roda só o PC escolhido
let finished = false;

function say(kind: "" | "ok" | "stop", text: string): void {
  message.className = `message ${kind}`.trim();
  required(message, "span").textContent = text;
  card.dataset["state"] = kind;
}

function pick(index: number): void {
  current = index;
  step = 0;
  hold = 0;
  finished = false;
  cpu = [];
  gpu = [];
  for (const b of buttons)
    b.setAttribute("aria-pressed", String(b.dataset["scenario"] === String(index)));
  lightPc(index);
  say("", "Rodando: CPU, GPU e RAM em 100\u00a0%");
}

function draw(): void {
  const c = path(cpu);
  cpuLine.setAttribute("d", c);
  gpuLine.setAttribute("d", path(gpu));
  area.setAttribute("d", cpu.length ? `${c}L${x(cpu.length - 1)} ${H}L0 ${H}Z` : "");
  const last = cpu.length - 1;
  const lastCpu = cpu[last] ?? start;
  const lastGpu = gpu[last] ?? start;
  for (const [tip, value] of [
    [cpuTip, lastCpu],
    [gpuTip, lastGpu],
  ] as const) {
    tip.style.transform = `translate(${((x(Math.max(0, last)) / W) * 100).toFixed(2)}%, ${((y(value) / H) * 100).toFixed(2)}%)`;
  }
  cpuText.textContent = decimal(lastCpu);
  gpuText.textContent = decimal(lastGpu);
  time.textContent = clock(Math.max(0, last) * 5);
}

function tick(): void {
  if (finished) return;
  if (hold > 0) {
    if (--hold > 0) return;
    if (auto && current < scenarios.length - 1) pick(current + 1);
    else finished = true;
    return;
  }
  const s = scenarios[current] ?? scenarios[0];
  const curve = (top: number, k: number) =>
    top - (top - start) * Math.exp(-k * step) + random(-0.25, 0.25);
  const nextCpu = Math.min(curve(s.cpu, s.k), cut);
  cpu.push(nextCpu);
  gpu.push(curve(s.gpu, s.k * 0.8));
  draw();

  if (nextCpu >= cut) {
    say(
      "stop",
      `Parado aos ${clock(step * 5)}: o processador chegou a ${cut}\u00a0°C. Confira o cooler.`,
    );
    hold = HOLD;
    return;
  }
  if (++step > steps) {
    say(
      "ok",
      `Aprovado: estável por 10\u00a0min, sem erros. Máxima de ${decimal(Math.max(...cpu))}\u00a0°C.`,
    );
    hold = HOLD;
  }
}

// a cópia acesa começa no PC do estado inicial e acompanha a fonte e a janela
const settle = () => lightPc(current, true);
settle();
group.classList.add("lit-ready");
void document.fonts.ready.then(settle);
window.addEventListener("resize", settle);

// com movimento reduzido o clique mostra o resultado do teste inteiro de uma vez
for (const b of buttons) {
  b.addEventListener("click", () => {
    auto = false;
    pick(Number(b.dataset["scenario"]));
    if (prefersReducedMotion()) while (hold === 0) tick();
  });
}

// a sequência começa do zero quando o cartão aparece pela primeira vez ou depois de sair da tela
onEachEntry(
  card,
  () => {
    auto = true;
    pick(0);
  },
  0,
);

loopWhileVisible(card, tick, 50);
