/**
 * Sensores: a placa aparece sem as quatro peças que o CoreBi lê, e elas descem para o lugar uma
 * de cada vez, como numa montagem: o processador no soquete, os dois pentes nos slots, o SSD
 * deslizando até o encaixe e a placa de vídeo no slot de cima. Quando cada peça assenta, a
 * leitura dela chega embaixo e o medidor enche até o valor. Depois os números ficam vivos por
 * uns seis segundos, uma leitura por segundo como no app, e o tom de cada peça acompanha o
 * número. Então tudo descansa. A montagem toca uma vez por visita: ao voltar, a placa já está
 * montada e só os números mexem de novo por uns segundos. O HTML já traz o estado final.
 */
import { burst, random, required, scene, wait } from "@/scripts/motion";
import { decimal, integer } from "@/lib/format";

const board = required(document, "[data-sensors]");
const model = required<SVGSVGElement>(board, ".model");
const reads = [...board.querySelectorAll<HTMLElement>("[data-read]")];

const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";

/** Quanto a tela sobe por milímetro de altura, e para onde anda 1 mm ao longo da placa (em x). */
const RISE = Number(model.dataset["rise"]);
const [ALONG_X = 0, ALONG_Y = 0] = (model.dataset["along"] ?? "").split(" ").map(Number);

/** A placa aparece; as peças começam a descer logo depois. */
const SHOW_MS = 320;
const DROP_AT = 160;
const DROP_MS = 620;
/** A peça assenta quando a descida está quase no fim (a curva desacelera muito no final). */
const LANDS = 0.42;
const READ_MS = 380;
const FILL_MS = 640;

/**
 * Cada peça: de quantos milímetros acima ela desce, quantos ela desliza ao longo da placa (o SSD
 * entra de lado no encaixe) e quando começa, depois que a placa aparece. Os dois pentes descem
 * quase juntos.
 */
const parts = {
  cpu: { lift: 22, slide: 0, at: 0, apart: 0 },
  memory: { lift: 34, slide: 0, at: 190, apart: 70 },
  storage: { lift: 6, slide: 24, at: 380, apart: 0 },
  gpu: { lift: 42, slide: 0, at: 570, apart: 0 },
} as const;

/** Cada leitura: em volta de que valor ela oscila, como escrever o número e a linha de baixo. */
const live = {
  cpu: {
    base: 61,
    spread: 4,
    show: (v: number) => decimal(v),
    sub: () => `${integer(random(4560, 4710))}\u00a0MHz`,
  },
  memory: {
    base: 62,
    spread: 2,
    show: (v: number) => String(Math.round(v)),
    sub: (v: number) => `${decimal((v / 100) * 32)} de 32\u00a0GB`,
  },
  storage: {
    base: 41,
    spread: 1.5,
    show: (v: number) => String(Math.round(v)),
    sub: () => `${decimal(random(0.8, 1.6))}\u00a0GB/s`,
  },
  gpu: {
    base: 54,
    spread: 3,
    show: (v: number) => decimal(v),
    sub: () => `${Math.round(random(76, 88))}\u00a0W`,
  },
} as const;

type Hook = keyof typeof live;
const isHook = (h: string | undefined): h is Hook => !!h && h in live;
const piecesOf = (hook: Hook) => [...model.querySelectorAll<SVGGElement>(`[data-piece="${hook}"]`)];

let run = 0;
let running: Animation[] = [];
const pulse = burst();

function move(el: Element, keyframes: Keyframe[], options: KeyframeAnimationOptions): void {
  running.push(el.animate(keyframes, options));
}

/** Uma peça desce (e desliza) até o lugar, aparecendo no começo da descida. */
function drop(piece: Element, hook: Hook, delay: number): void {
  const { lift, slide } = parts[hook];
  const dx = slide * ALONG_X;
  const dy = slide * ALONG_Y - lift * RISE;
  move(
    piece,
    [
      { transform: `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px)`, opacity: 0 },
      { opacity: 1, offset: 0.3 },
      { transform: "translate(0px, 0px)", opacity: 1 },
    ],
    { duration: DROP_MS, delay, easing: EASE_OUT, fill: "both" },
  );
}

/** A leitura chega quando a peça assenta: sobe de leve e o medidor enche até o valor. */
function arrive(read: HTMLElement, delay: number): void {
  move(
    read,
    [
      { opacity: 0, transform: "translateY(6px)" },
      { opacity: 1, transform: "none" },
    ],
    { duration: READ_MS, delay, easing: EASE_OUT, fill: "both" },
  );
  const level = Number(read.style.getPropertyValue("--level")) || 0;
  move(required(read, ".fill"), [{ transform: "scaleX(0)" }, { transform: `scaleX(${level})` }], {
    duration: FILL_MS,
    delay,
    easing: EASE_OUT,
    fill: "both",
  });
}

/** O tom da peça segue o número, de leve: um pouco mais forte quando ele sobe. */
function heatOf(hook: Hook, value: number): void {
  const spec = live[hook];
  const base = hook === "gpu" ? 0.16 : 0.34;
  const level = base * (1 + ((value - spec.base) / spec.spread) * 0.18);
  for (const piece of piecesOf(hook)) piece.style.setProperty("--heat", level.toFixed(3));
}

function reset(): void {
  run++;
  for (const a of running) a.cancel();
  running = [];
  pulse(() => {}, 1000, 0);
  delete board.dataset["live"];
  // o tom e os medidores voltam aos valores do HTML, os mesmos em que a cena termina
  for (const piece of model.querySelectorAll<SVGGElement>("[data-piece]"))
    piece.style.removeProperty("--heat");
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
    read.style.setProperty("--level", (value / 100).toFixed(3));
    heatOf(hook, value);
  }
}

async function play(): Promise<void> {
  reset();
  const id = run;
  // espera a rolagem assentar na seção antes de a placa aparecer
  await wait(260);
  if (id !== run) return;

  move(model, [{ opacity: 0 }, { opacity: 1 }], {
    duration: SHOW_MS,
    easing: EASE_OUT,
    fill: "both",
  });
  let end = 0;
  for (const read of reads) {
    const hook = read.dataset["read"];
    if (!isHook(hook)) continue;
    const { at, apart } = parts[hook];
    const start = DROP_AT + at;
    piecesOf(hook).forEach((piece, i) => drop(piece, hook, start + i * apart));
    const lands = start + DROP_MS * LANDS;
    arrive(read, lands);
    end = Math.max(end, start + DROP_MS, lands + FILL_MS);
  }

  await wait(end + 40);
  if (id !== run) return;
  // tudo chegou aos valores do HTML: o estado final assume sem nenhum salto
  delete board.dataset["state"];
  for (const a of running) a.cancel();
  running = [];
  // só agora o tom e os medidores ganham transição, para acompanhar os números
  requestAnimationFrame(() => {
    if (id === run) board.dataset["live"] = "";
  });
  // vivo por uns seis segundos, uma leitura por segundo como no app, e depois para
  pulse(tick, 1000, 6);
}

// no celular a placa vem antes das leituras e a seção é mais alta que a tela: a cena espera a
// placa estar quase toda à vista
const phone = matchMedia("(max-width: 639px)").matches;

scene(phone ? model : board, {
  reset,
  play: () => void play(),
  ...(phone ? { threshold: 0.7 } : {}),
  // de volta à seção, com a placa já montada: só as leituras ficam vivas de novo
  again: () => {
    if ("live" in board.dataset) pulse(tick, 1000, 6);
  },
});
