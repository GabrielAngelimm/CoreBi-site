/**
 * Teste de carga: a linha da temperatura se desenha da esquerda para a direita, um passo do
 * teste (5 s) a cada 55 ms, com a ponta marcando onde o teste está e as leituras e o relógio
 * acompanhando. Ao chegar na seção, roda o PC com cooler bom até o fim, espera, roda o de
 * cooler fraco e para quando ele bate nos 85 °C. Um clique no botão roda só o PC escolhido.
 */
import { scenarios, series, stress } from "@/data/stress";
import { clock, decimal } from "@/lib/format";
import { prefersReducedMotion, required, reserveWidth, scene, tween, wait } from "@/scripts/motion";

const rig = required(document, "[data-stress]");
const plot = required(rig, "[data-plot]");
const curves = [...rig.querySelectorAll<HTMLElement>("[data-curves]")];
const tip = required(rig, "[data-tip]");
const cpuText = required(rig, "[data-cpu]");
const gpuText = required(rig, "[data-gpu]");
const time = required(rig, "[data-clock]");
const message = required(rig, "[data-message]");
const buttons = [...rig.querySelectorAll<HTMLButtonElement>("[data-scenario]")];
const group = required(rig, "[data-pcs]");
const lit = required(rig, "[data-pcs-lit]");

const { min, max, cut, steps } = stress;
const STEP_MS = 55;
const HOLD_MS = 2600;
const runs = scenarios.map((s) => series(s));

reserveWidth(time, "10:00");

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

function say(kind: "" | "ok" | "stop", text: string): void {
  message.className = `message ${kind}`.trim();
  required(message, "span").textContent = text;
  if (kind) rig.dataset["state"] = kind;
  else delete rig.dataset["state"];
}

function choose(index: number): void {
  rig.dataset["run"] = String(index);
  for (const b of buttons)
    b.setAttribute("aria-pressed", String(b.dataset["scenario"] === String(index)));
  lightPc(index);
}

let shown = { index: 0, at: 0 };

/** Desenha o PC `index` até o passo `at` (pode ser fracionário). */
function draw(index: number, at: number): void {
  shown = { index, at };
  const run = runs[index] ?? runs[0];
  if (!run) return;
  const i = Math.min(Math.floor(at), run.cpu.length - 1);
  const f = Math.min(1, at - i);
  const lerp = (v: number[]) => (v[i] ?? 0) + ((v[i + 1] ?? v[i] ?? 0) - (v[i] ?? 0)) * f;
  const cpu = lerp(run.cpu);
  const gpu = lerp(run.gpu);
  const share = at / steps;
  const curve = curves[index];
  if (curve) curve.style.clipPath = `inset(0 ${((1 - share) * 100).toFixed(2)}% 0 0)`;
  const { width, height } = plot.getBoundingClientRect();
  const x = share * width;
  const y = ((max - cpu) / (max - min)) * height;
  tip.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  cpuText.textContent = decimal(cpu);
  gpuText.textContent = decimal(gpu);
  time.textContent = clock(at * 5);
}

let token = 0;

/** Roda o teste do PC `index` do zero até o fim (ou até a parada por calor). */
async function test(index: number, id: number): Promise<boolean> {
  const run = runs[index] ?? runs[0];
  if (!run) return false;
  choose(index);
  for (const c of curves) c.style.clipPath = "inset(0 100% 0 0)";
  rig.classList.add("tracking");
  say("", "Rodando: CPU, GPU e RAM em 100\u00a0%");
  draw(index, 0);
  await wait(500);
  if (id !== token) return false;

  const last = run.cpu.length - 1;
  await tween(
    last * STEP_MS,
    (p) => {
      if (id === token) draw(index, p * last);
    },
    (t) => t,
  );
  if (id !== token) return false;

  const peak = Math.max(...run.cpu);
  if (run.stop !== null) {
    say(
      "stop",
      `Parado aos ${clock(run.stop * 5)}: o processador chegou a ${cut}\u00a0°C. Confira o cooler.`,
    );
  } else {
    say("ok", `Aprovado: estável por 10\u00a0min, sem erros. Máxima de ${decimal(peak)}\u00a0°C.`);
  }
  return true;
}

/** Mostra o resultado do PC `index` de uma vez, sem animar. */
function show(index: number): void {
  const run = runs[index] ?? runs[0];
  if (!run) return;
  choose(index);
  rig.classList.add("tracking");
  draw(index, run.cpu.length - 1);
  const peak = Math.max(...run.cpu);
  if (run.stop !== null)
    say(
      "stop",
      `Parado aos ${clock(run.stop * 5)}: o processador chegou a ${cut}\u00a0°C. Confira o cooler.`,
    );
  else
    say("ok", `Aprovado: estável por 10\u00a0min, sem erros. Máxima de ${decimal(peak)}\u00a0°C.`);
}

// a cópia acesa começa no PC do estado inicial e acompanha a fonte e a janela
const settle = () => lightPc(Number(rig.dataset["run"] ?? 0), true);
settle();
group.classList.add("lit-ready");
void document.fonts.ready.then(settle);
window.addEventListener("resize", () => {
  settle();
  // a ponta se mede em px: refaz a posição no tamanho novo
  if (rig.classList.contains("tracking")) draw(shown.index, shown.at);
});

for (const b of buttons) {
  b.addEventListener("click", () => {
    const index = Number(b.dataset["scenario"]);
    token++;
    if (prefersReducedMotion()) show(index);
    else void test(index, token);
  });
}

scene(rig, {
  reset: () => {
    token++;
    choose(0);
    rig.classList.add("tracking");
    for (const c of curves) c.style.clipPath = "inset(0 100% 0 0)";
    say("", "Rodando: CPU, GPU e RAM em 100\u00a0%");
    draw(0, 0);
  },
  play: () => {
    const id = ++token;
    void (async () => {
      if (!(await test(0, id))) return;
      await wait(HOLD_MS);
      if (id !== token) return;
      await test(1, id);
    })();
  },
  threshold: 0.3,
});
