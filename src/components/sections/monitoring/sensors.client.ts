/**
 * Sensores: o raio-x. A linha de leitura atravessa a placa (ease-in-out, ela anda na tela) e
 * revela o detalhe atrás dela, preso à mesma curva. Quando a linha chega ao ponto de uma peça,
 * a peça esquenta, o fio corre até a margem e a leitura se abre a partir do fio. Depois os
 * números oscilam por uns seis segundos, como as leituras do app, e o calor de cada peça segue
 * o número. Então tudo descansa.
 */
import { burst, random, required, scene, wait } from "@/scripts/motion";
import { decimal, integer } from "@/lib/format";

const board = required(document, "[data-sensors]");
const frame = required(board, ".frame");
const scan = required(board, "[data-scan]");
const xray = required(board, "[data-xray]");
const reads = [...board.querySelectorAll<HTMLElement>("[data-read]")];
const narrow = matchMedia("(max-width: 720px)");

const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
const EASE_IN_OUT = "cubic-bezier(0.77, 0, 0.175, 1)";
const SCAN_MS = 1700;
// a placa vai de 22 % a 78 % do quadro: é por aí que a linha passa
const FROM = 170 / 760;
const TO = 590 / 760;

/** A mesma curva da linha, para saber em que momento ela passa por cada peça. */
function bezier(x1: number, y1: number, x2: number, y2: number) {
  const at = (a: number, b: number, s: number) =>
    3 * a * s * (1 - s) ** 2 + 3 * b * s * s * (1 - s) + s ** 3;
  // o tempo (0 a 1) em que a curva chega ao progresso `y`
  return (y: number): number => {
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 30; i++) {
      const s = (lo + hi) / 2;
      if (at(y1, y2, s) < y) lo = s;
      else hi = s;
    }
    return at(x1, x2, (lo + hi) / 2);
  };
}
const timeAt = bezier(0.77, 0, 0.175, 1);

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
  await wait(240);
  if (id !== run) return;

  const pass = { duration: SCAN_MS, easing: EASE_IN_OUT, fill: "both" } as const;
  const width = frame.offsetWidth;
  // a linha anda e o detalhe se revela atrás dela, na mesma curva: os dois andam juntos
  running.push(
    scan.animate(
      [
        { transform: `translateX(${width * FROM}px)`, opacity: 0, offset: 0 },
        { opacity: 1, offset: 0.06 },
        { opacity: 1, offset: 0.94 },
        { transform: `translateX(${width * TO}px)`, opacity: 0, offset: 1 },
      ],
      pass,
    ),
    xray.animate(
      [
        { clipPath: `inset(0 ${(1 - FROM) * 100}% 0 0)` },
        { clipPath: `inset(0 ${(1 - TO) * 100}% 0 0)` },
      ],
      pass,
    ),
  );

  const opts = { easing: EASE_OUT, fill: "both" } as const;
  for (const read of reads) {
    const hook = read.dataset["read"];
    if (!isHook(hook)) continue;
    // quando a linha chega ao ponto da peça
    const x = Number(read.dataset["x"]) / 100;
    const at = SCAN_MS * timeAt(Math.min(1, Math.max(0, (x - FROM) / (TO - FROM))));
    const left = read.classList.contains("left");
    const out = left ? "inset(0 0 0 100%)" : "inset(0 100% 0 0)";
    // o texto abre sempre no sentido da leitura, depois que o fio chega à margem
    // (o nome fica acima da caixa, em cima do fio: o recorte sobe para incluí-lo)
    const open = "inset(-48px 100% 0 0)";
    const lead = board.querySelector(`[data-lead="${hook}"]`);
    const heat = board.querySelector(`[data-heat="${hook}"]`);

    heat?.querySelectorAll(".heat").forEach((rect) => {
      running.push(
        rect.animate([{ opacity: 0 }, { opacity: 0.24 }], { ...opts, duration: 600, delay: at }),
      );
    });
    if (lead)
      running.push(
        lead.animate([{ clipPath: out }, { clipPath: "inset(0 0 0 0)" }], {
          duration: 520,
          delay: at + 60,
          easing: EASE_IN_OUT,
          fill: "both",
        }),
      );
    running.push(
      read.animate([{ clipPath: open }, { clipPath: "inset(-48px 0 0 0)" }], {
        ...opts,
        duration: 480,
        delay: at + (narrow.matches ? 120 : left ? 520 : 380),
      }),
    );
  }

  await wait(SCAN_MS + 1100);
  if (id !== run) return;
  delete board.dataset["state"];
  for (const a of running) a.cancel();
  running = [];
  // vivo por uns seis segundos, uma leitura por segundo como no app, e depois para
  pulse(tick, 1000, 6);
}

scene(board, { reset, play: () => void play() });
