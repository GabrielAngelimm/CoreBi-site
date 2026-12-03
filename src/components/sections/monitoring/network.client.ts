/**
 * Rede: a simulação do teste, nas fases do app. Os pings vão e voltam ao mesmo tempo, um até o
 * roteador e outro até a internet, e cada volta traz uma amostra até o tempo assentar. Depois a
 * fileira de pacotes corre da internet para o PC (download) e do PC para a internet (upload),
 * mais rápida quanto maior a velocidade, enquanto o número sobe e se acomoda. No fim, o veredito.
 */
import { networkTest as t, type NetworkPhase } from "@/data/network";
import { required, reserveWidth, scene, tween, wait } from "@/scripts/motion";

const test = required(document, "[data-network]");
const track = required(test, "[data-track]");
const flow = required(test, "[data-flow]");
const stream = required(test, "[data-stream]");
const pings = {
  router: required(test, "[data-ping='router']"),
  net: required(test, "[data-ping='net']"),
};
const ms = {
  router: required(test, "[data-ms='router']"),
  net: required(test, "[data-ms='net']"),
};
const speed = {
  down: required(test, "[data-speed='down']"),
  up: required(test, "[data-speed='up']"),
};
const phases = [...test.querySelectorAll<HTMLElement>("[data-phase]")];

/** Ida e volta sem demorar nas pontas: a parte lenta fica escondida atrás dos pontos. */
const PING = "cubic-bezier(0.45, 0, 0.55, 1)";
const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
/** O ping ainda não medido: um traço curto, mais estreito que um algarismo, para o "ms" não andar. */
const DASH = "\u2013";

/** Escreve um tempo de ping; o traço fica apagado até a primeira volta chegar. */
function show(el: HTMLElement, text: string): void {
  el.textContent = text;
  el.toggleAttribute("data-empty", text === DASH);
}

reserveWidth(ms.router, String(t.router.ms));
reserveWidth(ms.net, String(t.internet.ms));
reserveWidth(speed.down, String(t.download));
reserveWidth(speed.up, String(t.upload));

let run = 0;
let moving: Animation[] = [];

const period = () => parseFloat(getComputedStyle(test).getPropertyValue("--period")) || 28;
const phaseEl = (key: NetworkPhase) => phases.find((p) => p.dataset["phase"] === key);

/** Troca a frase da linha de estado: a nova entra subindo um pouco, sem empurrar nada. */
function phase(key: NetworkPhase): void {
  if (key === "done") delete test.dataset["state"];
  else test.dataset["state"] = key;
  phaseEl(key)?.animate(
    [
      { opacity: 0, transform: "translateY(4px)", filter: "blur(2px)" },
      { opacity: 1, transform: "none", filter: "blur(0)" },
    ],
    { duration: 280, easing: EASE_OUT },
  );
}

/** Um ping de ida e volta por amostra; cada volta atualiza o tempo embaixo do destino. */
async function bounce(
  dot: HTMLElement,
  out: HTMLElement,
  distance: number,
  leg: number,
  samples: readonly number[],
  id: number,
): Promise<void> {
  for (const sample of samples) {
    if (id !== run) return;
    // na volta o rastro vira junto, atrás do ponto de destino, onde ninguém vê
    const trip = dot.animate(
      [
        { transform: "translateX(0) scaleX(1)", easing: PING },
        { transform: `translateX(${distance}px) scaleX(1)`, offset: 0.5 },
        { transform: `translateX(${distance}px) scaleX(-1)`, offset: 0.5, easing: PING },
        { transform: "translateX(0) scaleX(-1)" },
      ],
      { duration: leg * 2 },
    );
    moving.push(trip);
    await trip.finished.catch(() => undefined);
    if (id !== run) return;
    show(out, String(sample));
  }
}

/**
 * Uma fase de velocidade: os pacotes aparecem e correm na direção certa, mais rápidos quanto
 * maior o número, que sobe depressa (como a conexão pegando embalo) e se acomoda no valor final.
 */
async function transfer(
  out: HTMLElement,
  target: number,
  toPc: boolean,
  top: number,
  id: number,
): Promise<void> {
  const step = period();
  stream.dataset["stream"] = toPc ? "left" : "right";
  const loop = stream.animate(
    [{ transform: "translateX(0)" }, { transform: `translateX(${toPc ? -step : step}px)` }],
    { duration: 110, iterations: Infinity },
  );
  loop.playbackRate = 0.15;
  moving.push(loop);
  moving.push(flow.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, fill: "forwards" }));

  await tween(
    2200,
    (p) => {
      if (id !== run) return;
      const rise = 1 - Math.pow(1 - Math.min(1, p / 0.8), 3);
      // perto do fim o valor ainda oscila um pouco, como a medição de verdade, e então assenta
      const wobble = p < 1 ? Math.sin(p * 47) * 0.014 * Math.min(1, (1 - p) * 5) * rise : 0;
      const value = target * (rise + wobble);
      out.textContent = String(Math.round(value));
      loop.playbackRate = 0.15 + (top - 0.15) * (value / target);
    },
    (x) => x,
  );
  if (id !== run) return;
  out.textContent = String(target);
  await wait(250);
  if (id !== run) return;
  const fade = flow.animate([{ opacity: 1 }, { opacity: 0 }], {
    duration: 320,
    easing: "ease",
    fill: "forwards",
  });
  moving.push(fade);
  await fade.finished.catch(() => undefined);
  loop.cancel();
}

function reset(): void {
  run++;
  for (const a of moving) a.cancel();
  moving = [];
  test.dataset["state"] = "ready";
  // o ping ainda não medido é um traço; a velocidade começa do zero, como num teste de verdade
  show(ms.router, DASH);
  show(ms.net, DASH);
  speed.down.textContent = "0";
  speed.up.textContent = "0";
}

async function play(): Promise<void> {
  reset();
  const id = run;
  await wait(500);
  if (id !== run) return;

  // 1. o ping: um até o roteador, outro até a internet, ao mesmo tempo
  phase("latency");
  const width = track.getBoundingClientRect().width;
  await Promise.all([
    bounce(pings.router, ms.router, width / 2, 300, t.router.samples, id),
    bounce(pings.net, ms.net, width, 400, t.internet.samples, id),
  ]);
  if (id !== run) return;
  show(ms.router, String(t.router.ms));
  show(ms.net, String(t.internet.ms));
  await wait(350);
  if (id !== run) return;

  // 2. o download: da internet para o PC
  phase("download");
  await transfer(speed.down, t.download, true, 1, id);
  if (id !== run) return;
  await wait(200);
  if (id !== run) return;

  // 3. o upload: do PC para a internet, mais devagar, como a velocidade
  phase("upload");
  await transfer(speed.up, t.upload, false, t.upload / t.download, id);
  if (id !== run) return;
  await wait(250);
  if (id !== run) return;

  // o veredito: o estado final é o do HTML
  phase("done");
}

scene(test, { reset, play: () => void play() });
