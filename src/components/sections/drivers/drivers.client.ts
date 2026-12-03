/**
 * Drivers: os quatro passos correm em uns dois segundos e meio. A linha enche de um passo ao
 * outro, o backup e o download contam, as ventoinhas giram enquanto há trabalho e desaceleram
 * no fim (como a ventoinha de verdade, sem parar seco). Então os rolos do contador giram da
 * versão instalada até a nova, um depois do outro, da direita para a esquerda.
 */
import { required, reserveWidth, scene, tween, wait } from "@/scripts/motion";

const rig = required(document, "[data-drivers]");
const fill = required(rig, "[data-rail]");
const steps = [...rig.querySelectorAll<HTMLLIElement>("li")];
const rolls = [...rig.querySelectorAll<HTMLElement>(".roll")];
const fans = [...rig.querySelectorAll<SVGGElement>("[data-fan]")];
const was = required(rig, "[data-was]");
const last = steps.length - 1;
const vertical = matchMedia("(max-width: 560px)");

const details = steps.map((s) => required(s, "[data-detail]"));
const texts = details.map((d) => d.textContent?.trim() ?? "");
details.forEach((d, i) => reserveWidth(d, texts[i] ?? ""));

let run = 0;
let spin: Animation[] = [];

const strip = (roll: HTMLElement) => required(roll, ".strip");

function rail(progress: number, ms: number): void {
  fill.style.transitionDuration = `${ms}ms`;
  fill.style.transform = vertical.matches ? `scaleY(${progress})` : `scaleX(${progress})`;
}

function reset(): void {
  run++;
  rig.dataset["state"] = "start";
  for (const a of spin) a.cancel();
  spin = [];
  steps.forEach((s) => (s.className = ""));
  rail(0, 0);
  for (const roll of rolls) {
    const el = strip(roll);
    el.style.transition = "none";
    el.style.setProperty("--n", roll.dataset["from"] ?? "0");
  }
}

async function play(): Promise<void> {
  reset();
  const id = run;
  await wait(250);
  if (id !== run) return;

  // as ventoinhas pegam velocidade em 400 ms e ficam girando enquanto o trabalho dura
  spin = fans.map((fan) =>
    fan.animate([{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }], {
      duration: 700,
      iterations: Infinity,
    }),
  );
  for (const a of spin) a.playbackRate = 0.3;
  void tween(400, (p) => spin.forEach((a) => (a.playbackRate = 0.3 + 0.7 * p)));

  for (const [i, step] of steps.entries()) {
    if (id !== run) return;
    const ms = Number(step.dataset["ms"]);
    const total = Number(step.dataset["count"] ?? (i === 0 ? 214 : 0));
    const detail = details[i];
    step.className = "busy";
    if (i > 0) rail(i / last, ms);
    if (total > 0 && detail) {
      const unit = (texts[i] ?? "").replace(/^[\d.]+/, "");
      await tween(ms, (t) => (detail.textContent = `${Math.round(t * total)}${unit}`));
      detail.textContent = texts[i] ?? "";
    } else {
      await wait(ms);
    }
    step.className = "done";
  }
  if (id !== run) return;

  // fim do trabalho: as ventoinhas desaceleram até parar, e os rolos giram até a versão nova
  void tween(900, (p) => spin.forEach((a) => (a.playbackRate = Math.max(0.001, 1 - p))));
  delete rig.dataset["state"];
  rolls
    .slice()
    .reverse()
    .forEach((roll, i) => {
      const el = strip(roll);
      const from = Number(roll.dataset["from"]);
      const to = Number(roll.dataset["to"]);
      el.style.transition = `transform 900ms cubic-bezier(0.77, 0, 0.175, 1) ${i * 90}ms`;
      el.style.setProperty("--n", String(to < from ? to + 10 : to));
    });
  // a versão antiga aparece em cima, já riscada, quando os rolos assentam
  was.animate(
    [
      { opacity: 0, transform: "translateY(4px)" },
      { opacity: 1, transform: "none" },
    ],
    {
      duration: 300,
      delay: 700,
      easing: "cubic-bezier(0.23, 1, 0.32, 1)",
      fill: "backwards",
    },
  );
  await wait(900 + rolls.length * 90 + 100);
  if (id !== run) return;
  for (const a of spin) a.pause();
  // os rolos que passaram do 9 voltam para a primeira volta da fita, sem animar
  for (const roll of rolls) {
    const el = strip(roll);
    el.style.transition = "none";
    el.style.setProperty("--n", roll.dataset["to"] ?? "0");
  }
}

scene(rig, { reset, play: () => void play() });
