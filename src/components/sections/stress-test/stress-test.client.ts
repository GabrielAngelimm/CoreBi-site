/**
 * Teste de carga: as duas faixas começam vazias e as listras se levantam juntas, no mesmo
 * relógio, como dois PCs rodando o teste lado a lado. A ponta de cada faixa anda com o tempo;
 * cada listra nasce do pé quando a ponta passa por ela e assenta na sua altura, e a temperatura
 * ao lado acompanha. O PC de cooler fraco encosta no teto aos 3:10: a faixa dele para ali e a
 * frase aparece embaixo. O de cooler bom segue até os 10 minutos. Os 10 minutos do teste passam
 * em 6,4 s, com a largada e a chegada macias.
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
    bars: [...el.querySelectorAll<HTMLElement>("[data-bar]")],
    head: required(el, "[data-head]"),
    temp: required(el, "[data-temp]"),
    note: required(el, "[data-note]"),
    ended: false,
  };
});

type Row = (typeof rows)[number];

const { steps, stripe } = stress;
const RUN_MS = 6400;
/** Quantos passos do teste cabem numa listra, e quantos ela leva para crescer até a altura. */
const PER = stripe / 5;
const GROW = 5;
const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";

for (const row of rows) reserveWidth(row.temp, "88,8");

/** Tempo do teste com a largada e a chegada macias: anda reto no meio, como um relógio. */
const glide = (t: number) => t - (Math.sin(2 * Math.PI * t) / (2 * Math.PI)) * 0.3;

/** Crescer: sai rápido do pé e assenta macio na altura. */
const rise = (k: number) => 1 - (1 - k) ** 3;

/** Põe a faixa no passo `at` (fracionário), sem passar de onde o teste dela terminou. */
function place(row: Row, at: number): void {
  const reached = Math.min(at, row.data.stop ?? steps);
  const share = (reached / steps) * 100;
  row.head.style.transform = `translateX(${share.toFixed(3)}%)`;
  // cada listra começa a crescer quando a ponta passa pelo começo do trecho dela
  row.bars.forEach((bar, i) => {
    const k = Math.min(1, Math.max(0, (at - i * PER) / GROW));
    const scale = rise(k).toFixed(3);
    if (bar.style.scale !== `1 ${scale}`) bar.style.scale = `1 ${scale}`;
  });
  row.temp.textContent = decimal(sample(row.data.cpu, reached));
}

/** O fim de uma faixa: o estado novo e a frase embaixo, que sobe de leve ao aparecer. */
function end(row: Row, state: "stop" | "done"): void {
  row.ended = true;
  row.el.dataset["state"] = state;
  row.note.animate(
    [
      { opacity: 0, transform: "translateY(4px)" },
      { opacity: 1, transform: "none" },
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
        // a faixa que parou continua sendo posta: as últimas listras dela terminam de crescer
        place(row, at);
        const stop = row.data.stop;
        if (!row.ended && stop !== null && at >= stop) end(row, "stop");
      }
    },
    glide,
  );
  if (id !== token) return;
  for (const row of rows) if (!row.ended) end(row, "done");
  // as últimas listras terminam de crescer; então a cena dá lugar ao HTML, que é esse fim
  await tween(260, (p) => {
    if (id !== token) return;
    for (const row of rows) place(row, steps + p * GROW);
  });
  if (id !== token) return;
  for (const row of rows) for (const bar of row.bars) bar.style.scale = "";
}

scene(figure, {
  reset,
  play: () => {
    reset();
    void play(token);
  },
  threshold: 0.35,
});
