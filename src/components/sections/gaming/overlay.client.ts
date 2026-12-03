/**
 * OverlayBi: o overlay abre de cima para baixo (clip-path, como um painel que desce) e depois
 * o FPS e o tempo de quadro variam como numa partida por uns dez segundos, e param.
 */
import { decimal } from "@/lib/format";
import { burst, random, required, scene, wait } from "@/scripts/motion";

const monitor = required(document, "[data-overlay]");
const hud = required(monitor, "[data-hud]");
const fps = required(monitor, "[data-fps]");
const frametime = required(monitor, "[data-frametime]");
const live = burst();
let run = 0;

function frame(): void {
  const value = Math.round(random(139, 147));
  fps.textContent = String(value);
  frametime.textContent = `${decimal(1000 / value)}\u00a0ms`;
}

scene(monitor, {
  reset: () => {
    run++;
    monitor.dataset["state"] = "start";
  },
  play: async () => {
    const id = ++run;
    monitor.dataset["state"] = "start";
    await wait(450);
    if (id !== run) return;
    delete monitor.dataset["state"];
    hud.animate(
      [{ clipPath: "inset(0 0 100% 0 round 10px)" }, { clipPath: "inset(0 0 0 0 round 10px)" }],
      { duration: 360, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
    );
    live(frame, 900, 10);
  },
});
