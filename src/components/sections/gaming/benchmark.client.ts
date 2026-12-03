/**
 * Benchmark: as duas raias crescem juntas, na mesma curva e no mesmo tempo, com os pontos
 * contando ao lado. Como o "depois" vai mais longe, ele abre vantagem ao vivo. Quando as duas
 * param, o trecho a mais acende da esquerda para a direita e o ganho aparece.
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
const result = required(race, "[data-result]");
const RUN_MS = 1800;
const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";

for (const s of scores) reserveWidth(s, s.textContent?.trim() ?? "");

let run = 0;

function reset(): void {
  run++;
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
    bars[key].animate([{ transform: "scaleX(0)" }, { transform: `scaleX(${ratio(key)})` }], {
      duration: RUN_MS,
      easing: "cubic-bezier(0.33, 1, 0.68, 1)",
    });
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
  const open = [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }];
  extra.animate(open, { duration: 380, easing: EASE_OUT, fill: "backwards" });
  result.animate([{ clipPath: "inset(0 0 0 100%)" }, { clipPath: "inset(0 0 0 0)" }], {
    duration: 420,
    delay: 140,
    easing: EASE_OUT,
    fill: "backwards",
  });
}

scene(race, { reset, play: () => void play() });
