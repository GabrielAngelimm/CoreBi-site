/**
 * Sobre: as seis janelas soltas viram as seções do CoreBi. A janela do CoreBi abre atrás da
 * pilha; depois cada janela é levantada, endireita e vai até o seu item do menu. No caminho, a
 * moldura se recolhe até sobrar só a barra de título, que é o próprio item em escala menor: o
 * ponto pousa no ponto e o nome pousa no nome. O que a janela mostrava (o gráfico, o FPS, a
 * barra do disco...) encolhe e vira o número daquela seção na visão geral, na mesma linha,
 * enquanto a linha se abre. Ao pousar, o fundo da janela se apaga e fica o item do menu.
 *
 * Tudo é medido no estado final, então cada pouso cai no pixel. Para nada passar por cima de
 * uma janela que ainda está na pilha:
 * - as janelas da direita descem primeiro até a altura do seu item e só depois entram no menu;
 * - nas janelas da esquerda, o conteúdo vai junto com a barra até o item e de lá corre pela
 *   linha até o número; nas da direita, ele já está perto e vai direto.
 * Quem vai mais longe sai antes e voa um pouco mais devagar: os itens chegam um a um, de cima
 * para baixo.
 */
import { required, scene, wait } from "@/scripts/motion";

type Box = { x: number; y: number; w: number; h: number };
type Point = { x: number; y: number };

const desk = required(document, "[data-about]");
const app = required(desk, "[data-app]");
const wins = [...desk.querySelectorAll<HTMLElement>("[data-win]")];
const rows = [...desk.querySelectorAll<HTMLElement>("[data-row]")];
const lines = [...desk.querySelectorAll<HTMLElement>("[data-line]")];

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

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const mix = (a: number, b: number, p: number) => a + (b - a) * p;

const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
const EASE_MOVE = "cubic-bezier(0.65, 0, 0.35, 1)";
const FADE = "cubic-bezier(0.4, 0, 0.2, 1)";
// levantar: rápido no começo e assentando
const lifting = bezier(0.23, 1, 0.32, 1);
// andar: sai devagar, anda no meio e pousa macio
const moving = bezier(0.65, 0, 0.35, 1);
// o conteúdo encolhe logo de saída
const shrinking = bezier(0.3, 0, 0.1, 1);

const APP_AT = 200;
const LIFT_MS = 300;
// o voo dura mais para quem vai mais longe
const GLIDE_MS = 820;
const GLIDE_PER_PX = 1.3;
// depois que o item pousa, o número ainda leva isso para chegar
const SLIDE_MS = 700;
const SWEEP_MS = 640;
const SETTLE_MS = 380;
// quando cada item pousa: um a um, de cima para baixo, num ritmo que acelera um pouco
const LANDINGS = [1700, 2080, 2440, 2780, 3100, 3400];
// a janela é levantada um pouco antes de sair
const LIFT_SCALE = 1.035;
const LIFT_Y = 6;
// a janela acerta a altura do item nesta fração do voo; o resto é entrar no menu
const LEVEL_AT = 0.42;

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
  line: HTMLElement | undefined;
  value: HTMLElement | null;
  ghost: HTMLElement;
  tilt: number;
  /** a janela: onde está (canto de cima do CSS, que é o centro), tamanho e destino */
  ox: number;
  oy: number;
  w: number;
  h: number;
  /** o centro anda isso até o item, e ela cresce até `s` */
  tx: number;
  ty: number;
  s: number;
  glide: number;
  clipFrom: string;
  clipTo: string;
  /** o conteúdo: o centro dele no quadro da cópia, e na janela antes e na chegada ao item */
  center: Point;
  inWindow: Point;
  onBar: Point;
  /** escala do conteúdo encolhido junto da barra e no número */
  kBar: number;
  kGoal: number;
  goal: Point;
  /** a linha da visão geral e a largura do conteúdo, para abrir a linha atrás dele */
  lineX: number;
  lineW: number;
  shapeW: number;
  /** janela da esquerda: o conteúdo vai com a barra e corre pela linha depois do pouso */
  ride: boolean;
  /** o conteúdo é o próprio texto do número: troca só a cor, sem desfoque */
  same: boolean;
};

/**
 * Mede uma janela e o seu destino. Roda com a cena no estado final (sem a pilha), quando nada
 * está escalado; as janelas pelo `left`/`top` do CSS, que não contam a inclinação.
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

  const cs = getComputedStyle(win);
  const ox = num(cs.left);
  const oy = num(cs.top);
  const w = num(cs.width);
  const h = num(cs.height);
  const barH = num(getComputedStyle(bar).height);
  const target = inDesk(row.getBoundingClientRect());
  const s = target.h / barH;
  const tx = target.x - ox + (s * w) / 2;
  const ty = target.y - oy + (s * h) / 2;
  const rMd = num(getComputedStyle(chrome).borderTopLeftRadius);
  const rSm = num(getComputedStyle(row).borderTopLeftRadius);

  // o conteúdo sai como uma cópia solta no quadro, do tamanho exato que tinha na janela
  const ghost = body.cloneNode(true) as HTMLElement;
  ghost.removeAttribute("data-body");
  ghost.classList.add("ghost");
  ghost.style.setProperty("--c", win.style.getPropertyValue("--c"));
  ghost.style.width = `${w}px`;
  ghost.style.height = `${h - barH}px`;
  desk.append(ghost);
  ghosts.push(ghost);
  const gBox = ghost.getBoundingClientRect();
  const local = (r: DOMRect): Box => ({
    x: (r.left - gBox.left) / zoom,
    y: (r.top - gBox.top) / zoom,
    w: r.width / zoom,
    h: r.height / zoom,
  });

  // o que encolhe: o texto do FPS ou o desenho, sem as sobras do quadro
  const text = ghost.querySelector("text");
  const svg = ghost.querySelector("svg");
  let shape: Box = { x: 0, y: 0, w, h: h - barH };
  if (text) shape = local(text.getBoundingClientRect());
  else if (svg) {
    const view = svg.viewBox.baseVal;
    const area = local(svg.getBoundingClientRect());
    const unit = area.w / (view.width || 1);
    const b = svg.getBBox();
    shape = {
      x: area.x + (b.x - view.x) * unit,
      y: area.y + (b.y - view.y) * unit,
      w: b.width * unit,
      h: b.height * unit,
    };
  }
  const center = { x: shape.x + shape.w / 2, y: shape.y + shape.h / 2 };
  ghost.style.transformOrigin = `${center.x}px ${center.y}px`;

  // onde ele chega: "143 FPS" já é o número da visão geral, então as letras pousam sobre as
  // letras; o resto encolhe até caber no número, centrado nele
  const value = line.querySelector<HTMLElement>("[data-value]");
  const lineBox = inDesk(line.getBoundingClientRect());
  const goalBox = value ? inDesk(textRect(value)) : lineBox;
  const kGoal = text
    ? goalBox.h / shape.h
    : Math.min((goalBox.h * 1.15) / shape.h, goalBox.w / shape.w);

  // encolhido, ele fica do tamanho de uma letra do item, na entrada da linha
  const kBar = Math.min((target.h * 0.32) / shape.h, (target.w * 0.3) / shape.w);
  const onBarDesk = { x: lineBox.x + 4 + (kBar * shape.w) / 2, y: target.y + target.h / 2 };
  const inWindow = { x: center.x, y: barH + center.y };
  const dist = Math.hypot(target.x - (ox - w / 2), target.y - (oy - h / 2));

  return {
    win,
    row,
    line,
    value,
    ghost,
    tilt: num(win.style.getPropertyValue("--r")),
    ox,
    oy,
    w,
    h,
    tx,
    ty,
    s,
    glide: Math.min(1260, GLIDE_MS + dist * GLIDE_PER_PX),
    clipFrom: `inset(0px 0px 0px 0px round ${rMd}px)`,
    clipTo: `inset(0px ${Math.max(0, w - target.w / s)}px ${Math.max(0, h - barH)}px 0px round ${rSm / s}px)`,
    center,
    inWindow,
    // o mesmo ponto, no desenho da janela: na chegada ele cai em `onBarDesk`
    onBar: { x: w / 2 + (onBarDesk.x - ox - tx) / s, y: h / 2 + (onBarDesk.y - oy - ty) / s },
    kBar,
    kGoal: kGoal || kBar,
    goal: { x: goalBox.x + goalBox.w / 2, y: goalBox.y + goalBox.h / 2 },
    lineX: lineBox.x,
    lineW: lineBox.w,
    shapeW: shape.w,
    ride: ox + (inWindow.x - w / 2) < lineBox.x,
    same: Boolean(text),
  };
}

function fly(f: Flight, land: number, layer: number): void {
  const { win, row, line, value, ghost } = f;
  const face = win.querySelector("[data-face]");
  const chrome = win.querySelector("[data-chrome]");
  const body = win.querySelector("[data-body]");
  const controls = win.querySelector(".ctl");
  const total = LIFT_MS + f.glide;
  const at = land - total;
  const glideAt = at + LIFT_MS;
  const liftEnd = LIFT_MS / total;

  // a janela no meio do voo (u de 0 a 1): primeiro acerta a altura do item, depois entra no
  // menu, crescendo até o tamanho dele
  const path = (u: number) => ({
    x: f.tx * moving(u),
    y: -LIFT_Y + (f.ty + LIFT_Y) * moving(clamp01(u / LEVEL_AT)),
    s: LIFT_SCALE + (f.s - LIFT_SCALE) * moving(u),
  });
  // um ponto do desenho da janela, no quadro, naquele instante
  const spot = (u: number, p: Point): Point => {
    const m = path(u);
    return { x: f.ox + m.x + m.s * (p.x - f.w / 2), y: f.oy + m.y + m.s * (p.y - f.h / 2) };
  };

  // por cima da pilha enquanto voa; quem pousa antes passa por cima de quem acabou de sair
  move(win, [{ zIndex: layer }, { zIndex: layer }], { duration: 1, delay: at, fill: "forwards" });

  // levanta e endireita no lugar; depois o voo
  move(
    win,
    sample(48, (t) => {
      if (t <= liftEnd) {
        const p = lifting(t / liftEnd);
        return {
          translate: `-50% calc(-50% - ${LIFT_Y * p}px)`,
          rotate: `${f.tilt * (1 - p)}deg`,
          scale: String(1 + (LIFT_SCALE - 1) * p),
        };
      }
      const m = path((t - liftEnd) / (1 - liftEnd));
      return {
        translate: `calc(-50% + ${m.x}px) calc(-50% + ${m.y}px)`,
        rotate: "0deg",
        scale: String(m.s),
      };
    }),
    { duration: total, delay: at, fill: "both" },
  );

  // a moldura: a borda, a sombra e os botões somem cedo, e o recorte se fecha até a barra de
  // título, com o raio do item
  if (chrome)
    move(chrome, [{ opacity: 1 }, { opacity: 0 }], {
      duration: f.glide * 0.3,
      delay: glideAt,
      easing: FADE,
      fill: "both",
    });
  if (controls)
    move(controls, [{ opacity: 1 }, { opacity: 0 }], {
      duration: f.glide * 0.25,
      delay: glideAt,
      easing: FADE,
      fill: "both",
    });
  if (face)
    move(face, [{ clipPath: f.clipFrom }, { clipPath: f.clipTo }], {
      duration: f.glide * 0.72,
      delay: glideAt + f.glide * 0.06,
      easing: EASE_MOVE,
      fill: "both",
    });

  // o conteúdo: sai do corpo da janela, encolhe e chega ao número. Nas janelas da esquerda ele
  // acompanha a barra até a entrada da linha e só corre até o número depois do pouso.
  const span = f.glide + SLIDE_MS;
  const leave = f.ride ? f.glide * 0.82 : 0;
  // ele para um instante antes do fim: a troca pelo número acontece com ele parado
  const arrive = span - 220;
  if (body) turn(body, "hidden", glideAt);
  move(ghost, [{ visibility: "visible" }, { visibility: "visible" }], {
    duration: span,
    delay: glideAt,
    fill: "forwards",
  });
  // onde está o centro do conteúdo e com que escala, em cada instante (t de 0 a 1)
  const content = (t: number) => {
    const time = t * span;
    const u = clamp01(time / f.glide);
    const a = shrinking(clamp01(u / 0.7));
    const near = spot(u, {
      x: mix(f.inWindow.x, f.onBar.x, a),
      y: mix(f.inWindow.y, f.onBar.y, a),
    });
    const go = moving(clamp01((time - leave) / (arrive - leave)));
    return {
      x: mix(near.x, f.goal.x, go),
      y: mix(near.y, f.goal.y, go),
      k: mix(mix(LIFT_SCALE, f.kBar, a), f.kGoal, go),
    };
  };
  move(
    ghost,
    sample(56, (t) => {
      const c = content(t);
      return {
        translate: `${c.x - f.center.x}px ${c.y - f.center.y}px`,
        scale: String(c.k),
      };
    }),
    { duration: span, delay: glideAt, fill: "both" },
  );
  const fadeAt = 1 - 300 / span;
  move(
    ghost,
    [
      { opacity: 1, filter: "blur(0px)" },
      { offset: fadeAt, opacity: 1, filter: "blur(0px)" },
      { opacity: 0, filter: f.same ? "blur(0px)" : "blur(2px)" },
    ],
    { duration: span, delay: glideAt, fill: "forwards" },
  );

  // a linha se abre enquanto ele chega, e o número aparece no lugar dele. Quando ele corre
  // pela linha, ela se abre logo atrás dele: o rótulo nunca fica embaixo do desenho.
  if (line && f.ride) {
    const right = f.lineX + f.lineW;
    move(
      line,
      sample(56, (t) => {
        const c = content(t);
        const behind = Math.min(f.lineW, Math.max(0, right - (c.x - (c.k * f.shapeW) / 2 - 6)));
        return {
          clipPath: `inset(0px ${behind * (1 - moving(clamp01((t - fadeAt) / (1 - fadeAt))))}px 0px 0px)`,
        };
      }),
      { duration: span, delay: glideAt, fill: "both" },
    );
  } else if (line)
    move(line, [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)" }], {
      duration: SWEEP_MS,
      delay: land - 80,
      easing: EASE_OUT,
      fill: "both",
    });
  if (value)
    move(
      value,
      f.same
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [
            { opacity: 0, filter: "blur(2px)", transform: "scale(0.94)" },
            { opacity: 1, filter: "blur(0px)", transform: "scale(1)" },
          ],
      {
        duration: 320,
        delay: land + SLIDE_MS - 320,
        easing: FADE,
        fill: "backwards",
      },
    );

  // pousou: o item do menu aparece por baixo, o fundo da janela se apaga e o ponto acende
  turn(row, "visible", land);
  move(win, [{ opacity: 1 }, { opacity: 0 }], {
    duration: SETTLE_MS,
    delay: land,
    easing: FADE,
    fill: "forwards",
  });
  const dot = row.querySelector("i");
  if (dot)
    move(
      dot,
      [
        { transform: "scale(1)", easing: EASE_OUT },
        { offset: 0.35, transform: "scale(1.35)", easing: FADE },
        { transform: "scale(1)" },
      ],
      { duration: 520, delay: land + 60 },
    );
}

async function play(): Promise<void> {
  reset();
  const id = run;
  await document.fonts.ready;
  if (id !== run) return;

  // mede no estado final e volta para a pilha no mesmo instante, antes de qualquer quadro
  delete desk.dataset["state"];
  const deskBox = desk.getBoundingClientRect();
  const zoom = deskBox.width / num(getComputedStyle(desk).width) || 1;
  const flights = wins.map((win, i) => measure(win, i, deskBox, zoom));
  desk.dataset["state"] = "pile";

  // a janela do CoreBi abre atrás da pilha
  move(
    app,
    [
      { opacity: 0, transform: "scale(0.96)" },
      { opacity: 1, transform: "scale(1)" },
    ],
    { duration: 800, delay: APP_AT, easing: EASE_OUT, fill: "both" },
  );
  let end = 0;
  flights.forEach((f, i) => {
    if (!f) return;
    const land = LANDINGS[i] ?? (LANDINGS.at(-1) ?? 0) + 300 * i;
    fly(f, land, 9 - i);
    end = Math.max(end, land + Math.max(SETTLE_MS, SLIDE_MS));
  });

  await wait(end + 80);
  if (id !== run) return;
  // tudo no lugar: as animações dão lugar ao HTML, que já é esse estado
  delete desk.dataset["state"];
  clear();
}

scene(desk, { reset, play: () => void play() });
