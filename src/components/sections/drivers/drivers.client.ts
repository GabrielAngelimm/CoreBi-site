/**
 * Drivers, em uns quatro segundos:
 * 1. nvidia.com: o fio embaixo da versão enche (o download) e some; a versão gira para a nova
 *    como um hodômetro, um algarismo um tico depois do outro, e ganha a cor de pronto.
 * 2. Windows Update, no mesmo padrão: a linha de estado procura; quando a placa de vídeo está
 *    pousando, ele acha os três drivers, que aparecem com a versão instalada. Um depois do outro,
 *    cada um baixa no seu fio e a versão gira para a nova, com a mesma cor de pronto. A linha
 *    termina dizendo de onde eles vêm.
 * Cada algarismo que muda sobe pela fita até o novo, passando pelos do meio (o 9 vira 1 passando
 * pelo 0). Os que não mudam ficam parados. As fitas e as frases andam só com transform e
 * opacity (a frase que troca desfoca 2 px); a cor de pronto é uma transição de cor no CSS.
 */
import { required, scene, tween, wait } from "@/scripts/motion";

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
/** Começa e termina sem tranco: o fio do download. */
const inOutSine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;
const IN_OUT_SINE = "cubic-bezier(0.37, 0, 0.63, 1)";
/** O download de cada driver do Windows Update, e o intervalo entre um e o próximo. */
const ROW_LOAD_MS = 560;
const ROW_GAP = 200;

/** O giro da versão grande e o das linhas do Windows Update: mesma curva, escalas diferentes. */
const BIG = { ms: 640, perStep: 90, stagger: 60 };
const ROW = { ms: 520, perStep: 60, stagger: 40 };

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

/** Gira as fitas da versão até a nova, da esquerda para a direita; resolve quando todas param. */
function spin(ver: HTMLElement, t: typeof BIG): Promise<void> {
  ver.classList.remove("old");
  const moves: Animation[] = [];
  for (const strip of strips(ver)) {
    const steps = strip.children.length - 1;
    if (steps < 1) continue;
    moves.push(
      strip.animate(
        [
          { transform: "translateY(0)" },
          { transform: `translateY(${(-steps * CELL).toFixed(2)}em)` },
        ],
        {
          duration: t.ms + t.perStep * (steps - 1),
          delay: moves.length * t.stagger,
          easing: ROLL,
          fill: "forwards",
        },
      ),
    );
  }
  running.push(...moves);
  return Promise.all(moves.map((m) => m.finished)).then(
    () => undefined,
    () => undefined,
  );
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
    r.wire.style.opacity = "";
    r.fill.style.transform = "scaleX(0)";
  }
  wire.style.opacity = "";
  wireFill.style.transform = "scaleX(0)";
  sayNow(status.searching);
}

async function play(): Promise<void> {
  reset();
  const id = run;
  await wait(300);
  if (id !== run) return;
  feed.dataset["state"] = "run";

  // 1. o download: o fio aparece e enche
  running.push(wire.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, fill: "forwards" }));
  await tween(
    950,
    (p) => {
      if (id === run) wireFill.style.transform = `scaleX(${p.toFixed(4)})`;
    },
    inOutSine,
  );
  if (id !== run) return;

  // baixou: o fio some e a versão gira para a nova, ganhando a cor de pronto
  running.push(
    wire.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 240,
      easing: EASE_OUT,
      fill: "forwards",
    }),
  );
  const gpuDone = spin(big, BIG);

  // 2. o Windows Update acha os drivers enquanto a versão grande ainda pousa
  await wait(560);
  if (id !== run) return;
  say(status.found);
  rows.forEach((r, i) => {
    r.row.classList.add("found");
    running.push(
      r.row.animate(
        [
          { opacity: 0, transform: "translateY(6px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 440, delay: i * 70, easing: EASE_OUT, fill: "backwards" },
      ),
    );
  });

  // cada driver instala como a placa de vídeo: o fio enche, some, e a versão gira para a nova
  await wait(420);
  if (id !== run) return;
  await Promise.all(
    rows.map(async (r, i) => {
      await wait(i * ROW_GAP);
      if (id !== run) return;
      running.push(
        r.wire.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, fill: "forwards" }),
      );
      const load = r.fill.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], {
        duration: ROW_LOAD_MS,
        easing: IN_OUT_SINE,
        fill: "forwards",
      });
      running.push(load);
      await load.finished.catch(() => undefined);
      if (id !== run) return;
      running.push(
        r.wire.animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: 240,
          easing: EASE_OUT,
          fill: "forwards",
        }),
      );
      await spin(r.ver, ROW);
    }),
  );
  await gpuDone;
  if (id !== run) return;

  // pronto: a linha diz de onde eles vêm, e a cena fica igual ao HTML
  say(status.done);
  await wait(520);
  if (id !== run) return;
  settle(big);
  for (const r of rows) settle(r.ver);
  for (const a of running) a.cancel();
  running = [];
  sayNow(status.done);
  wire.style.opacity = "";
  wireFill.style.transform = "";
  for (const r of rows) {
    r.wire.style.opacity = "";
    r.fill.style.transform = "";
  }
  delete feed.dataset["state"];
}

scene(feed, { reset, play: () => void play() });
