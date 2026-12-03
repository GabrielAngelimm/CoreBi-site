/**
 * Teste de carga: um passo a cada 50 ms (um passo vale 5 s do teste de 10 min). A cada passo a
 * temperatura sobe pela curva do PC escolhido, os oito núcleos esquentam (cada um um pouco
 * diferente, como num processador de verdade) e os marcadores andam no termômetro. Ao chegar
 * na seção, roda o PC com cooler bom, espera, roda o de cooler fraco e para no resultado dele.
 * Só recomeça quando a pessoa sai e volta, ou quando escolhe um PC no botão.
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

const rig = required(document, "[data-stress]");
const cores = [...rig.querySelectorAll<SVGGElement>("[data-core]")];
const cpuText = required(rig, "[data-cpu]");
const gpuText = required(rig, "[data-gpu]");
const time = required(rig, "[data-clock]");
const cpuMark = required(rig, "[data-cpu-mark]");
const gpuMark = required(rig, "[data-gpu-mark]");
const message = required(rig, "[data-message]");
const buttons = [...rig.querySelectorAll<HTMLButtonElement>("[data-scenario]")];
const group = required(rig, "[data-pcs]");
const lit = required(rig, "[data-pcs-lit]");

const { min, max, cut, steps, start } = stress;
const HOLD = 60; // passos parado no resultado antes de passar para o outro PC (3 s)
// quanto cada núcleo fica acima ou abaixo da média: os do meio esquentam mais
const OFFSETS = [-1.6, 1.2, 2.4, -0.4, 0.6, 2.8, 1.4, -1.2];

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const pos = (t: number) => clamp01((t - min) / (max - min)).toFixed(4);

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

let current = 0;
let step = 0;
let hold = 0;
let peak: number = start;
let auto = true; // na sequência sozinha; um clique roda só o PC escolhido
let finished = false;

function say(kind: "" | "ok" | "stop", text: string): void {
  message.className = `message ${kind}`.trim();
  required(message, "span").textContent = text;
  rig.dataset["state"] = kind || "run";
}

/** Pinta o processador e o termômetro para uma temperatura média de `cpu`. */
function paint(cpu: number, gpu: number): void {
  // a carga sobe junto com a temperatura: núcleos parados quase não se diferenciam
  const spread = clamp01((cpu - start) / 30);
  cores.forEach((core, i) => {
    const t = cpu + (OFFSETS[i] ?? 0) * spread;
    core.style.setProperty("--warm", clamp01((t - 46) / 22).toFixed(3));
    core.style.setProperty("--hot", clamp01((t - 72) / 14).toFixed(3));
  });
  cpuMark.style.setProperty("--pos", pos(cpu));
  gpuMark.style.setProperty("--pos", pos(gpu));
  cpuText.textContent = decimal(cpu);
  gpuText.textContent = decimal(gpu);
}

function pick(index: number): void {
  current = index;
  step = 0;
  hold = 0;
  peak = start;
  finished = false;
  for (const b of buttons)
    b.setAttribute("aria-pressed", String(b.dataset["scenario"] === String(index)));
  lightPc(index);
  say("", "Rodando: CPU, GPU e RAM em 100\u00a0%");
  paint(start, start);
  time.textContent = clock(0);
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
  const cpu = Math.min(curve(s.cpu, s.k), cut);
  const gpu = curve(s.gpu, s.k * 0.8);
  peak = Math.max(peak, cpu);
  paint(cpu, gpu);
  time.textContent = clock(step * 5);

  if (cpu >= cut) {
    say(
      "stop",
      `Parado aos ${clock(step * 5)}: o processador chegou a ${cut}\u00a0°C. Confira o cooler.`,
    );
    hold = HOLD;
    return;
  }
  if (++step > steps) {
    say("ok", `Aprovado: estável por 10\u00a0min, sem erros. Máxima de ${decimal(peak)}\u00a0°C.`);
    hold = HOLD;
  }
}

// o estado do HTML é o fim do teste com cooler bom: os núcleos já quentes
const good = scenarios[0];
paint(Number.parseFloat(cpuText.textContent?.replace(",", ".") ?? "") || good.cpu, good.gpu);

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

// a sequência começa do zero quando a cena aparece pela primeira vez ou depois de sair da tela
onEachEntry(
  rig,
  () => {
    auto = true;
    pick(0);
  },
  0.3,
);

loopWhileVisible(rig, tick, 50);
