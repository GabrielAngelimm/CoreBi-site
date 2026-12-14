import { level, sample, scenarios, series, stress } from "@/data/stress";
import { clock, decimal } from "@/lib/format";
import { required, scene, tween } from "@/scripts/motion";

const figure = required(document, "[data-stress]");
const time = required(figure, "[data-clock]");
const runs = scenarios.map((s) => {
  const el = required(figure, `[data-run="${s.key}"]`);
  return {
    el,
    ...series(s),
    trace: required(figure, `[data-trace="${s.key}"]`),
    temp: required(el, "[data-temp]"),
  };
});

// O recorte e o ponto de leitura usam a mesma escala de tempo, inclusive no corte.
// A curva avança a cada quadro. As leituras mudam em intervalos legíveis.
let lastReading = -1;
function draw(p: number) {
  const at = p * stress.steps;
  const update = p === 0 || p === 1 || at - lastReading >= 2;
  if (update) {
    lastReading = at;
    time.textContent = clock(at * stress.secondsPerStep);
  }
  for (const { el, stop, cpu, trace, temp } of runs) {
    if (p > 0 && el.dataset["state"] === "stop") continue;
    const end = stop ?? stress.steps;
    const step = Math.min(at, end);
    const value = sample(cpu, step);
    trace.style.setProperty("--x", (step / stress.steps) * 100 + "%");
    trace.style.setProperty("--y", level(value) * 100 + "%");
    if (update || at >= end) {
      const text = decimal(value);
      if (temp.textContent !== text) temp.textContent = text;
    }
    if (at >= end) {
      el.dataset["state"] = stop === null ? "done" : "stop";
      if (stop !== null) figure.removeAttribute("data-running");
    }
  }
}
function reset() {
  figure.setAttribute("data-running", "");
  for (const { el } of runs) el.dataset["state"] = "run";
  draw(0);
}
scene(figure, {
  threshold: 0.35,
  reset,
  play() {
    reset();
    void tween(5400, draw, (t) => t - (0.48 * Math.sin(2 * Math.PI * t)) / (2 * Math.PI));
  },
});
