/**
 * OverlayBi: quando a cena aparece, o FPS e o tempo de quadro variam como numa partida por
 * alguns segundos e param. Volta a variar quando a pessoa sai e volta.
 */
import { decimal } from "@/lib/format";
import { burst, onEachEntry, random, required } from "@/scripts/motion";

const scene = required(document, "[data-overlay]");
const fps = required(scene, "[data-fps]");
const frametime = required(scene, "[data-frametime]");
const live = burst();

function frame(): void {
  const value = Math.round(random(139, 147));
  fps.textContent = String(value);
  frametime.textContent = `${decimal(1000 / value)}\u00a0ms`;
}

onEachEntry(scene, () => live(frame, 900, 10), 0.5);
