/**
 * Sensores: a linha de leitura atravessa a placa (ease-in-out, ela anda na tela) e cada
 * leitura se abre quando a linha passa pela peça dela, do fio para fora. Depois os números
 * oscilam por uns seis segundos, como as leituras do app, e o calor de cada peça segue o
 * número. Então tudo descansa.
 */
import { burst, random, required, scene, wait } from "@/scripts/motion";
import { decimal, integer } from "@/lib/format";

const board = required(document, "[data-sensors]");
const scan = required(board, "[data-scan]");
const reads = [...board.querySelectorAll<HTMLElement>("[data-read]")];

const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
const EASE_IN_OUT = "cubic-bezier(0.77, 0, 0.175, 1)";
const SCAN_MS = 1300;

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

let run = 0;
let running: Animation[] = [];
const pulse = burst();

function heatOf(hook: Hook, value: number): void {
  const level = Math.min(0.4, Math.max(0.08, live[hook].heat(value) * 0.6));
  board
    .querySelector<SVGGElement>(`[data-heat="${hook}"]`)
    ?.style.setProperty("--heat", level.toFixed(2));
}

function reset(): void {
  run++;
  for (const a of running) a.cancel();
  running = [];
  pulse(() => {}, 1000, 0);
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
  await wait(200);
  if (id !== run) return;

  // a linha entra na borda esquerda da placa (22 % do quadro) e sai na direita (78 %)
  const width = board.offsetWidth;
  running.push(
    scan.animate(
      [
        { transform: `translateX(${width * 0.22}px)`, opacity: 0, offset: 0 },
        { opacity: 1, offset: 0.08 },
        { opacity: 1, offset: 0.92 },
        { transform: `translateX(${width * 0.78}px)`, opacity: 0, offset: 1 },
      ],
      { duration: SCAN_MS, easing: EASE_IN_OUT, fill: "both" },
    ),
  );

  // o tempo em que a linha passa por x (em % do quadro), na curva ease-in-out aproximada
  const when = (x: number) => {
    const t = (x / 100 - 0.22) / 0.56;
    return SCAN_MS * (0.25 + 0.5 * Math.min(1, Math.max(0, t)));
  };

  for (const read of reads) {
    const hook = read.dataset["read"];
    if (!isHook(hook)) continue;
    const at = when(Number(read.dataset["x"]));
    const left = read.classList.contains("left");
    const from = left ? "inset(0 0 0 100%)" : "inset(0 100% 0 0)";
    const lead = board.querySelector(`[data-lead="${hook}"]`);
    const heat = board.querySelector(`[data-heat="${hook}"]`);
    const opts = { easing: EASE_OUT, fill: "both" } as const;
    if (lead)
      running.push(
        lead.animate([{ clipPath: from }, { clipPath: "inset(0 0 0 0)" }], {
          ...opts,
          duration: 360,
          delay: at,
        }),
      );
    running.push(
      read.animate([{ clipPath: from }, { clipPath: "inset(0 0 0 0)" }], {
        ...opts,
        duration: 420,
        delay: at + 200,
      }),
    );
    heat?.querySelectorAll(".heat").forEach((rect) => {
      running.push(
        rect.animate([{ opacity: 0 }, { opacity: 0.24 }], { ...opts, duration: 500, delay: at }),
      );
    });
  }

  await wait(SCAN_MS + 700);
  if (id !== run) return;
  delete board.dataset["state"];
  for (const a of running) a.cancel();
  running = [];
  // vivo por uns seis segundos, uma leitura por segundo como no app, e depois para
  pulse(tick, 1000, 6);
}

scene(board, { reset, play: () => void play() });
