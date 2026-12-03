/**
 * Instalar apps: a fila corre um app de cada vez, sem pausa e sem dois ao mesmo tempo.
 * - O próximo da fila sobe para o lugar do app da vez (FLIP, ease-in-out) e a fila anda um passo.
 * - A barra enche. Os primeiros demoram um pouco mais; a fila pega ritmo, como um download real.
 * - O ícone cai num arco até a barra de tarefas: o x anda em ease-in-out e o y sobe um pouco
 *   antes de cair (uma curva que passa abaixo de zero no começo), encolhendo até o tamanho do
 *   lugar. A barra abre espaço para ele no mesmo tempo, e o lugar acende quando ele pousa.
 * - Fim da fila: a janela se minimiza no ícone do CoreBi e a área de trabalho diz quantos chegaram.
 */
import { required, scene, tween, wait } from "@/scripts/motion";

const desk = required(document, "[data-apps]");
const win = required(desk, "[data-window]");
const curs = [...desk.querySelectorAll<HTMLImageElement>("[data-cur]")];
const qs = [...desk.querySelectorAll<HTMLImageElement>("[data-q]")];
const pins = [...desk.querySelectorAll<HTMLElement>("[data-pin]")];
const home = required(desk, ".pin.home");
const icons = required(desk, "[data-icons]");
const line = required(desk, "[data-line]");
const note = required(desk, ".note");
const notes = [...note.children] as HTMLElement[];
const name = required(desk, "[data-name]");
const progress = required(desk, "[data-progress]");
const count = required(desk, "[data-count]");

const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
const EASE_IN_OUT = "cubic-bezier(0.77, 0, 0.175, 1)";
/** O x da queda: sai e chega devagar. */
const FALL_X = "cubic-bezier(0.45, 0, 0.4, 1)";
/** O y da queda: sobe um pouco antes (valor abaixo de zero) e acelera até a barra. */
const FALL_Y = "cubic-bezier(0.5, -0.3, 0.7, 0.6)";
const RISE_MS = 480;
const FLY_MS = 760;
/** A barra de cada app: os primeiros mais devagar, depois a fila pega ritmo. */
const fill = (i: number) => Math.max(380, 760 - i * 70);
const labels = JSON.parse(desk.dataset["names"] ?? "[]") as string[];
const total = curs.length;
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

let run = 0;
let flyers: HTMLElement[] = [];

function reset(): void {
  run++;
  desk.dataset["state"] = "start";
  for (const f of flyers) f.remove();
  flyers = [];
  for (const a of [...win.getAnimations(), ...curs.flatMap((c) => c.getAnimations())]) a.cancel();
  for (const p of pins) p.classList.remove("in", "land");
  for (const c of curs) c.classList.remove("show");
  for (const q of qs) q.classList.remove("gone");
  note.classList.remove("on");
  line.style.transition = "none";
  line.style.setProperty("--done", "0");
  icons.style.transition = "none";
  icons.style.setProperty("--hidden", String(total));
  name.textContent = "Preparando a fila";
  progress.style.setProperty("--p", "0");
  count.textContent = "0";
  void desk.offsetWidth;
  line.style.transition = "";
  icons.style.transition = "";
}

/** O próximo da fila sobe para o lugar do app da vez. */
function rise(i: number): void {
  const from = qs[i];
  const to = curs[i];
  if (!from || !to) return;
  to.classList.add("show");
  const a = from.getBoundingClientRect();
  const b = to.getBoundingClientRect();
  from.classList.add("gone");
  line.style.setProperty("--done", String(i + 1));
  to.animate(
    [
      {
        transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width})`,
      },
      { transform: "none" },
    ],
    { duration: RISE_MS, easing: EASE_IN_OUT },
  );
}

/** Um ícone cai da janela até o lugar dele na barra, que abre espaço enquanto ele cai. */
function fall(i: number, id: number): void {
  const from = curs[i];
  const to = pins[i];
  if (!from || !to) return;
  const box = desk.getBoundingClientRect();
  const a = from.getBoundingClientRect();
  const b = to.getBoundingClientRect();
  // a barra anda meio passo para a esquerda ao abrir espaço: o lugar vai estar ali quando ele pousar
  const step =
    (pins[1]?.getBoundingClientRect().left ?? b.left) -
    (pins[0]?.getBoundingClientRect().left ?? b.left);
  icons.style.setProperty("--hidden", String(total - i - 1));

  const size = b.width * 0.64;
  const x0 = a.left - box.left + a.width / 2;
  const y0 = a.top - box.top + a.height / 2;
  const x1 = b.left - step / 2 - box.left + b.width / 2;
  const y1 = b.top - box.top + b.height / 2;

  const outer = document.createElement("div");
  const inner = document.createElement("div");
  const img = from.cloneNode() as HTMLImageElement;
  outer.className = "flyer";
  img.removeAttribute("data-cur");
  img.removeAttribute("class");
  img.style.cssText = `width:${a.width}px;height:${a.height}px;margin:${-a.height / 2}px 0 0 ${-a.width / 2}px`;
  inner.append(img);
  outer.append(inner);
  desk.append(outer);
  flyers.push(outer);
  from.classList.remove("show");

  const opts = { duration: FLY_MS, fill: "forwards" } as const;
  outer.animate([{ transform: `translateX(${x0}px)` }, { transform: `translateX(${x1}px)` }], {
    ...opts,
    easing: FALL_X,
  });
  inner.animate([{ transform: `translateY(${y0}px)` }, { transform: `translateY(${y1}px)` }], {
    ...opts,
    easing: FALL_Y,
  });
  img
    .animate([{ transform: "scale(1)" }, { transform: `scale(${size / a.width})` }], {
      ...opts,
      // encolhe mais no fim da queda, então ainda passa grande por cima da janela
      easing: "cubic-bezier(0.5, 0, 0.75, 0.4)",
    })
    .finished.then(() => {
      if (id !== run) return;
      to.classList.add("in", "land");
      outer.remove();
      // pousa com um assentar curto, sem mola
      to.firstElementChild?.animate(
        [{ transform: "translateY(-10%) scale(1.1)" }, { transform: "none" }],
        { duration: 420, easing: EASE_OUT },
      );
    })
    .catch(() => outer.remove());
}

/** Fim da fila: a janela encolhe até o ícone do CoreBi na barra, como ao minimizar. */
async function minimize(id: number): Promise<void> {
  const a = win.getBoundingClientRect();
  const b = home.getBoundingClientRect();
  const s = (b.width * 0.8) / a.width;
  const dx = b.left + b.width / 2 - (a.left + (a.width * s) / 2);
  const dy = b.top + b.height / 2 - (a.top + (a.height * s) / 2);
  const anim = win.animate(
    [
      { transform: "none", opacity: 1 },
      { transform: `translate(${dx}px, ${dy}px) scale(${s})`, opacity: 1, offset: 0.8 },
      { transform: `translate(${dx}px, ${dy}px) scale(${s})`, opacity: 0 },
    ],
    { duration: 620, easing: EASE_IN_OUT, fill: "forwards" },
  );
  await anim.finished.catch(() => undefined);
  if (id !== run) return;
  home.firstElementChild?.animate([{ transform: "scale(1.12)" }, { transform: "none" }], {
    duration: 380,
    easing: EASE_OUT,
  });
}

async function play(): Promise<void> {
  reset();
  const id = run;
  await wait(500);

  for (let i = 0; i < total; i++) {
    if (id !== run) return;
    rise(i);
    name.textContent = `Instalando ${labels[i] ?? ""}`.trim();
    await wait(RISE_MS - 140);
    if (id !== run) return;
    await tween(fill(i), (p) => progress.style.setProperty("--p", p.toFixed(3)), ease);
    if (id !== run) return;
    count.textContent = String(i + 1);
    fall(i, id);
    progress.style.setProperty("--p", "0");
  }
  name.textContent = "Tudo instalado";
  progress.style.setProperty("--p", "1");
  // a janela sai quando o último ícone ainda está pousando: a área de trabalho não fica parada
  await wait(FLY_MS * 0.55);
  if (id !== run) return;

  await minimize(id);
  if (id !== run) return;
  // o recado aparece de baixo para cima, número primeiro
  note.classList.add("on");
  notes.forEach((el, k) =>
    el.animate(
      [
        { clipPath: "inset(100% 0 0 0)", transform: "translateY(35%)" },
        { clipPath: "inset(0 0 0 0)", transform: "none" },
      ],
      {
        duration: 620,
        delay: k * 120,
        easing: EASE_OUT,
        fill: "backwards",
      },
    ),
  );
  await wait(800);
  if (id !== run) return;
  delete desk.dataset["state"];
  for (const a of win.getAnimations()) a.cancel();
}

scene(desk, { reset, play: () => void play() });
