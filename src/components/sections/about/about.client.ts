/**
 * Sobre: seis janelas espalhadas pela mesa viram as seções do CoreBi, sem nunca passar uma por
 * cima da outra.
 *
 * Elas começam soltas, cada uma no seu canto e meio torta. Cada uma se endireita e recolhe até a
 * barra de título, que é o próprio item do menu (mesmo ponto, mesmo nome, mesmo tamanho); o que
 * ela mostrava some junto. Aí as barras vão para o menu: as da esquerda
 * descem direto para os itens 1, 3 e 5, as da direita descem até a altura dos itens 2, 4 e 6 e
 * deslizam para dentro, cada uma na fresta que sobrou para ela. A janela do CoreBi se forma
 * atrás, e cada linha da visão geral se abre quando o seu item chega.
 *
 * A barra de título de cada janela é o próprio item do menu, no mesmo tamanho: ela voa sem
 * mudar de escala e, ao pousar, o fundo dela já sumiu, então a troca pelo item não se vê. Os
 * números da visão geral só esmaecem para dentro, sem andar.
 *
 * Tudo é medido no estado final, então cada pouso cai no pixel. E ninguém se cruza:
 * - na mesa, as janelas já estão de cima para baixo na ordem do menu, e cada uma recolhe dentro
 *   do próprio espaço;
 * - na descida, todas andam juntas e com a mesma curva, então essa ordem nunca muda, e as
 *   barras da esquerda e da direita ficam cada uma no seu lado;
 * - as da direita só entram no menu quando já estão na altura do seu item.
 */
import { required, scene, tween, wait } from "@/scripts/motion";

type Box = { x: number; y: number; w: number; h: number };
type Point = { x: number; y: number };
/** a barra recolhida: o centro dela no quadro e a escala */
type Chip = Point & { s: number };

const desk = required(document, "[data-about]");
const app = required(desk, "[data-app]");
const wins = [...desk.querySelectorAll<HTMLElement>("[data-win]")];
const rows = [...desk.querySelectorAll<HTMLElement>("[data-row]")];
const lines = [...desk.querySelectorAll<HTMLElement>("[data-line]")];
// "Visão geral", no menu e no painel
const heads = [...desk.querySelectorAll<HTMLElement>("[data-head]")];

/** Curva cúbica igual à do CSS, para montar caminhos com uma curva em cada eixo. */
function bezier(x1: number, y1: number, x2: number, y2: number): (x: number) => number {
  const at = (t: number, a: number, b: number) =>
    3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0;
    let hi = 1;
    let t = x;
    for (let i = 0; i < 24; i++) {
      const v = at(t, x1, x2);
      if (Math.abs(v - x) < 1e-5) break;
      if (v < x) lo = t;
      else hi = t;
      t = (lo + hi) / 2;
    }
    return at(t, y1, y2);
  };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const mix = (a: number, b: number, p: number) => a + (b - a) * p;
/** quanto de um trecho que começa em `at` e dura `ms` já passou, de 0 a 1 */
const part = (time: number, at: number, ms: number) => clamp((time - at) / ms, 0, 1);

const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
const EASE_MOVE = "cubic-bezier(0.65, 0, 0.35, 1)";
const FADE = "cubic-bezier(0.4, 0, 0.2, 1)";
// andar: sai devagar, anda no meio e pousa macio
const moving = bezier(0.65, 0, 0.35, 1);

// a mesa fica um instante parada, para ler os seis programas; depois cada janela faz o mesmo
// caminho, uma logo depois da outra, na ordem do menu, como uma onda
const HOLD = 420;
const WAVE = 50;
// endireita e recolhe até a barra
const FOLD_MS = 600;
// e anda, quando já é quase só a barra
const SPREAD_AFTER = FOLD_MS - 140;
const SPREAD_MS = 900;
// a barra da direita começa a entrar no menu antes de a descida acabar, devagar: quando ela
// chega à coluna do menu, já está na altura do seu item
const SLIDE_AFTER = SPREAD_MS - 360;
const SLIDE_MS = 860;
// a janela do CoreBi se forma atrás quando as barras já saíram da mesa, e o título da visão
// geral aparece quando elas já desceram abaixo dele
const APP_AT = HOLD + SPREAD_AFTER + SPREAD_MS * 0.38;
const APP_MS = 560;
const HEAD_AT = HOLD + SPREAD_AFTER + SPREAD_MS * 0.85;
const HEAD_MS = 420;
// pousando: o fundo da barra se apaga enquanto ela freia, e o item do menu fica no lugar dela
const SETTLE_BEFORE = 200;
const SETTLE_MS = 380;
// e a linha da visão geral se abre a partir do menu, com o número esmaecendo no fim dela
const LINE_MS = 560;
const VALUE_MS = 440;

let run = 0;
let running: Animation[] = [];

const num = (value: string) => Number.parseFloat(value) || 0;

function clear(): void {
  for (const a of running) a.cancel();
  running = [];
}

function reset(): void {
  run++;
  clear();
  desk.dataset["state"] = "pile";
}

function move(el: Element, keyframes: Keyframe[], options: KeyframeAnimationOptions): void {
  running.push(el.animate(keyframes, options));
}

// troca quem aparece num instante e deixa assim
function turn(el: Element, visibility: "visible" | "hidden", at: number): void {
  move(el, [{ visibility }, { visibility }], { duration: 1, delay: at, fill: "forwards" });
}

/** Quadros-chave tirados de uma função do tempo, em passos curtos demais para se notar. */
function sample(steps: number, frame: (t: number) => Keyframe): Keyframe[] {
  return Array.from({ length: steps + 1 }, (_, n) => ({ ...frame(n / steps), offset: n / steps }));
}

type Flight = {
  win: HTMLElement;
  row: HTMLElement;
  line: HTMLElement;
  value: HTMLElement | null;
  /** coluna da direita: desce até a altura do item e só depois entra no menu */
  right: boolean;
  /** quando ela recolhe, anda e (na coluna da direita) entra no menu */
  foldAt: number;
  spreadAt: number;
  slideAt: number;
  /** a janela no quadro, sem nenhuma transformação, e a altura da barra de título */
  box: Box;
  barH: number;
  /** a barra recolhida: largura na escala da janela, e a escala em que ela vira o item */
  chipW: number;
  s: number;
  /** o centro da barra recolhida, no lugar da janela, e o centro do item */
  from: Point;
  to: Point;
  clipFrom: string;
  clipTo: string;
  /** a inclinação na mesa, em graus */
  tilt: number;
};

/** Onde está a barra de uma janela num instante: a da esquerda vai direto para o item; a da
 * direita primeiro desce até a altura dele e depois entra, crescendo até o tamanho do item. */
function chipAt(f: Flight, time: number): Chip {
  const down = moving(part(time, f.spreadAt, SPREAD_MS));
  const across = f.right ? moving(part(time, f.slideAt, SLIDE_MS)) : down;
  return {
    x: mix(f.from.x, f.to.x, across),
    y: mix(f.from.y, f.to.y, down),
    s: mix(1, f.s, across),
  };
}

/**
 * Mede uma janela e o seu destino. Roda com a cena no estado final (sem a mesa), quando nada
 * está transformado nem inclinado.
 */
function measure(win: HTMLElement, i: number, deskBox: DOMRect, zoom: number): Flight | null {
  const row = rows[i];
  const line = lines[i];
  const bar = win.querySelector<HTMLElement>("[data-bar]");
  const chrome = win.querySelector<HTMLElement>("[data-chrome]");
  if (!row || !line || !bar || !chrome) return null;

  const inDesk = (r: DOMRect): Box => ({
    x: (r.left - deskBox.left) / zoom,
    y: (r.top - deskBox.top) / zoom,
    w: r.width / zoom,
    h: r.height / zoom,
  });

  const box = inDesk(win.getBoundingClientRect());
  const barH = inDesk(bar.getBoundingClientRect()).h;
  const target = inDesk(row.getBoundingClientRect());
  const s = target.h / barH;
  const chipW = target.w / s;
  const rMd = num(getComputedStyle(chrome).borderTopLeftRadius);
  const rSm = num(getComputedStyle(row).borderTopLeftRadius);
  const right = box.x > target.x + target.w;
  const foldAt = HOLD + i * WAVE;
  const spreadAt = foldAt + SPREAD_AFTER;

  return {
    win,
    row,
    line,
    value: line.querySelector<HTMLElement>("[data-value]"),
    right,
    foldAt,
    spreadAt,
    slideAt: spreadAt + SLIDE_AFTER,
    box,
    barH,
    chipW,
    s,
    from: { x: box.x + chipW / 2, y: box.y + barH / 2 },
    to: { x: target.x + target.w / 2, y: target.y + target.h / 2 },
    clipFrom: `inset(0px 0px 0px 0px round ${rMd}px)`,
    clipTo: `inset(0px ${Math.max(0, box.w - chipW)}px ${Math.max(0, box.h - barH)}px 0px round ${rSm / s}px)`,
    tilt: num(win.style.getPropertyValue("--tilt")),
  };
}

/** Monta a viagem de uma janela e diz quando ela termina. */
function fly(f: Flight): number {
  const { win, row, line, value } = f;
  const tilt = win.querySelector("[data-tilt]");
  const face = win.querySelector("[data-face]");
  const chrome = win.querySelector("[data-chrome]");
  const body = win.querySelector("[data-body]");
  const controls = win.querySelector(".ctl");
  const land = f.right ? f.slideAt + SLIDE_MS : f.spreadAt + SPREAD_MS;

  // 1. endireita e recolhe no lugar: a borda, a sombra, os botões e o conteúdo somem, e o
  // recorte se fecha até a barra de título, com o raio do item
  if (tilt)
    move(tilt, [{ rotate: `${f.tilt}deg` }, { rotate: "0deg" }], {
      duration: FOLD_MS,
      delay: f.foldAt,
      easing: EASE_MOVE,
      fill: "both",
    });
  if (face)
    move(face, [{ clipPath: f.clipFrom }, { clipPath: f.clipTo }], {
      duration: FOLD_MS,
      delay: f.foldAt,
      easing: EASE_MOVE,
      fill: "both",
    });
  if (body)
    move(body, [{ opacity: 1 }, { opacity: 0 }], {
      duration: FOLD_MS * 0.6,
      delay: f.foldAt,
      easing: FADE,
      fill: "both",
    });
  if (chrome)
    move(chrome, [{ opacity: 1 }, { opacity: 0 }], {
      duration: FOLD_MS * 0.55,
      delay: f.foldAt,
      easing: FADE,
      fill: "both",
    });
  if (controls)
    move(controls, [{ opacity: 1 }, { opacity: 0 }], {
      duration: FOLD_MS * 0.35,
      delay: f.foldAt,
      easing: FADE,
      fill: "both",
    });

  // 2. a barra anda até o item
  move(
    win,
    sample(64, (t) => {
      const c = chipAt(f, mix(f.spreadAt, land, t));
      const x = c.x - (c.s * f.chipW) / 2 - f.box.x;
      const y = c.y - (c.s * f.barH) / 2 - f.box.y;
      return { translate: `${x}px ${y}px`, scale: String(c.s) };
    }),
    { duration: land - f.spreadAt, delay: f.spreadAt, fill: "both" },
  );

  // 3. pousando: o fundo da barra se apaga enquanto ela freia. Quando ela para, já é só o ponto
  // e o nome, iguais aos do item, no mesmo lugar e no mesmo tamanho: a troca pelo item do menu
  // acontece de uma vez, sem as duas versões do texto uma sobre a outra
  if (face)
    move(face, [{ backgroundColor: "transparent" }], {
      duration: SETTLE_MS,
      delay: land - SETTLE_BEFORE,
      easing: FADE,
      fill: "forwards",
    });
  const swap = land - SETTLE_BEFORE + SETTLE_MS + 20;
  turn(row, "visible", swap);
  turn(win, "hidden", swap);

  // 4. a linha da visão geral se abre a partir do menu, e o número esmaece no fim dela, parado
  const lineAt = land + 40;
  move(line, [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)" }], {
    duration: LINE_MS,
    delay: lineAt,
    easing: EASE_OUT,
    fill: "both",
  });
  const valueAt = lineAt + LINE_MS * 0.3;
  if (value)
    move(value, [{ opacity: 0 }, { opacity: 1 }], {
      duration: VALUE_MS,
      delay: valueAt,
      easing: FADE,
      fill: "both",
    });

  return Math.max(swap, lineAt + LINE_MS, valueAt + VALUE_MS);
}

async function play(): Promise<void> {
  reset();
  const id = run;
  await document.fonts.ready;
  if (id !== run) return;

  // mede no estado final e volta para a mesa no mesmo instante, antes de qualquer quadro
  delete desk.dataset["state"];
  const deskBox = desk.getBoundingClientRect();
  const zoom = deskBox.width / num(getComputedStyle(desk).width) || 1;
  const flights = wins.map((win, i) => measure(win, i, deskBox, zoom));
  desk.dataset["state"] = "pile";

  // a janela do CoreBi se forma atrás das barras; o título da visão geral (no menu e no painel)
  // espera as primeiras barras descerem abaixo dele
  move(app, [{ opacity: 0 }, { opacity: 1 }], {
    duration: APP_MS,
    delay: APP_AT,
    easing: FADE,
    fill: "both",
  });
  for (const head of heads)
    move(head, [{ opacity: 0 }, { opacity: 1 }], {
      duration: HEAD_MS,
      delay: HEAD_AT,
      easing: FADE,
      fill: "backwards",
    });
  let end = 0;
  for (const f of flights) if (f) end = Math.max(end, fly(f));

  await wait(end + 80);
  if (id !== run) return;
  // tudo no lugar: as animações dão lugar ao HTML, que já é esse estado
  delete desk.dataset["state"];
  clear();
}

scene(desk, { reset, play: () => void play() });

/*
 * No celular a mesa não aparece: a janela do CoreBi vem numa coluna só, e cada programa chega
 * na sua linha, um logo depois do outro, de cima para baixo.
 */
const phone = document.querySelector<HTMLElement>("[data-about-phone]");
if (phone) {
  const items = [...phone.querySelectorAll<HTMLElement>("[data-item]")];
  let arrivals: Animation[] = [];
  scene(phone, {
    reset: () => {
      for (const a of arrivals) a.cancel();
      arrivals = [];
      phone.dataset["state"] = "start";
    },
    play: () => {
      delete phone.dataset["state"];
      arrivals = items.map((item, i) =>
        item.animate(
          [
            { opacity: 0, transform: "translateY(8px)" },
            { opacity: 1, transform: "none" },
          ],
          { duration: 420, delay: 120 + i * 70, easing: EASE_OUT, fill: "backwards" },
        ),
      );
    },
  });
}

const summary = required(document, "#sobre .facts");
const counters = [...summary.querySelectorAll<HTMLElement>("[data-fact]")];
function updateFacts(progress: number) {
  for (const el of counters) {
    el.textContent = String(Math.round(Number(el.dataset["fact"]) * progress));
  }
}
scene(summary, { reset: () => updateFacts(0), play: () => void tween(920, updateFacts) });
