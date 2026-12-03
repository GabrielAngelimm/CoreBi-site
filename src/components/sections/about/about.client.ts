/**
 * Sobre: as seis janelas viram as seções do CoreBi sem nunca passar uma por cima da outra.
 *
 * Elas começam lado a lado, em duas colunas de três, no mesmo espaço que a janela do CoreBi vai
 * ocupar. Cada uma recolhe até a barra de título, que é o item do menu em escala menor (mesmo
 * ponto, mesmo nome, mesmas proporções), e o que ela mostrava encolhe num selo ao lado da
 * barra. Aí as duas colunas se intercalam como um baralho: a da esquerda desce até os itens 1,
 * 3 e 5 do menu, a da direita desce até a altura dos itens 2, 4 e 6 e desliza para dentro do
 * menu, cada barra na fresta que sobrou para ela. A janela do CoreBi se forma atrás, e cada selo
 * corre pela sua linha da visão geral até virar o número dela, com a linha se abrindo atrás.
 *
 * Tudo é medido no estado final, então cada pouso cai no pixel. E ninguém se cruza:
 * - cada janela recolhe dentro do próprio espaço;
 * - na descida, cada coluna anda junta e com a mesma curva, então a ordem de cima para baixo
 *   nunca muda; os selos da esquerda cabem no vão entre as colunas;
 * - só se anda na horizontal quando cada barra já está na altura do seu item, e aí cada uma
 *   anda na própria linha: as barras da direita para a esquerda, os selos da esquerda para a
 *   direita.
 */
import { required, scene, wait } from "@/scripts/motion";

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

// as seis, lado a lado, ficam um instante paradas; depois cada uma faz o mesmo caminho, uma
// depois da outra, em ordem de leitura, como uma onda
const HOLD = 260;
const WAVE = 45;
// recolhe até a barra
const FOLD_MS = 620;
// e desce, quando já é quase só a barra: as duas colunas se abrem uma para a outra
const SPREAD_AFTER = FOLD_MS - 120;
const SPREAD_MS = 920;
// a barra da direita entra no menu no fim da descida, quando nada mais cruza a sua linha
const SLIDE_AFTER = SPREAD_MS - 200;
const SLIDE_MS = 880;
// o selo da esquerda corre pela linha até o número
const RIDE_AFTER = SPREAD_MS - 120;
const RIDE_MS = 860;
// a janela do CoreBi se forma atrás quando as primeiras barras já passaram da barra de título
// dela, e o título da visão geral aparece quando elas já desceram abaixo dele
const APP_AT = HOLD + SPREAD_AFTER + SPREAD_MS * 0.38;
const APP_MS = 560;
const HEAD_AT = HOLD + SPREAD_AFTER + SPREAD_MS * 0.85;
const HEAD_MS = 420;
// o selo vira o número
const SWAP_MS = 300;
// pousou: o fundo da barra se apaga, o ponto acende e fica o item do menu
const SETTLE_MS = 380;
const PULSE_MS = 480;
// o selo, ao lado da barra: no máximo esta fração da altura e da largura do item, com este vão
const BADGE_H = 0.34;
const BADGE_W = 0.2;
const BADGE_GAP = 0.18;

let run = 0;
let running: Animation[] = [];
let ghosts: HTMLElement[] = [];

const num = (value: string) => Number.parseFloat(value) || 0;

function clear(): void {
  for (const a of running) a.cancel();
  running = [];
  for (const g of ghosts) g.remove();
  ghosts = [];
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

/** A caixa só das letras de `el`, como o navegador desenha. */
function textRect(el: Element): DOMRect {
  const range = document.createRange();
  range.selectNodeContents(el);
  return range.getBoundingClientRect();
}

type Flight = {
  win: HTMLElement;
  row: HTMLElement;
  line: HTMLElement;
  value: HTMLElement | null;
  ghost: HTMLElement;
  /** coluna da direita: desce até a altura do item e só depois entra no menu */
  right: boolean;
  /** quando ela recolhe, desce e (na coluna da direita) entra no menu */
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
  /** o desenho: o centro dele na cópia e no quadro, e o tamanho */
  origin: Point;
  rest: Point;
  shapeW: number;
  /** escala do desenho no selo e no número, e o vão entre o selo e a barra */
  kBadge: number;
  kGoal: number;
  gap: number;
  goal: Point;
  /** quando o selo sai da barra rumo ao número, e quanto leva */
  goAt: number;
  goMs: number;
  lineX: number;
  lineW: number;
  /** o desenho é o próprio texto do número: troca só a cor, sem desfoque */
  same: boolean;
};

/** Onde está a barra de uma janela num instante: a da esquerda desce já entrando no menu; a da
 * direita primeiro desce até a altura do item e depois entra, crescendo até o tamanho dele. */
function chipAt(f: Flight, time: number): Chip {
  const down = moving(part(time, f.spreadAt, SPREAD_MS));
  const across = f.right ? moving(part(time, f.slideAt, SLIDE_MS)) : down;
  return {
    x: mix(f.from.x, f.to.x, across),
    y: mix(f.from.y, f.to.y, down),
    s: mix(1, f.s, across),
  };
}

/** O centro do selo, preso ao lado da barra. Na coluna da direita ele fica onde está quando a
 * barra entra no menu: o número dele é ali perto. */
function badgeAt(f: Flight, time: number): Point {
  const chip = chipAt(f, time);
  const edge = f.right ? f.from.x + f.chipW / 2 : chip.x + (chip.s * f.chipW) / 2;
  return { x: edge + f.gap + (f.kBadge * f.shapeW) / 2, y: chip.y };
}

/** Onde está o centro do desenho, e em que escala: encolhe da janela até o selo, vai preso à
 * barra e depois corre até o número. */
function contentAt(f: Flight, time: number): Chip {
  const fold = moving(part(time, f.foldAt, FOLD_MS));
  const go = moving(part(time, f.goAt, f.goMs));
  const badge = badgeAt(f, time);
  return {
    x: mix(mix(f.rest.x, badge.x, fold), f.goal.x, go),
    y: mix(mix(f.rest.y, badge.y, fold), f.goal.y, go),
    s: mix(mix(1, f.kBadge, fold), f.kGoal, go),
  };
}

/**
 * Mede uma janela e o seu destino. Roda com a cena no estado final (sem a grade), quando nada
 * está transformado.
 */
function measure(win: HTMLElement, i: number, deskBox: DOMRect, zoom: number): Flight | null {
  const row = rows[i];
  const line = lines[i];
  const bar = win.querySelector<HTMLElement>("[data-bar]");
  const body = win.querySelector<HTMLElement>("[data-body]");
  const chrome = win.querySelector<HTMLElement>("[data-chrome]");
  if (!row || !line || !bar || !body || !chrome) return null;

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

  // o conteúdo sai como uma cópia solta no quadro, do tamanho exato que tinha na janela
  const bodyBox = inDesk(body.getBoundingClientRect());
  const ghost = body.cloneNode(true) as HTMLElement;
  ghost.removeAttribute("data-body");
  ghost.classList.add("ghost");
  ghost.style.setProperty("--c", win.style.getPropertyValue("--c"));
  ghost.style.width = `${bodyBox.w}px`;
  ghost.style.height = `${bodyBox.h}px`;
  desk.append(ghost);
  ghosts.push(ghost);

  // o que encolhe é só o desenho (ou o texto do FPS), sem as sobras do quadro
  const gBox = ghost.getBoundingClientRect();
  const drawn = [...ghost.querySelectorAll("svg > *")].map((el) => el.getBoundingClientRect());
  const x0 = Math.min(...drawn.map((r) => r.left));
  const y0 = Math.min(...drawn.map((r) => r.top));
  const shape: Box = {
    x: (x0 - gBox.left) / zoom,
    y: (y0 - gBox.top) / zoom,
    w: (Math.max(...drawn.map((r) => r.right)) - x0) / zoom,
    h: (Math.max(...drawn.map((r) => r.bottom)) - y0) / zoom,
  };
  if (!drawn.length || !shape.w || !shape.h) return null;
  const origin = { x: shape.x + shape.w / 2, y: shape.y + shape.h / 2 };
  ghost.style.transformOrigin = `${origin.x}px ${origin.y}px`;

  // onde ele chega: "143 FPS" já é o número da visão geral, então as letras pousam sobre as
  // letras; o resto encolhe até caber no número, centrado nele
  const value = line.querySelector<HTMLElement>("[data-value]");
  const lineBox = inDesk(line.getBoundingClientRect());
  const goalBox = value ? inDesk(textRect(value)) : lineBox;
  const same = Boolean(ghost.querySelector("text"));
  const kGoal = same
    ? goalBox.h / shape.h
    : Math.min((goalBox.h * 1.15) / shape.h, goalBox.w / shape.w);
  // no caminho, ele é um selo pequeno ao lado da barra
  const kBadge = Math.min((target.h * BADGE_H) / shape.h, (target.w * BADGE_W) / shape.w);
  const right = box.x > target.x + target.w;
  const foldAt = HOLD + i * WAVE;
  const spreadAt = foldAt + SPREAD_AFTER;
  const slideAt = spreadAt + SLIDE_AFTER;

  return {
    win,
    row,
    line,
    value,
    ghost,
    right,
    foldAt,
    spreadAt,
    slideAt,
    box,
    barH,
    chipW,
    s,
    from: { x: box.x + chipW / 2, y: box.y + barH / 2 },
    to: { x: target.x + target.w / 2, y: target.y + target.h / 2 },
    clipFrom: `inset(0px 0px 0px 0px round ${rMd}px)`,
    clipTo: `inset(0px ${Math.max(0, box.w - chipW)}px ${Math.max(0, box.h - barH)}px 0px round ${rSm / s}px)`,
    origin,
    rest: { x: bodyBox.x + origin.x, y: bodyBox.y + origin.y },
    shapeW: shape.w,
    kBadge,
    kGoal: kGoal || kBadge,
    gap: target.h * BADGE_GAP,
    goal: { x: goalBox.x + goalBox.w / 2, y: goalBox.y + goalBox.h / 2 },
    goAt: right ? slideAt + 80 : spreadAt + RIDE_AFTER,
    goMs: right ? SLIDE_MS - 80 : RIDE_MS,
    lineX: lineBox.x,
    lineW: lineBox.w,
    same,
  };
}

/** Monta a viagem de uma janela e diz quando ela termina. */
function fly(f: Flight): number {
  const { win, row, line, value, ghost } = f;
  const face = win.querySelector("[data-face]");
  const chrome = win.querySelector("[data-chrome]");
  const body = win.querySelector("[data-body]");
  const controls = win.querySelector(".ctl");
  const land = f.right ? f.slideAt + SLIDE_MS : f.spreadAt + SPREAD_MS;
  const swapAt = f.goAt + f.goMs - 120;
  const done = swapAt + SWAP_MS;

  // 1. recolhe no lugar: a borda, a sombra e os botões somem, e o recorte se fecha até a barra
  // de título, com o raio do item
  if (face)
    move(face, [{ clipPath: f.clipFrom }, { clipPath: f.clipTo }], {
      duration: FOLD_MS,
      delay: f.foldAt,
      easing: EASE_MOVE,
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

  // 3. o conteúdo: sai do corpo da janela como uma cópia, vira o selo e chega ao número
  if (body) turn(body, "hidden", f.foldAt);
  move(ghost, [{ visibility: "visible" }, { visibility: "visible" }], {
    duration: done - f.foldAt,
    delay: f.foldAt,
    fill: "forwards",
  });
  move(
    ghost,
    sample(96, (t) => {
      const c = contentAt(f, mix(f.foldAt, done, t));
      return {
        translate: `${c.x - f.origin.x}px ${c.y - f.origin.y}px`,
        scale: String(c.s),
      };
    }),
    { duration: done - f.foldAt, delay: f.foldAt, fill: "both" },
  );
  move(
    ghost,
    [
      { opacity: 1, filter: "blur(0px)" },
      { opacity: 0, filter: f.same ? "blur(0px)" : "blur(2px)" },
    ],
    { duration: SWAP_MS, delay: swapAt, easing: FADE, fill: "forwards" },
  );
  if (value)
    move(
      value,
      f.same
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [
            { opacity: 0, filter: "blur(2px)", transform: "scale(0.94)" },
            { opacity: 1, filter: "blur(0px)", transform: "scale(1)" },
          ],
      { duration: SWAP_MS, delay: swapAt, easing: FADE, fill: "backwards" },
    );

  // 4. a linha da visão geral se abre só onde não há nada por cima: entre a barra que sai pela
  // esquerda (coluna da direita) e o selo que vem chegando. Quando ele chega, ela abre inteira
  // por baixo dele, antes de o número aparecer.
  move(
    line,
    sample(64, (t) => {
      const time = mix(f.spreadAt, done, t);
      const chip = chipAt(f, time);
      const badge = contentAt(f, time);
      const behind = f.right ? chip.x + (chip.s * f.chipW) / 2 - f.lineX : 0;
      const ahead = f.lineX + f.lineW - (badge.x - (badge.s * f.shapeW) / 2 - f.gap);
      const open = moving(part(time, swapAt - 80, 160));
      const l = clamp(behind, 0, f.lineW);
      const r = clamp(ahead, 0, f.lineW) * (1 - open);
      return { clipPath: `inset(0px ${r}px 0px ${l}px)` };
    }),
    { duration: done - f.spreadAt, delay: f.spreadAt, fill: "both" },
  );

  // 5. pousou: o fundo da barra se apaga e o ponto acende. O nome e o ponto já são os do item,
  // no mesmo lugar, então a troca pelo item do menu acontece de uma vez, quando o ponto volta
  // ao tamanho: sem as duas versões do texto, uma sobre a outra, durante um esmaecer
  if (face)
    move(face, [{ backgroundColor: "transparent" }], {
      duration: SETTLE_MS,
      delay: land,
      easing: FADE,
      fill: "forwards",
    });
  const dot = win.querySelector("[data-bar] i");
  if (dot)
    move(
      dot,
      [
        { transform: "scale(1)", easing: EASE_OUT },
        { offset: 0.35, transform: "scale(1.35)", easing: FADE },
        { transform: "scale(1)" },
      ],
      { duration: PULSE_MS, delay: land + 40 },
    );
  const swap = land + 40 + PULSE_MS;
  turn(row, "visible", swap);
  turn(win, "hidden", swap);

  return Math.max(done, swap);
}

async function play(): Promise<void> {
  reset();
  const id = run;
  await document.fonts.ready;
  if (id !== run) return;

  // mede no estado final e volta para a grade no mesmo instante, antes de qualquer quadro
  delete desk.dataset["state"];
  const deskBox = desk.getBoundingClientRect();
  const zoom = deskBox.width / num(getComputedStyle(desk).width) || 1;
  const flights = wins.map((win, i) => measure(win, i, deskBox, zoom));
  desk.dataset["state"] = "pile";

  // a janela do CoreBi se forma atrás das barras; o título da visão geral (no menu e no painel)
  // espera as primeiras barras descerem abaixo dele
  move(
    app,
    [
      { opacity: 0, transform: "scale(0.985)" },
      { opacity: 1, transform: "scale(1)" },
    ],
    { duration: APP_MS, delay: APP_AT, easing: EASE_OUT, fill: "both" },
  );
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
