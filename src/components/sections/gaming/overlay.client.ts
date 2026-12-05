/**
 * OverlayBi: primeiro o atalho. Ctrl, Shift e O descem um depois do outro e acendem na cor do
 * CoreBi; quando o O chega ao fundo, o overlay abre de cima para baixo (clip-path, como um painel
 * que desce) e as teclas voltam juntas. Depois o FPS e o tempo de quadro variam como numa partida
 * por uns dez segundos, e param. O atalho toca uma vez por visita: ao voltar, o overlay já está
 * aberto e só o FPS volta a variar.
 */
import { decimal } from "@/lib/format";
import { burst, random, required, scene, wait } from "@/scripts/motion";

const monitor = required(document, "[data-overlay]");
const hud = required(monitor, "[data-hud]");
const fps = required(monitor, "[data-fps]");
const frametime = required(monitor, "[data-frametime]");
const keys = [...monitor.querySelectorAll<HTMLElement>("[data-key]")];
const live = burst();
const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
// a tecla desce rápido e volta um pouco mais devagar, como uma tecla de verdade
const DOWN_MS = 120;
const UP_MS = 220;
// quando cada tecla desce (Ctrl, Shift, O) e quando as três voltam
const PRESS_AT = [160, 250, 360];
const RELEASE_AT = 640;
// o overlay abre quando o O já está no fundo
const OPEN_AT = 420;
let run = 0;
let running: Animation[] = [];

function frame(): void {
  const value = Math.round(random(139, 147));
  fps.textContent = String(value);
  frametime.textContent = `${decimal(1000 / value)}\u00a0ms`;
}

/** A tecla desce, fica no fundo acesa e volta: um movimento só, do aperto até soltar. */
function press(key: HTMLElement, at: number): void {
  const total = RELEASE_AT + UP_MS - at;
  const down = DOWN_MS / total;
  const hold = (RELEASE_AT - at) / total;
  const timing = { duration: total, delay: at };
  const pressed = "translateY(1.5px) scale(0.94)";
  running.push(
    key.animate(
      [
        { transform: "none", easing: EASE_OUT },
        { transform: pressed, offset: down },
        { transform: pressed, offset: hold, easing: EASE_OUT },
        { transform: "none" },
      ],
      timing,
    ),
  );
  const light = key.querySelector("i");
  if (!light) return;
  running.push(
    light.animate(
      [
        { opacity: 0, easing: EASE_OUT },
        { opacity: 1, offset: down },
        { opacity: 1, offset: hold, easing: EASE_OUT },
        { opacity: 0 },
      ],
      timing,
    ),
  );
}

function reset(): void {
  run++;
  for (const a of running) a.cancel();
  running = [];
  monitor.dataset["state"] = "start";
}

scene(monitor, {
  reset,
  play: async () => {
    reset();
    const id = run;
    keys.forEach((key, i) => press(key, PRESS_AT[i] ?? 0));
    await wait(OPEN_AT);
    if (id !== run) return;
    delete monitor.dataset["state"];
    running.push(
      hud.animate(
        [{ clipPath: "inset(0 0 100% 0 round 10px)" }, { clipPath: "inset(0 0 0 0 round 10px)" }],
        { duration: 360, easing: EASE_OUT },
      ),
    );
    live(frame, 900, 10);
  },
  again: () => live(frame, 900, 10),
});
