/**
 * Sobre: as seis janelas soltas voam, uma atrás da outra, para o item do menu do CoreBi que
 * faz o mesmo trabalho, e a visão geral se preenche linha a linha. Cada janela sai do lugar
 * dela na pilha, endireita e encolhe até a altura do item; o item se abre quando ela chega.
 */
import { required, scene, wait } from "@/scripts/motion";

const desk = required(document, "[data-about]");
const app = required(desk, "[data-app]");
const wins = [...desk.querySelectorAll<HTMLElement>("[data-win]")];
const rows = [...desk.querySelectorAll<HTMLElement>("[data-row]")];
const lines = [...desk.querySelectorAll<HTMLElement>("[data-line]")];

const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
const EASE_IN_OUT = "cubic-bezier(0.77, 0, 0.175, 1)";
const FLIGHT_MS = 640;
// intervalos que encurtam: as primeiras janelas abrem o caminho, as últimas vêm em bando
const DELAYS = [0, 110, 200, 280, 350, 410];

let run = 0;
let running: Animation[] = [];

function reset(): void {
  run++;
  for (const a of running) a.cancel();
  running = [];
  desk.dataset["state"] = "pile";
}

const reveal = (el: Element, delay: number) =>
  el.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], {
    duration: 280,
    delay,
    easing: EASE_OUT,
    fill: "both",
  });

async function play(): Promise<void> {
  reset();
  const id = run;
  // a pilha fica um instante parada, para quem chega ver a bagunça antes de ela se arrumar
  await wait(380);
  if (id !== run) return;

  running.push(
    app.animate(
      [
        { opacity: 0, transform: "scale(0.96)" },
        { opacity: 1, transform: "scale(1)" },
      ],
      { duration: 420, easing: EASE_OUT, fill: "both" },
    ),
  );

  const box = desk.getBoundingClientRect();
  wins.forEach((win, i) => {
    const row = rows[i];
    if (!row) return;
    // centro da janela na pilha e centro do item, em px do quadro (sem a inclinação)
    const fromX = (Number.parseFloat(win.style.getPropertyValue("--x")) / 100) * box.width;
    const fromY = (Number.parseFloat(win.style.getPropertyValue("--y")) / 100) * box.height;
    const target = row.getBoundingClientRect();
    const toX = target.left - box.left + target.width / 2;
    const toY = target.top - box.top + target.height / 2;
    const scale = Math.max(0.2, target.width / win.offsetWidth);
    const delay = 160 + (DELAYS[i] ?? i * 70);

    running.push(
      win.animate(
        [
          {
            translate: "-50% -50%",
            rotate: win.style.getPropertyValue("--r"),
            scale: "1",
            opacity: 1,
          },
          { opacity: 1, offset: 0.7 },
          {
            translate: `calc(-50% + ${toX - fromX}px) calc(-50% + ${toY - fromY}px)`,
            rotate: "0deg",
            scale: String(scale),
            opacity: 0,
          },
        ],
        { duration: FLIGHT_MS, delay, easing: EASE_IN_OUT, fill: "both" },
      ),
    );
    const label = row.querySelector("span");
    if (label) running.push(reveal(label, delay + FLIGHT_MS * 0.72));
  });

  const landed = 160 + (DELAYS.at(-1) ?? 0) + FLIGHT_MS;
  lines.forEach((line, i) => running.push(reveal(line, landed - 120 + i * 55)));

  await wait(landed + lines.length * 55 + 320);
  if (id !== run) return;
  // tudo no lugar: volta ao estado final do HTML e solta as animações
  delete desk.dataset["state"];
  for (const a of running) a.cancel();
  running = [];
}

scene(desk, { reset, play: () => void play() });
