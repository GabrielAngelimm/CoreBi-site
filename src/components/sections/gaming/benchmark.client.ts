/**
 * Benchmark: as duas raias crescem juntas, na mesma curva e no mesmo tempo, com os pontos
 * contando ao lado. Como o "depois" vai mais longe, ele abre vantagem ao vivo. Quando as duas
 * param, o trecho a mais acende da esquerda para a direita e, enquanto ele termina de acender, o
 * "+12,6 %" sobe no mesmo sentido, um caractere depois do outro, saindo de um leve desfoque e já
 * no valor final: nada de número pulando. A onda aperta no fim, então o número assenta inteiro,
 * de uma vez, e a frase do lado vem logo atrás.
 */
import { integer } from "@/lib/format";
import { required, reserveWidth, scene, tween, wait } from "@/scripts/motion";

const race = required(document, "[data-bench]");
const bars = {
  before: required(race, "[data-bar='before']"),
  after: required(race, "[data-bar='after']"),
};
const scores = [...race.querySelectorAll<HTMLElement>("[data-score]")];
const extra = required(race, "[data-extra]");
const chars = [...required(race, "[data-gain]").querySelectorAll<HTMLElement>(".ch")];
const say = required(race, "[data-say]");
const RUN_MS = 1800;
const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
// o ganho chega como algo que assenta: rápido no começo e com uma cauda longa e macia
const SETTLE = "cubic-bezier(0.22, 0.72, 0.26, 1)";

for (const s of scores) reserveWidth(s, s.textContent?.trim() ?? "");

let run = 0;
let running: Animation[] = [];

function reset(): void {
  run++;
  for (const a of running) a.cancel();
  running = [];
  race.dataset["state"] = "start";
  for (const s of scores) s.textContent = "0";
}

async function play(): Promise<void> {
  reset();
  const id = run;
  await wait(200);
  if (id !== run) return;
  race.dataset["state"] = "race";

  const ratio = (key: "before" | "after") => getComputedStyle(race).getPropertyValue(`--${key}`);
  for (const key of ["before", "after"] as const) {
    running.push(
      bars[key].animate([{ transform: "scaleX(0)" }, { transform: `scaleX(${ratio(key)})` }], {
        duration: RUN_MS,
        easing: "cubic-bezier(0.33, 1, 0.68, 1)",
      }),
    );
  }
  const finals = scores.map((s) => Number(s.dataset["final"]));
  // os números seguem a mesma desaceleração das barras
  await tween(
    RUN_MS,
    (p) => {
      if (id !== run) return;
      scores.forEach((s, i) => (s.textContent = integer((finals[i] ?? 0) * p)));
    },
    (t) => 1 - Math.pow(1 - t, 3),
  );
  if (id !== run) return;

  delete race.dataset["state"];
  // o trecho a mais acende da esquerda para a direita
  running.push(
    extra.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)" }], {
      duration: 560,
      easing: EASE_OUT,
      fill: "backwards",
    }),
  );
  // o ganho sobe caractere por caractere, da esquerda para a direita. O intervalo entre um e
  // outro encurta (48, 42, 36... ms), então a onda alcança o fim e o número fecha junto
  let at = 140;
  chars.forEach((ch, i) => {
    running.push(
      ch.animate(
        [
          { opacity: 0, transform: "translateY(0.22em)", filter: "blur(1px)" },
          { opacity: 1, transform: "translateY(0)", filter: "blur(0px)" },
        ],
        { duration: 620, delay: at, easing: SETTLE, fill: "backwards" },
      ),
    );
    at += Math.max(24, 48 - i * 6);
  });
  running.push(
    say.animate(
      [
        { opacity: 0, transform: "translateY(4px)", filter: "blur(1px)" },
        { opacity: 1, transform: "translateY(0)", filter: "blur(0px)" },
      ],
      { duration: 700, delay: at + 100, easing: SETTLE, fill: "backwards" },
    ),
  );
}

scene(race, { reset, play: () => void play() });
