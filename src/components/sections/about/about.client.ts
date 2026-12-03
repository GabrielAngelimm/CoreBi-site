/**
 * Sobre: as seis janelas soltas entram, uma por vez, no item do menu do CoreBi que faz o mesmo
 * trabalho. A janela do CoreBi abre primeiro, atrás da pilha. Cada janela é levantada (cresce
 * um pouco), faz um arco até o item, endireita a inclinação e encolhe até sumir dentro dele;
 * nesse instante o ponto do item acende, o nome se abre e a linha da visão geral que ela
 * alimenta aparece. Quando a última chega, o primeiro item fica selecionado.
 */
import { required, scene, wait } from "@/scripts/motion";

const desk = required(document, "[data-about]");
const app = required(desk, "[data-app]");
const wins = [...desk.querySelectorAll<HTMLElement>("[data-win]")];
const rows = [...desk.querySelectorAll<HTMLElement>("[data-row]")];
const lines = [...desk.querySelectorAll<HTMLElement>("[data-line]")];

const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
// o voo: sai devagar, ganha velocidade no meio e pousa macio
const EASE_FLIGHT = "cubic-bezier(0.65, 0, 0.35, 1)";
// o arco: sobe desacelerando e desce acelerando, como algo jogado
const RISE = "cubic-bezier(0.33, 1, 0.68, 1)";
const FALL = "cubic-bezier(0.32, 0, 0.67, 0)";
// o ponto do item acende com um leve passo além do tamanho final
const POP = "cubic-bezier(0.34, 1.4, 0.64, 1)";

const OPEN_AT = 240;
const FIRST_AT = 820;
const FLIGHT_MS = 1050;
// intervalos que encurtam: as primeiras abrem o caminho, as últimas já vêm em sequência
const GAPS = [0, 330, 610, 850, 1060, 1240];

let run = 0;
let running: Animation[] = [];

function reset(): void {
  run++;
  for (const a of running) a.cancel();
  running = [];
  desk.dataset["state"] = "pile";
}

const open = (el: Element, delay: number, duration = 460) =>
  el.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], {
    duration,
    delay,
    easing: EASE_OUT,
    fill: "both",
  });

async function play(): Promise<void> {
  reset();
  const id = run;

  // a janela do CoreBi abre atrás da pilha
  running.push(
    app.animate(
      [
        { opacity: 0, transform: "scale(0.97)" },
        { opacity: 1, transform: "scale(1)" },
      ],
      { duration: 760, delay: OPEN_AT, easing: EASE_OUT, fill: "both" },
    ),
  );

  const box = desk.getBoundingClientRect();
  wins.forEach((win, i) => {
    const row = rows[i];
    if (!row) return;
    // centro da janela na pilha e centro do item, em px do quadro
    const fromX = (Number.parseFloat(win.style.getPropertyValue("--x")) / 100) * box.width;
    const fromY = (Number.parseFloat(win.style.getPropertyValue("--y")) / 100) * box.height;
    const target = row.getBoundingClientRect();
    const toX = target.left - box.left + target.width / 2;
    const toY = target.top - box.top + target.height / 2;
    const dx = toX - fromX;
    const dy = toY - fromY;
    // pousa com pouco mais que a altura do item: entra nele em vez de cobri-lo
    const scale = Math.min(
      target.width / win.offsetWidth,
      (target.height * 1.9) / win.offsetHeight,
    );
    const lift = Math.min(36, Math.hypot(dx, dy) * 0.14);
    const tilt = Number.parseFloat(win.style.getPropertyValue("--r")) || 0;
    const at = FIRST_AT + (GAPS[i] ?? i * 200);

    // o caminho: levanta no lugar, depois anda até o item endireitando e encolhendo
    running.push(
      win.animate(
        [
          { translate: "-50% -50%", rotate: `${tilt}deg`, scale: "1", easing: EASE_OUT },
          {
            offset: 0.16,
            translate: "-50% calc(-50% - 4px)",
            rotate: `${tilt * 0.7}deg`,
            scale: "1.035",
            easing: EASE_FLIGHT,
          },
          {
            translate: `calc(-50% + ${dx}px) calc(-50% + ${dy}px)`,
            rotate: "0deg",
            scale: String(scale),
          },
        ],
        { duration: FLIGHT_MS, delay: at, fill: "both" },
      ),
    );
    // o arco por cima do caminho reto: sobe até o meio e desce até o item
    running.push(
      win.animate(
        [
          { transform: "translateY(0)" },
          { offset: 0.16, transform: "translateY(0)", easing: RISE },
          { offset: 0.56, transform: `translateY(${-lift}px)`, easing: FALL },
          { transform: "translateY(0)" },
        ],
        { duration: FLIGHT_MS, delay: at, fill: "both" },
      ),
    );
    // some dentro do item no último trecho, enquanto o item se abre
    running.push(
      win.animate([{ opacity: 1 }, { opacity: 1, offset: 0.74 }, { opacity: 0 }], {
        duration: FLIGHT_MS,
        delay: at,
        easing: "ease-out",
        fill: "both",
      }),
    );

    const landed = at + FLIGHT_MS * 0.8;
    const dot = row.querySelector("i");
    const label = row.querySelector("span");
    if (dot)
      running.push(
        dot.animate(
          [
            { opacity: 0, transform: "scale(0.4)" },
            { opacity: 1, transform: "scale(1)" },
          ],
          { duration: 420, delay: landed, easing: POP, fill: "both" },
        ),
      );
    if (label) running.push(open(label, landed + 40));
    const line = lines[i];
    if (line) running.push(open(line, landed + 140, 560));
  });

  const done = FIRST_AT + (GAPS.at(-1) ?? 0) + FLIGHT_MS * 0.8 + 140 + 560;
  await wait(done);
  if (id !== run) return;
  // tudo no lugar: o primeiro item fica selecionado e as animações dão lugar ao HTML
  delete desk.dataset["state"];
  for (const a of running) a.cancel();
  running = [];
}

scene(desk, { reset, play: () => void play() });
