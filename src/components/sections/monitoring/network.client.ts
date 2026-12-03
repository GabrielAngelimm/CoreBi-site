/**
 * Rede: primeiro a conexão parada, com os pacotes correndo e latências baixas. Depois o
 * download enche a conexão: os pacotes do trecho até a internet ficam lentos (playbackRate,
 * sem pulo), uma fila se forma no roteador e a latência sobe até 142 ms. Aí o veredito abre.
 * Uns segundos depois os pacotes param, para nada ficar girando à toa.
 */
import { required, reserveWidth, scene, tween, wait } from "@/scripts/motion";

const route = required(document, "[data-network]");
const local = required(route, "[data-link='local'] .wire");
const net = required(route, "[data-link='net'] .wire");
const msNet = required(route, "[data-ms-net]");
const tagNet = required(route, "[data-tag-net]");
const load = required(route, "[data-load]");
const mbps = required(route, "[data-mbps]");
const verdict = required(route, "[data-verdict]");

const IDLE_MS = 18;
const FULL_MS = 142;
const MBPS = 486;

reserveWidth(msNet, "142");

const packets = (wire: HTMLElement) =>
  [...wire.querySelectorAll("i")].flatMap((i) => i.getAnimations());

function rate(wire: HTMLElement, value: number): void {
  for (const a of packets(wire)) a.updatePlaybackRate(value);
}

function running(on: boolean): void {
  route.style.setProperty("--run", on ? "running" : "paused");
}

let run = 0;

function reset(): void {
  run++;
  route.dataset["state"] = "start";
  route.classList.remove("full");
  running(false);
  rate(local, 1);
  rate(net, 1);
  msNet.textContent = String(IDLE_MS);
  tagNet.textContent = "conexão parada";
  load.style.setProperty("--p", "0");
  mbps.textContent = "0\u00a0Mbps";
}

async function play(): Promise<void> {
  reset();
  const id = run;
  running(true);
  await wait(2000);
  if (id !== run) return;

  // o download começa: a barra enche, a fila cresce e a latência sobe junto
  route.classList.add("full");
  tagNet.textContent = "conexão cheia";
  rate(net, 0.35);
  await tween(2600, (p) => {
    if (id !== run) return;
    load.style.setProperty("--p", p.toFixed(3));
    mbps.textContent = `${Math.round(MBPS * p)}\u00a0Mbps`;
    msNet.textContent = String(Math.round(IDLE_MS + (FULL_MS - IDLE_MS) * p));
  });
  if (id !== run) return;

  delete route.dataset["state"];
  verdict.animate([{ clipPath: "inset(0 0 100% 0)" }, { clipPath: "inset(0 0 0 0)" }], {
    duration: 420,
    easing: "cubic-bezier(0.23, 1, 0.32, 1)",
  });

  await wait(5000);
  if (id === run) running(false);
}

scene(route, { reset, play: () => void play() });
