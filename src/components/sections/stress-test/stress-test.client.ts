/**
 * Teste de carga: o mostrador conta a história de dois PCs. O de cooler fraco corre para a
 * borda e encosta no corte aos 3:10: a ponta fica vermelha, solta um aro e o teste para. Depois
 * de um respiro, a cena volta pela própria linha até o começo (a linha recolhe, as marcas
 * apagam, os números descem) e roda o PC de cooler bom, que dá a volta inteira. O tempo do
 * teste corre a um passo (5 s) a cada 52 ms; a linha, as marcas acesas e a ponta andam juntos,
 * pelo mesmo ângulo.
 */
import { captions, scenarios, series, stress } from "@/data/stress";
import { clock, decimal } from "@/lib/format";
import { required, reserveWidth, scene, tween, wait } from "@/scripts/motion";
import { point, sample, wedge } from "./spiral";

const rig = required(document, "[data-stress]");
const traces = [...rig.querySelectorAll<HTMLElement>("[data-trace]")];
const lit = required(rig, "[data-lit]");
const head = required<SVGGElement>(rig, "[data-head]");
const ping = required<SVGCircleElement>(rig, "[data-ping]");
const temp = required(rig, "[data-temp]");
const time = required(rig, "[data-clock]");
const who = required(rig, "[data-who]");
const what = required(rig, "[data-what]");

const { cut, steps } = stress;
const STEP_MS = 52;
const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
const runs = scenarios.map((s) => series(s));

reserveWidth(temp, "88,8");

/** Tempo do teste com a largada e a chegada macias: anda reto no meio, como um relógio. */
const glide = (t: number) => t - (Math.sin(2 * Math.PI * t) / (2 * Math.PI)) * 0.3;
const EASE_IN_OUT = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Põe o PC `index` no passo `at` (fracionário): linha, marcas, ponta e números. */
function draw(index: number, at: number): void {
  const run = runs[index];
  if (!run) return;
  const t = sample(run.cpu, at);
  const share = at / steps;
  const [x, y] = point(at, t);
  head.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)`;
  const trace = traces[index];
  if (trace) trace.style.clipPath = wedge(share);
  lit.style.clipPath = wedge(share, 0.02);
  temp.textContent = decimal(t);
  time.textContent = clock(at * 5);
  if (t >= cut - 5) rig.dataset["heat"] = "hot";
  else delete rig.dataset["heat"];
}

/** Troca a legenda, abrindo o texto novo da esquerda para a direita. */
function say(label: string, text: string, animate = true): void {
  who.textContent = `${label}:`;
  what.textContent = text;
  if (!animate) return;
  what.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], {
    duration: 420,
    easing: EASE_OUT,
  });
}

function begin(index: number): void {
  rig.dataset["run"] = String(index);
  delete rig.dataset["state"];
  say(scenarios[index]?.label ?? "", captions.running, false);
  draw(index, 0);
}

let token = 0;

/** Roda o PC `index` do passo 0 até o fim dele (o corte ou os 10 minutos). */
async function run(index: number, id: number): Promise<boolean> {
  const data = runs[index];
  if (!data) return false;
  const end = data.stop ?? steps;
  // sem o fim macio quando o teste é cortado: a parada é seca, como a do app
  const ease = data.stop === null ? glide : (t: number) => glide(t * 0.5) * 2;
  await tween(end * STEP_MS, (p) => id === token && draw(index, p * end), ease);
  return id === token;
}

async function story(id: number): Promise<void> {
  const [weak, good] = runs;
  if (!weak || !good || weak.stop === null) return;

  // 1. cooler fraco: corre para a borda e para no corte
  begin(0);
  await wait(450);
  if (id !== token) return;
  if (!(await run(0, id))) return;
  rig.dataset["state"] = "stop";
  say(scenarios[0].label, captions.stopped(weak.stop));
  ping.animate(
    [
      { transform: "scale(1)", opacity: 0.9 },
      { transform: "scale(3.4)", opacity: 0 },
    ],
    { duration: 900, easing: EASE_OUT },
  );
  await wait(2800);
  if (id !== token) return;

  // 2. volta pela própria linha até o começo
  delete rig.dataset["state"];
  say(scenarios[1].label, captions.running);
  const from = weak.stop;
  await tween(1100, (p) => id === token && draw(0, from * (1 - p)), EASE_IN_OUT);
  if (id !== token) return;

  // 3. cooler bom: a volta inteira, longe da borda
  begin(1);
  await wait(300);
  if (id !== token) return;
  if (!(await run(1, id))) return;
  rig.dataset["state"] = "done";
  const peak = Math.round(Math.max(...good.cpu));
  say(scenarios[1].label, captions.done(peak));
}

scene(rig, {
  reset: () => {
    token++;
    begin(0);
  },
  play: () => void story(++token),
  threshold: 0.35,
});
