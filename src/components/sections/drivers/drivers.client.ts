/**
 * Drivers, em uns três segundos, numa linha do tempo só, montada de uma vez:
 * 1. nvidia.com: o fio do download entra embaixo da versão, desenhando-se da esquerda, enche e
 *    sai pela direita, como se o driver passasse para a versão; ela gira para a nova como um
 *    hodômetro, um algarismo um tico depois do outro, e ganha a cor de pronto.
 * 2. Windows Update, no mesmo padrão: a linha de estado procura; quando a placa de vídeo está
 *    pousando, ele acha os três drivers, que aparecem com a versão instalada. Um logo depois do
 *    outro, cada um baixa no seu fio, do mesmo jeito, e a versão gira para a nova, com a mesma cor
 *    de pronto. A linha termina dizendo o que veio de onde, como a da placa de vídeo.
 * Cada algarismo que muda sobe pela fita até o novo, passando pelos do meio (o 9 vira 1 passando
 * pelo 0). Os que não mudam ficam parados. As fitas e as frases andam só com transform e
 * opacity (a frase que troca desfoca 2 px), o fio com um recorte; a cor de pronto é uma transição
 * de cor no CSS.
 */
import { required, scene, wait } from "@/scripts/motion";

const feed = required(document, "[data-drivers]");
const big = required(feed, ".big[data-ver]");
const wire = required(feed, "[data-wire]");
const wireFill = required(feed, "[data-wire-fill]");
const wu = required(feed, "[data-wu]");
const rows = [...feed.querySelectorAll<HTMLElement>("[data-row]")].map((row) => ({
  row,
  ver: required(row, "[data-ver]"),
  wire: required(row, "[data-wire]"),
  fill: required(row, "[data-wire-fill]"),
}));
const status = JSON.parse(feed.dataset["status"] ?? "{}") as Record<
  "searching" | "found" | "done",
  string
>;

/** A altura de cada janela da fita, em em; é o --cell de Version.astro. */
const CELL = 1.2;
/**
 * --ease-in-out: a fita anda de um lugar para outro na tela. Parte macia, passa ligeira pelos
 * algarismos do meio e pousa certinho na linha, sem ficar uma cauda torta no fim.
 */
const ROLL = "cubic-bezier(0.77, 0, 0.175, 1)";
const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
const EASE_IN_OUT = "cubic-bezier(0.65, 0, 0.35, 1)";
/** Começa e termina sem tranco: o fio enchendo. */
const IN_OUT_SINE = "cubic-bezier(0.37, 0, 0.63, 1)";

/**
 * O fio de um download: entra desenhando-se da esquerda, enche (`load`) e sai pela direita,
 * recolhendo-se atrás do que encheu. A versão começa a girar quando ele começa a sair.
 */
const WIRE = { in: 260, fillAfter: 40, out: 360 };
const BIG_LOAD = 720;
const ROW_LOAD = 440;
/** Quando o Windows Update acha os drivers, depois de a versão grande começar a girar; e o
 * intervalo entre um driver e o próximo. */
const FOUND_AFTER = 360;
const ROWS_AFTER = 260;
const ROW_GAP = 140;

/** O giro da versão grande e o das linhas do Windows Update: mesma curva, escalas diferentes. */
const BIG = { ms: 600, perStep: 80, stagger: 50 };
const ROW = { ms: 480, perStep: 55, stagger: 35 };

let run = 0;
let running: Animation[] = [];

/** Os algarismos de `a` até `b`, sempre subindo: 9 → 1 passa pelo 0, como num hodômetro. */
function path(a: string, b: string): string[] {
  if (a === b) return [b];
  if (!/^\d$/.test(a) || !/^\d$/.test(b)) return [a, b];
  const out = [a];
  let d = Number(a);
  while (String(d) !== b) {
    d = (d + 1) % 10;
    out.push(String(d));
  }
  return out;
}

function strips(ver: HTMLElement): HTMLElement[] {
  return [...ver.querySelectorAll<HTMLElement>(".strip")];
}

/**
 * Monta as fitas na versão instalada. A célula é clonada da que veio no HTML, para levar junto
 * o atributo dos estilos do componente.
 */
function arm(ver: HTMLElement): void {
  const from = ver.dataset["from"] ?? "";
  const to = ver.dataset["to"] ?? "";
  strips(ver).forEach((strip, i) => {
    for (const a of strip.getAnimations()) a.cancel();
    const proto = strip.firstElementChild;
    if (!proto) return;
    strip.replaceChildren(
      ...path(from[i] ?? "", to[i] ?? "").map((ch) => {
        const cell = proto.cloneNode() as HTMLElement;
        cell.textContent = ch;
        return cell;
      }),
    );
  });
  ver.classList.add("old");
}

/** Volta a versão ao que o HTML traz: só a nova, uma célula por caractere, sem animação. */
function settle(ver: HTMLElement): void {
  const to = ver.dataset["to"] ?? "";
  strips(ver).forEach((strip, i) => {
    for (const a of strip.getAnimations()) a.cancel();
    const cells = [...strip.children];
    const last = cells.at(-1);
    if (last) {
      last.textContent = to[i] ?? "";
      strip.replaceChildren(last);
    }
  });
  ver.classList.remove("old");
}

/** Faz `then` no instante `at` da cena, se ela ainda for a mesma. */
function later(id: number, at: number, then: () => void): void {
  void wait(at).then(() => {
    if (id === run) then();
  });
}

/**
 * Gira as fitas da versão até a nova, da esquerda para a direita, a partir do instante `at`; a
 * cor de pronto vem junto. Diz quando a última fita para.
 */
function spin(id: number, ver: HTMLElement, t: typeof BIG, at: number): number {
  later(id, at, () => ver.classList.remove("old"));
  let end = at;
  let moving = 0;
  for (const strip of strips(ver)) {
    const steps = strip.children.length - 1;
    if (steps < 1) continue;
    const duration = t.ms + t.perStep * (steps - 1);
    const delay = at + moving++ * t.stagger;
    running.push(
      strip.animate(
        [
          { transform: "translateY(0)" },
          { transform: `translateY(${(-steps * CELL).toFixed(2)}em)` },
        ],
        { duration, delay, easing: ROLL, fill: "forwards" },
      ),
    );
    end = Math.max(end, delay + duration);
  }
  return end;
}

/**
 * Um download a partir do instante `at`: o fio entra desenhando-se da esquerda, enche e sai pela
 * direita, recolhendo-se atrás do que encheu. Diz quando ele acaba de encher.
 */
function download(track: HTMLElement, fill: HTMLElement, at: number, load: number): number {
  running.push(
    track.animate(
      [
        { opacity: 0, clipPath: "inset(0 100% 0 0)" },
        { opacity: 1, clipPath: "inset(0 0% 0 0)" },
      ],
      { duration: WIRE.in, delay: at, easing: EASE_OUT, fill: "both" },
    ),
  );
  const full = at + WIRE.fillAfter + load;
  running.push(
    fill.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], {
      duration: load,
      delay: at + WIRE.fillAfter,
      easing: IN_OUT_SINE,
      fill: "both",
    }),
  );
  running.push(
    track.animate([{ clipPath: "inset(0 0 0 0%)" }, { clipPath: "inset(0 0 0 100%)" }], {
      duration: WIRE.out,
      delay: full,
      easing: EASE_IN_OUT,
      fill: "forwards",
    }),
  );
  return full;
}

/**
 * Troca a frase da linha de estado: a velha sobe e some, a nova vem de baixo, um tico depois.
 * A saída parte de onde a velha estiver, então trocas seguidas não dão pulo.
 */
function say(text: string): void {
  const old = wu.lastElementChild as HTMLElement | null;
  const next = document.createElement("span");
  next.textContent = text;
  wu.append(next);
  running.push(
    next.animate(
      [
        { opacity: 0, transform: "translateY(45%)", filter: "blur(2px)" },
        { opacity: 1, transform: "none", filter: "none" },
      ],
      { duration: 420, delay: old ? 90 : 0, easing: EASE_OUT, fill: "backwards" },
    ),
  );
  if (!old) return;
  const out = old.animate([{ opacity: 0, transform: "translateY(-45%)", filter: "blur(2px)" }], {
    duration: 220,
    easing: EASE_OUT,
    fill: "forwards",
  });
  out.finished.then(
    () => old.remove(),
    () => old.remove(),
  );
}

/** Deixa a linha de estado com uma frase só, sem animar. */
function sayNow(text: string): void {
  const span = document.createElement("span");
  span.textContent = text;
  wu.replaceChildren(span);
}

function reset(): void {
  run++;
  for (const a of running) a.cancel();
  running = [];
  feed.dataset["state"] = "start";
  arm(big);
  for (const r of rows) {
    arm(r.ver);
    r.row.classList.remove("found");
  }
  sayNow(status.searching);
}

async function play(): Promise<void> {
  reset();
  const id = run;
  await wait(260);
  if (id !== run) return;
  feed.dataset["state"] = "run";

  // 1. a placa de vídeo: o download, e a versão gira enquanto o fio sai
  const gpuLoaded = download(wire, wireFill, 0, BIG_LOAD);
  let end = spin(id, big, BIG, gpuLoaded + 20);

  // 2. o Windows Update acha os três enquanto a versão grande ainda pousa; cada um baixa e gira
  // do mesmo jeito, um logo depois do outro
  const found = gpuLoaded + FOUND_AFTER;
  rows.forEach((r, i) => {
    running.push(
      r.row.animate(
        [
          { opacity: 0, transform: "translateY(6px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 400, delay: found + i * 60, easing: EASE_OUT, fill: "both" },
      ),
    );
    const loaded = download(r.wire, r.fill, found + ROWS_AFTER + i * ROW_GAP, ROW_LOAD);
    end = Math.max(end, spin(id, r.ver, ROW, loaded + 20));
  });
  later(id, found, () => {
    say(status.found);
    for (const r of rows) r.row.classList.add("found");
  });

  // pronto: a linha diz o que veio de onde, e a cena fica igual ao HTML
  await wait(end + 40);
  if (id !== run) return;
  say(status.done);
  await wait(420);
  if (id !== run) return;
  settle(big);
  for (const r of rows) settle(r.ver);
  for (const a of running) a.cancel();
  running = [];
  sayNow(status.done);
  delete feed.dataset["state"];
}

scene(feed, { reset, play: () => void play() });
