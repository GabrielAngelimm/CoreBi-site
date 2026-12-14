/**
 * Rede: o teste de exemplo, calmo e na ordem do app. O PC acende, o fio corre até o roteador e
 * o roteador responde: o contorno acende, uma onda leve sai dele e o tempo aparece. Depois o
 * mesmo até a internet, um pouco mais devagar, porque fica mais longe. Com o caminho medido, o
 * download sobe até o valor e assenta; depois o upload. No fim, a frase do veredito.
 */
import { networkTest as t } from "@/data/network";
import { ARRIVE, required, reserveWidth, scene, tween, wait } from "@/scripts/motion";

const test = required(document, "[data-network]");
const pc = required(test, "[data-node='pc']");
const router = required(test, "[data-node='router']");
const net = required(test, "[data-node='net']");
const fill = {
  router: required(test, "[data-fill='router']"),
  net: required(test, "[data-fill='net']"),
};
const ms = {
  router: required(router, "[data-ms]"),
  net: required(net, "[data-ms]"),
};
const speed = {
  down: required(test, "[data-speed='down']"),
  up: required(test, "[data-speed='up']"),
};
const verdict = required(test, "[data-verdict]");

/** O sinal no fio: sai sem tranco e chega devagar (easeInOutQuad). */
const TRAVEL = "cubic-bezier(0.45, 0, 0.55, 1)";
/** O ping ainda não medido: um traço curto, mais estreito que um algarismo. */
const DASH = "–";

/** Quanto tempo cada passo leva, em ms. O teste inteiro fica perto de 6 s. */
const TIME = {
  start: 200,
  leave: 200,
  toRouter: 780,
  afterRouter: 240,
  toNet: 940,
  afterNet: 320,
  download: 1250,
  between: 160,
  upload: 1200,
  beforeVerdict: 200,
  verdict: 560,
};

reserveWidth(ms.router, String(t.ping.router));
reserveWidth(ms.net, String(t.ping.internet));
reserveWidth(speed.down, String(t.speed.download));
reserveWidth(speed.up, String(t.speed.upload));

let run = 0;
let moving: Animation[] = [];

/** Escreve um tempo de ping; o traço fica apagado até a resposta chegar. */
function show(el: HTMLElement, text: string): void {
  el.textContent = text;
  el.toggleAttribute("data-empty", text === DASH);
}

/** Acende um ponto; quem respondeu solta uma onda leve, que some enquanto cresce. */
function light(node: HTMLElement): void {
  node.dataset["lit"] = "";
  const wave = node.querySelector<HTMLElement>("[data-wave]");
  if (!wave) return;
  moving.push(
    wave.animate(
      [
        { opacity: 0.27, transform: "scale(1)" },
        { opacity: 0, transform: "scale(1.32)" },
      ],
      { duration: 900, easing: ARRIVE },
    ),
  );
}

/** O fio acende de um ponto até o outro: a luz entra pela esquerda e para ao encostar no próximo. */
async function travel(el: HTMLElement, duration: number): Promise<void> {
  const go = el.animate([{ transform: "translateX(-100%)" }, { transform: "translateX(0)" }], {
    duration,
    easing: TRAVEL,
    fill: "forwards",
  });
  moving.push(go);
  await go.finished.catch(() => undefined);
}

/** A resposta chega: o traço vira o tempo medido, que sobe um pouco ao aparecer. */
function answer(el: HTMLElement, value: number): void {
  show(el, String(value));
  moving.push(
    el.animate(
      [
        { opacity: 0, transform: "translateY(4px)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 500, easing: ARRIVE },
    ),
  );
}

/** Uma velocidade sobe do zero e assenta no valor medido. */
function measure(el: HTMLElement, target: number, duration: number, id: number): Promise<void> {
  return tween(duration, (p) => {
    const next = String(Math.round(target * p));
    if (id === run && el.textContent !== next) el.textContent = next;
  });
}

function reset(): void {
  run++;
  for (const a of moving) a.cancel();
  moving = [];
  test.dataset["state"] = "start";
  for (const node of [pc, router, net]) delete node.dataset["lit"];
  show(ms.router, DASH);
  show(ms.net, DASH);
  speed.down.textContent = "0";
  speed.up.textContent = "0";
}

async function play(): Promise<void> {
  reset();
  const id = run;
  const alive = () => id === run;
  await wait(TIME.start);
  if (!alive()) return;

  // 1. o PC acende e o sinal vai até o roteador, que responde
  test.dataset["state"] = "ping";
  light(pc);
  await wait(TIME.leave);
  if (!alive()) return;
  await travel(fill.router, TIME.toRouter);
  if (!alive()) return;
  light(router);
  answer(ms.router, t.ping.router);
  await wait(TIME.afterRouter);
  if (!alive()) return;

  // 2. do roteador até a internet, um pouco mais devagar: ela fica mais longe
  await travel(fill.net, TIME.toNet);
  if (!alive()) return;
  light(net);
  answer(ms.net, t.ping.internet);
  await wait(TIME.afterNet);
  if (!alive()) return;

  // 3. a velocidade: o download, depois o upload
  test.dataset["state"] = "down";
  await measure(speed.down, t.speed.download, TIME.download, id);
  if (!alive()) return;
  await wait(TIME.between);
  if (!alive()) return;
  test.dataset["state"] = "up";
  await measure(speed.up, t.speed.upload, TIME.upload, id);
  if (!alive()) return;
  await wait(TIME.beforeVerdict);
  if (!alive()) return;

  // 4. o veredito; depois, o estado final é o do HTML
  const done = verdict.animate(
    [
      { opacity: 0, transform: "translateY(4px)" },
      { opacity: 1, transform: "none" },
    ],
    { duration: TIME.verdict, easing: ARRIVE, fill: "forwards" },
  );
  moving.push(done);
  await done.finished.catch(() => undefined);
  if (!alive()) return;
  delete test.dataset["state"];
  for (const a of moving) a.cancel();
  moving = [];
}

scene(test, { reset, play: () => void play() });
