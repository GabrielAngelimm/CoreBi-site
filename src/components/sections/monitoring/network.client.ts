/**
 * Rede: o ping sai do PC, vai até a internet e volta, rápido, com a conexão parada. Então um
 * download enche a metade da internet e os pacotes dele fazem fila no roteador. O ping vai de
 * novo, mas na volta para atrás da fila e espera: enquanto espera, a latência sobe de 18 para
 * 142 ms e o roteador ganha o aro âmbar do culpado. A cena termina aí, com o ping na fila.
 */
import { required, reserveWidth, scene, tween, wait } from "@/scripts/motion";

const route = required(document, "[data-network]");
const track = required(route, "[data-track]");
const ping = required(route, "[data-ping]");
const ms = required(route, "[data-ms]");
const dots = [...route.querySelectorAll<HTMLElement>("[data-q]")];

const IDLE_MS = 18;
const FULL_MS = 142;
const EASE_IN_OUT = "cubic-bezier(0.77, 0, 0.175, 1)";
const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";

reserveWidth(ms, String(FULL_MS));

let run = 0;
let trip: Animation | undefined;

const at = (x: number) => ({ transform: `translateX(${x.toFixed(1)}px)` });

/** Leva o ping por `stops` (em px no fio), cada trecho com a sua duração e curva. */
function travel(stops: { x: number; ms: number; easing: string }[], from: number): Promise<void> {
  const total = stops.reduce((sum, s) => sum + s.ms, 0);
  let elapsed = 0;
  const frames: Keyframe[] = [{ ...at(from), offset: 0, easing: stops[0]?.easing ?? EASE_IN_OUT }];
  stops.forEach((s, i) => {
    elapsed += s.ms;
    frames.push({ ...at(s.x), offset: elapsed / total, easing: stops[i + 1]?.easing ?? "linear" });
  });
  trip?.cancel();
  trip = ping.animate(frames, { duration: total, fill: "forwards" });
  return trip.finished.then(
    () => undefined,
    () => undefined,
  );
}

function reset(): void {
  run++;
  trip?.cancel();
  trip = ping.animate([at(0)], { fill: "forwards" });
  route.dataset["state"] = "idle";
  ms.textContent = String(IDLE_MS);
}

async function play(): Promise<void> {
  reset();
  const id = run;
  const width = track.getBoundingClientRect().width;
  await wait(500);
  if (id !== run) return;

  // conexão parada: vai e volta sem esperar em lugar nenhum
  await travel(
    [
      { x: width, ms: 900, easing: EASE_IN_OUT },
      { x: 0, ms: 900, easing: EASE_IN_OUT },
    ],
    0,
  );
  if (id !== run) return;
  await wait(400);
  if (id !== run) return;

  // o download começa: a metade da internet enche e a fila se forma no roteador
  route.dataset["state"] = "load";
  await wait(1100);
  if (id !== run) return;

  // o ping vai de novo; na volta, para atrás do último pacote da fila
  const box = track.getBoundingClientRect();
  // o último pacote visível da fila (no celular estreito ela é mais curta)
  const last = dots.filter((d) => d.offsetWidth > 0).at(-1);
  const end = last ? last.getBoundingClientRect().right - box.left + 14 : width * 0.7;
  await travel(
    [
      { x: width, ms: 900, easing: EASE_IN_OUT },
      { x: end, ms: 800, easing: EASE_OUT },
    ],
    0,
  );
  if (id !== run) return;

  // esperando a vez: a latência sobe e o roteador acende como o culpado
  route.dataset["state"] = "full";
  await tween(1600, (p) => {
    if (id !== run) return;
    ms.textContent = String(Math.round(IDLE_MS + (FULL_MS - IDLE_MS) * p));
  });
  if (id !== run) return;
  // a cena acaba no estado do HTML: sem estado, o CSS mostra o fim
  delete route.dataset["state"];
}

scene(route, { reset, play: () => void play() });
