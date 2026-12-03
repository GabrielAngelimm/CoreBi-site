/**
 * Benchmark: as duas raias crescem juntas, na mesma curva e no mesmo tempo, com os pontos
 * contando ao lado. Como o "depois" vai mais longe, ele abre vantagem ao vivo. Quando as duas
 * param, o trecho a mais acende da esquerda para a direita e, enquanto ele acende, o ganho sobe
 * de dentro da própria linha, já no valor final: nada de número pulando, só o "+12,6 %"
 * chegando devagar e assentando. A frase do lado vem logo atrás.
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
const gain = required(race, "[data-gain]");
const say = required(race, "[data-say]");
const RUN_MS = 1800;
const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
// o ganho chega como algo que assenta: rápido no começo e com uma cauda longa e macia
const SETTLE = "cubic-bezier(0.16, 1, 0.3, 1)";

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
  await wait(300);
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
  // o ganho sobe de uma fenda na altura da sua linha de base: o recorte de baixo acompanha o
  // deslocamento, então ele aparece no lugar, sem cruzar nada. A folga de 0,2em em volta deixa a
  // vírgula e o "%" inteiros até o fim, para nada mudar quando o recorte sai.
  running.push(
    gain.animate(
      [
        {
          opacity: 0,
          transform: "translateY(0.55em)",
          clipPath: "inset(-0.2em -0.2em 0.55em -0.2em)",
        },
        { opacity: 1, offset: 0.45 },
        { opacity: 1, transform: "translateY(0)", clipPath: "inset(-0.2em -0.2em -0.2em -0.2em)" },
      ],
      { duration: 900, delay: 200, easing: SETTLE, fill: "backwards" },
    ),
  );
  running.push(
    say.animate(
      [
        { opacity: 0, transform: "translateY(8px)", filter: "blur(2px)" },
        { opacity: 1, transform: "translateY(0)", filter: "blur(0px)" },
      ],
      { duration: 700, delay: 380, easing: SETTLE, fill: "backwards" },
    ),
  );
}

scene(race, { reset, play: () => void play() });
