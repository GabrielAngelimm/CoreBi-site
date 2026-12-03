/**
 * Teste de carga: as duas faixas começam vazias e são pintadas juntas, no mesmo relógio, como
 * dois PCs rodando o teste lado a lado. A ponta de cada faixa anda com o tempo, e a temperatura
 * ao lado acompanha a listra que está nascendo. O PC de cooler fraco bate o corte aos 3:10: a
 * faixa dele para ali, a ponta fica vermelha e a frase aparece embaixo. O de cooler bom segue
 * até os 10 minutos. Os 10 minutos do teste passam em 6,4 s, com a largada e a chegada macias.
 */
import { sample, scenarios, series, stress } from "@/data/stress";
import { clock, decimal } from "@/lib/format";
import { required, reserveWidth, scene, tween, wait } from "@/scripts/motion";

const figure = required(document, "[data-stress]");
const time = required(figure, "[data-clock]");

const rows = scenarios.map((s) => {
  const el = required(figure, `[data-run="${s.key}"]`);
  return {
    el,
    data: series(s),
    paint: required(el, "[data-paint]"),
    head: required(el, "[data-head]"),
    temp: required(el, "[data-temp]"),
    note: required(el, "[data-note]"),
    ended: false,
  };
});

type Row = (typeof rows)[number];

const { cut, steps } = stress;
const RUN_MS = 6400;
const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";

for (const row of rows) reserveWidth(row.temp, "88,8");

/** Tempo do teste com a largada e a chegada macias: anda reto no meio, como um relógio. */
const glide = (t: number) => t - (Math.sin(2 * Math.PI * t) / (2 * Math.PI)) * 0.3;

/** Põe a faixa no passo `at` (fracionário), sem passar de onde o teste dela terminou. */
function place(row: Row, at: number): void {
  const reached = Math.min(at, row.data.stop ?? steps);
  const share = (reached / steps) * 100;
  row.paint.style.clipPath = `inset(0 ${(100 - share).toFixed(3)}% 0 0)`;
  row.head.style.transform = `translateX(${share.toFixed(3)}%)`;
  const t = sample(row.data.cpu, reached);
  row.temp.textContent = decimal(t);
  if (t >= cut - 5) row.el.dataset["heat"] = "hot";
  else delete row.el.dataset["heat"];
}

/** O fim de uma faixa: o estado novo e a frase embaixo, que sobe de leve ao aparecer. */
function end(row: Row, state: "stop" | "done"): void {
  row.ended = true;
  row.el.dataset["state"] = state;
  row.note.animate(
    [
      { opacity: 0, transform: "translateY(4px)", filter: "blur(2px)" },
      { opacity: 1, transform: "none", filter: "blur(0)" },
    ],
    { duration: 360, easing: EASE_OUT },
  );
}

let token = 0;

/** As duas faixas vazias, no 0:00. */
function reset(): void {
  token++;
  for (const row of rows) {
    row.ended = false;
    row.el.dataset["state"] = "run";
    place(row, 0);
  }
  time.textContent = clock(0);
}

async function play(id: number): Promise<void> {
  await wait(400);
  if (id !== token) return;
  await tween(
    RUN_MS,
    (p) => {
      if (id !== token) return;
      const at = p * steps;
      time.textContent = clock(at * 5);
      for (const row of rows) {
        if (row.ended) continue;
        place(row, at);
        const stop = row.data.stop;
        if (stop !== null && at >= stop) end(row, "stop");
      }
    },
    glide,
  );
  if (id !== token) return;
  for (const row of rows) if (!row.ended) end(row, "done");
}

scene(figure, {
  reset,
  play: () => {
    reset();
    void play(token);
  },
  threshold: 0.35,
});
