/**
 * Sensores: o PC liga. A força chega pelos dois conectores (os pinos acendem por um instante),
 * passa pelas fases do VRM uma atrás da outra e acorda o processador, núcleo a núcleo. Do
 * soquete, os barramentos se acendem até a memória (que acorda pente a pente) e descem até o
 * M.2 e a placa de vídeo, que gira as ventoinhas e para, como quando o PC liga de verdade. Cada
 * peça acorda na própria cor; o fio corre até a margem e a leitura se abre a partir dele. A
 * corrente anda em velocidade constante (linear); o resto entra e assenta (ease-out). Depois os
 * números oscilam por uns seis segundos, como as leituras do app, e o calor de cada peça segue
 * o número. Então tudo descansa.
 */
import { burst, random, required, scene, wait } from "@/scripts/motion";
import { decimal, integer } from "@/lib/format";

const board = required(document, "[data-sensors]");
const reads = [...board.querySelectorAll<HTMLElement>("[data-read]")];
const narrow = matchMedia("(max-width: 720px)");
const all = <T extends Element>(root: ParentNode, selector: string) => [
  ...root.querySelectorAll<T>(selector),
];

const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
const EASE_IN_OUT = "cubic-bezier(0.77, 0, 0.175, 1)";
// o brilho da força se apaga devagar, como um filamento que esfria
const FADE = "cubic-bezier(0.4, 0, 0.6, 1)";

/*
 * A linha do tempo da cena, em ms. A força chega aos conectores, corre pelo VRM e acorda o
 * processador; depois os barramentos levam até a memória e, descendo, até o M.2 (a um terço do
 * caminho) e a placa de vídeo (no fim dele).
 */
const T = { atx: 0, eps: 150, vrm: 300, cpu: 800, ram: 980, pcie: 1220 };
const RAM_MS = 300;
const PCIE_MS = 720;
const M2_AT = (262 - 228) / (330 - 228);
const wake = {
  cpu: T.cpu,
  memory: T.ram + RAM_MS,
  storage: T.pcie + PCIE_MS * M2_AT,
  gpu: T.pcie + PCIE_MS,
} as const;

/** Cada leitura: em volta de que valor ela oscila e como escrever o número e a linha de baixo. */
const live = {
  cpu: {
    base: 61,
    spread: 4,
    heat: (v: number) => (v - 40) / 40,
    show: (v: number) => decimal(v),
    sub: () => `${integer(random(4560, 4710))}\u00a0MHz`,
  },
  gpu: {
    base: 54,
    spread: 3,
    heat: (v: number) => (v - 38) / 40,
    show: (v: number) => decimal(v),
    sub: () => `${Math.round(random(76, 88))}\u00a0W`,
  },
  memory: {
    base: 62,
    spread: 2,
    heat: (v: number) => v / 140,
    show: (v: number) => String(Math.round(v)),
    sub: (v: number) => `${decimal((v / 100) * 32)} de 32\u00a0GB`,
  },
  storage: {
    base: 41,
    spread: 1.5,
    heat: (v: number) => (v - 30) / 40,
    show: (v: number) => String(Math.round(v)),
    sub: () => `${decimal(random(0.8, 1.6))}\u00a0GB/s`,
  },
} as const;

type Hook = keyof typeof live;
const isHook = (h: string | undefined): h is Hook => !!h && h in live;
const part = (hook: Hook) => required<SVGGElement>(board, `[data-heat="${hook}"]`);

let run = 0;
let running: Animation[] = [];
let spinning: Animation[] = [];
const pulse = burst();

/** Um pino ou uma fase do VRM acende quando a força passa e se apaga em seguida. */
function zap(el: Element, delay: number, ms = 640): void {
  running.push(
    el.animate(
      [
        { opacity: 0, easing: EASE_OUT },
        { opacity: 1, offset: 0.16, easing: FADE },
        { opacity: 0 },
      ],
      { duration: ms, delay },
    ),
  );
}

/** Uma trilha se acende do começo ao fim, na velocidade da corrente, e depois se apaga. */
function flow(el: Element, delay: number, grow: number, axis: "X" | "Y"): void {
  const fade = 760;
  const total = grow + fade;
  running.push(
    el.animate(
      [
        { transform: `scale${axis}(0)`, opacity: 1, easing: "linear" },
        { transform: `scale${axis}(1)`, opacity: 1, offset: grow / total, easing: FADE },
        { transform: `scale${axis}(1)`, opacity: 0 },
      ],
      { duration: total, delay },
    ),
  );
}

/** A peça (ou um pedaço dela) acende na própria cor e fica acesa. */
function light(el: Element, delay: number, to = 1, ms = 460): void {
  running.push(
    el.animate([{ opacity: 0 }, { opacity: to }], {
      duration: ms,
      delay,
      easing: EASE_OUT,
      fill: "both",
    }),
  );
}

/** Acorda uma peça: a cor sobe, o contorno acende e o calor aparece. */
function wakeUp(root: ParentNode, delay: number): void {
  for (const heat of all(root, ".heat")) light(heat, delay, 0.24, 720);
  for (const on of all(root, "[data-on]")) light(on, delay, 1, 520);
}

/** O fio corre da peça até a margem, e a leitura se abre a partir dele. */
function attach(hook: Hook, at: number): void {
  const read = board.querySelector<HTMLElement>(`[data-read="${hook}"]`);
  const lead = board.querySelector(`[data-lead="${hook}"]`);
  if (!read) return;
  const left = read.classList.contains("left");
  if (lead)
    running.push(
      lead.animate(
        [{ clipPath: left ? "inset(0 0 0 100%)" : "inset(0 100% 0 0)" }, { clipPath: "inset(0)" }],
        { duration: 520, delay: at + 80, easing: EASE_IN_OUT, fill: "both" },
      ),
    );
  // o texto abre sempre no sentido da leitura, depois que o fio chega à margem (o nome fica
  // acima da caixa, em cima do fio: o recorte sobe para incluí-lo)
  running.push(
    read.animate([{ clipPath: "inset(-48px 100% 0 0)" }, { clipPath: "inset(-48px 0 0 0)" }], {
      duration: 480,
      delay: at + (narrow.matches ? 160 : left ? 560 : 420),
      easing: EASE_OUT,
      fill: "both",
    }),
  );
}

function heatOf(hook: Hook, value: number): void {
  const level = Math.min(0.4, Math.max(0.08, live[hook].heat(value) * 0.6));
  part(hook).style.setProperty("--heat", level.toFixed(2));
}

function reset(): void {
  run++;
  for (const a of [...running, ...spinning]) a.cancel();
  running = [];
  spinning = [];
  pulse(() => {}, 1000, 0);
  // o calor volta ao valor do HTML, o mesmo em que a cena termina
  for (const hook of Object.keys(live) as Hook[]) part(hook).style.removeProperty("--heat");
  board.dataset["state"] = "start";
}

function tick(): void {
  for (const read of reads) {
    const hook = read.dataset["read"];
    if (!isHook(hook)) continue;
    const spec = live[hook];
    const value = spec.base + random(-spec.spread, spec.spread) * 0.5;
    required(read, "[data-value]").textContent = spec.show(value);
    required(read, "[data-sub]").textContent = spec.sub(value);
    heatOf(hook, value);
  }
}

async function play(): Promise<void> {
  reset();
  const id = run;
  // espera a rolagem assentar na seção antes de ligar o PC
  await wait(320);
  if (id !== run) return;

  // a força chega: os 24 pinos de cima para baixo, depois os 8 do processador
  all(board, '[data-zap="atx"] > *').forEach((pin, i) => zap(pin, T.atx + Math.floor(i / 2) * 16));
  all(board, '[data-zap="eps"] > *').forEach((pin, i) => zap(pin, T.eps + Math.floor(i / 2) * 22));
  // as fases do VRM, uma atrás da outra, a partir do conector do processador
  all(board, '[data-zap="vrm"] > *').forEach((choke, i) => zap(choke, T.vrm + i * 28, 720));

  // o processador acorda, e os núcleos acendem um depois do outro
  const cpu = part("cpu");
  wakeUp(cpu, wake.cpu);
  all(cpu, "[data-core]").forEach((core, i) => light(core, wake.cpu + 140 + i * 55, 1, 320));
  attach("cpu", wake.cpu);

  // o barramento até a memória, e os pentes acordam do mais perto ao mais longe do soquete
  all(board, '[data-flow="ram"] path').forEach((line, i) =>
    flow(line, T.ram + i * 12, RAM_MS, "X"),
  );
  all(part("memory"), "[data-dimm]").forEach((dimm, i) => wakeUp(dimm, wake.memory + i * 90));
  attach("memory", wake.memory);

  // descendo do soquete: o M.2 no caminho e a placa de vídeo no fim
  all(board, '[data-flow="pcie"] path').forEach((line, i) =>
    flow(line, T.pcie + i * 16, PCIE_MS, "Y"),
  );
  const ssd = part("storage");
  wakeUp(ssd, wake.storage);
  all(ssd, "[data-chip]").forEach((chip, i) => light(chip, wake.storage + 60 + i * 80, 1, 360));
  attach("storage", wake.storage);

  const gpu = part("gpu");
  wakeUp(gpu, wake.gpu);
  attach("gpu", wake.gpu);
  // as ventoinhas giram quando a placa recebe energia e param em seguida (três voltas, então
  // as pás terminam onde começaram)
  spinning = all(gpu, "[data-fan]").map((fan) =>
    fan.animate([{ transform: "rotate(0deg)" }, { transform: "rotate(1080deg)" }], {
      duration: 2800,
      delay: wake.gpu + 60,
      easing: "cubic-bezier(0.45, 0.05, 0.2, 1)",
    }),
  );

  await wait(wake.gpu + 560 + 480 + 120);
  if (id !== run) return;
  delete board.dataset["state"];
  for (const a of running) a.cancel();
  running = [];
  // vivo por uns seis segundos, uma leitura por segundo como no app, e depois para
  pulse(tick, 1000, 6);
}

scene(board, { reset, play: () => void play() });
