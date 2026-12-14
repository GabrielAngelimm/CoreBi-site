/**
 * Sensores: a placa aparece sem as quatro peças que o CoreBi lê, e elas descem para o lugar uma
 * de cada vez, como numa montagem: o processador no soquete, os dois pentes nos slots, o SSD
 * deslizando até o encaixe e a placa de vídeo no slot de cima. Quando cada peça assenta, a
 * leitura dela chega embaixo e o medidor enche até o valor. Depois os números ficam vivos por
 * uns seis segundos, uma leitura por segundo como no app, e o tom de cada peça acompanha o
 * número. Então tudo descansa. A montagem toca uma vez por visita: ao voltar, a placa já está
 * montada e só os números mexem de novo por uns segundos. O HTML já traz o estado final.
 */
import { ARRIVE, burst, required, scene, tween, wait } from "@/scripts/motion";
import { readings } from "@/data/parts";
import { decimal } from "@/lib/format";

const board = required(document, "[data-sensors]");
const model = required<SVGSVGElement>(board, ".model");
const reads = readings.map((spec) => {
  const read = required(board, `[data-read="${spec.hook}"]`);
  return {
    ...spec,
    read,
    number: required(read, "[data-value]"),
    pieces: [...model.querySelectorAll<SVGGElement>(`[data-piece="${spec.hook}"]`)],
  };
});

/** Quanto a tela sobe por milímetro de altura, e para onde anda 1 mm ao longo da placa (em x). */
const RISE = Number(model.dataset["rise"]);
const [ALONG_X = 0, ALONG_Y = 0] = (model.dataset["along"] ?? "").split(" ").map(Number);

/** A placa aparece; as peças começam a descer logo depois. */
const SHOW_MS = 560;
const DROP_AT = 160;
const DROP_MS = 760;
/** A peça assenta quando a descida está quase no fim (a curva desacelera muito no final). */
const LANDS = 0.52;
const READ_MS = 560;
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

type Hook = keyof typeof parts;
let run = 0;
let running: Animation[] = [];
const pulse = burst();
let sample = 0;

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
      { opacity: 1, offset: 0.72 },
      { transform: "translate(0px, 0px)", opacity: 1 },
    ],
    { duration: DROP_MS, delay, easing: ARRIVE, fill: "both" },
  );
}

/** A leitura chega quando a peça assenta: sobe de leve e o medidor enche até o valor. */
function arrive(read: HTMLElement, delay: number): void {
  move(
    read,
    [
      { opacity: 0, transform: "translateY(4px)" },
      { opacity: 1, transform: "none" },
    ],
    { duration: READ_MS, delay, easing: ARRIVE, fill: "both" },
  );
  const level = Number(read.style.getPropertyValue("--level")) || 0;
  move(required(read, ".fill"), [{ transform: "scaleX(0)" }, { transform: `scaleX(${level})` }], {
    duration: FILL_MS,
    delay,
    easing: ARRIVE,
    fill: "both",
  });
}

function reset(): void {
  run++;
  for (const a of running) a.cancel();
  running = [];
  pulse(() => {}, 1000, 0);
  sample = 0;
  delete board.dataset["live"];
  // o tom e os medidores voltam aos valores do HTML, os mesmos em que a cena termina
  for (const piece of model.querySelectorAll<SVGGElement>("[data-piece]"))
    piece.style.removeProperty("--pulse");
  board.dataset["state"] = "start";
}

// Interpole só os números. A barra e a cor fazem a mesma transição em CSS.
function tick(): void {
  const index = sample++ % readings[0].samples.length;
  const id = run;
  for (const { read, number, samples, digits, pieces } of reads) {
    const base = samples.at(-1) ?? samples[0];
    const from = samples.at(index - 1) ?? base;
    const to = samples[index] ?? base;
    if (from === to) continue;
    read.style.setProperty("--level", String(to / 100));
    const intensity = 1 + (to - base) * 0.075;
    for (const piece of pieces) piece.style.setProperty("--pulse", intensity.toFixed(3));
    void tween(560, (p) => {
      if (id !== run) return;
      const text = decimal(from + (to - from) * p, digits);
      if (number.textContent !== text) number.textContent = text;
    });
  }
}

async function play(): Promise<void> {
  reset();
  const id = run;
  // espera a rolagem assentar na seção antes de a placa aparecer
  await wait(160);
  if (id !== run) return;

  move(model, [{ opacity: 0 }, { opacity: 1 }], {
    duration: SHOW_MS,
    easing: ARRIVE,
    fill: "both",
  });
  let end = 0;
  for (const { read, hook, pieces } of reads) {
    const { at, apart } = parts[hook];
    const start = DROP_AT + at;
    pieces.forEach((piece, i) => drop(piece, hook, start + i * apart));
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
  pulse(tick, 1000, readings[0].samples.length);
}

// Observe a própria ilustração. Ao girar o celular, a seção inteira pode ter mais de duas telas.
scene(model, {
  reset,
  play: () => void play(),
  threshold: 0.58,
  // de volta à seção, com a placa já montada: só as leituras ficam vivas de novo
  again: () => {
    if ("live" in board.dataset) pulse(tick, 1000, readings[0].samples.length);
  },
});
