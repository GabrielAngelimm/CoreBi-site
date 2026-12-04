/**
 * Sensores: a placa aparece e um feixe de raio-x desce por ela, de ponta a ponta e em velocidade
 * constante, como um scanner. Por onde ele passa, as peças lidas mostram o que têm por dentro, num
 * tom leve da própria cor: a camada do raio-x se abre exatamente até o feixe. Quando o feixe cruza
 * o ponto de onde sai o fio de uma peça, o ponto aparece na borda dela, o fio corre até a margem e
 * a leitura surge na ponta: o processador e a memória juntos, depois o SSD e a placa de vídeo.
 * Depois os números ficam vivos por uns seis segundos, uma leitura por segundo como no app, e o tom
 * de cada peça acompanha o número. Então tudo descansa. O HTML já traz o estado final.
 */
import { burst, random, required, scene, wait } from "@/scripts/motion";
import { decimal, integer } from "@/lib/format";

const board = required(document, "[data-sensors]");
const drawing = required(board, ".draw");
const xray = required<SVGSVGElement>(board, ".xray");
const scan = required<SVGSVGElement>(board, ".scan");
const beam = required<SVGElement>(scan, "[data-beam]");
const leads = [...board.querySelectorAll<SVGGElement>("[data-lead]")];
const reads = [...board.querySelectorAll<HTMLElement>("[data-read]")];
const all = <T extends Element>(root: ParentNode, selector: string) => [
  ...root.querySelectorAll<T>(selector),
];

const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
const EASE_IN_OUT = "cubic-bezier(0.65, 0, 0.35, 1)";
/** O tom de uma peça acesa: o mesmo `--heat` do CSS, para o fim da cena não dar salto. */
const HEAT = 0.16;

/** A placa aparece; o feixe entra logo depois e desce a placa toda neste tempo, sem frear. */
const SHOW_MS = 360;
const BEAM_AT = 280;
const SWEEP = 1250;
/** O feixe acende e apaga nas pontas da descida, rápido. */
const BEAM_IN = 90;
const BEAM_OUT = 160;

/** A altura do quadro e onde a placa começa e termina, nas unidades do desenho. */
const H = scan.viewBox.baseVal.height;
const FROM = Number(scan.dataset["from"]);
const TO = Number(scan.dataset["to"]);
/** Quando o feixe passa pela altura `y` do desenho. */
const crossing = (y: number) => BEAM_AT + (SWEEP * (y - FROM)) / (TO - FROM);
/** A camada do raio-x aberta até a altura `y`: tudo acima dela, nada abaixo. */
const openTo = (y: number) => `inset(0 0 ${((1 - y / H) * 100).toFixed(3)}% 0)`;

/** Cada leitura: em volta de que valor ela oscila e como escrever o número e a linha de baixo. */
const live = {
  cpu: {
    base: 61,
    spread: 4,
    show: (v: number) => decimal(v),
    sub: () => `${integer(random(4560, 4710))}\u00a0MHz`,
  },
  gpu: {
    base: 54,
    spread: 3,
    show: (v: number) => decimal(v),
    sub: () => `${Math.round(random(76, 88))}\u00a0W`,
  },
  memory: {
    base: 62,
    spread: 2,
    show: (v: number) => String(Math.round(v)),
    sub: (v: number) => `${decimal((v / 100) * 32)} de 32\u00a0GB`,
  },
  storage: {
    base: 41,
    spread: 1.5,
    show: (v: number) => String(Math.round(v)),
    sub: () => `${decimal(random(0.8, 1.6))}\u00a0GB/s`,
  },
} as const;

type Hook = keyof typeof live;
const isHook = (h: string | undefined): h is Hook => !!h && h in live;

let run = 0;
let running: Animation[] = [];
const pulse = burst();

function move(el: Element, keyframes: Keyframe[], options: KeyframeAnimationOptions): void {
  running.push(el.animate(keyframes, options));
}

/** O feixe desce a placa e a camada do raio-x se abre junto, no mesmo passo. */
function sweep(): void {
  const timing = { duration: SWEEP, delay: BEAM_AT, easing: "linear", fill: "both" } as const;
  move(xray, [{ clipPath: openTo(FROM) }, { clipPath: openTo(TO) }], timing);
  move(
    beam,
    [
      { transform: `translateY(${FROM}px)`, opacity: 0 },
      { opacity: 1, offset: BEAM_IN / SWEEP },
      { opacity: 1, offset: 1 - BEAM_OUT / SWEEP },
      { transform: `translateY(${TO}px)`, opacity: 0 },
    ],
    timing,
  );
}

/**
 * O feixe cruzou o fio de uma peça: o ponto aparece na borda dela (na memória, um em cada pente),
 * o fio corre até a margem e a leitura surge na ponta.
 */
function callOut(lead: SVGGElement, at: number): void {
  for (const dot of all(lead, ".dot"))
    move(
      dot,
      [
        { opacity: 0, transform: "scale(0.6)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 260, delay: at, easing: EASE_OUT, fill: "both" },
    );
  for (const line of all(lead, ".halo, .lead"))
    move(line, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], {
      duration: 520,
      delay: at + 60,
      easing: EASE_IN_OUT,
      fill: "both",
    });
  move(
    required(board, `[data-read="${lead.dataset["lead"]}"]`),
    [
      { opacity: 0, transform: "translateY(6px)" },
      { opacity: 1, transform: "none" },
    ],
    { duration: 420, delay: at + 320, easing: EASE_OUT, fill: "both" },
  );
}

/** O tom da peça segue o número, de leve: um pouco mais forte quando ele sobe. */
function heatOf(hook: Hook, value: number): void {
  const spec = live[hook];
  const level = HEAT + ((value - spec.base) / spec.spread) * 0.06;
  const clamped = Math.min(0.24, Math.max(0.1, level));
  required<SVGElement>(xray, `[data-heat="${hook}"]`).style.setProperty(
    "--heat",
    clamped.toFixed(3),
  );
}

function reset(): void {
  run++;
  for (const a of running) a.cancel();
  running = [];
  pulse(() => {}, 1000, 0);
  delete board.dataset["live"];
  // o tom volta ao valor do HTML, o mesmo em que a cena termina
  for (const part of all<SVGElement>(xray, "[data-heat]")) part.style.removeProperty("--heat");
  board.dataset["state"] = "start";
}

function tick(): void {
  for (const read of reads) {
    const hook = read.dataset["read"];
    if (!isHook(hook)) continue;
    const spec = live[hook];
    const value = spec.base + random(-spec.spread, spec.spread) * 0.5;
    required(read, "[data-value]").textContent = spec.show(value);
    required(read, "[data-sub]").textContent = spec.sub(value);
    heatOf(hook, value);
  }
}

async function play(): Promise<void> {
  reset();
  const id = run;
  // espera a rolagem assentar na seção antes de a placa aparecer
  await wait(260);
  if (id !== run) return;

  move(drawing, [{ opacity: 0 }, { opacity: 1 }], {
    duration: SHOW_MS,
    easing: EASE_OUT,
    fill: "both",
  });
  sweep();
  let end = BEAM_AT + SWEEP;
  for (const lead of leads) {
    const at = crossing(Number(lead.dataset["y"]));
    callOut(lead, at);
    end = Math.max(end, at + 320 + 420);
  }

  await wait(end + 60);
  if (id !== run) return;
  // tudo chegou aos valores do HTML: o estado final assume sem nenhum salto
  delete board.dataset["state"];
  for (const a of running) a.cancel();
  running = [];
  // só agora o tom ganha transição, para acompanhar os números sem refazer a entrada
  requestAnimationFrame(() => {
    if (id === run) board.dataset["live"] = "";
  });
  // vivo por uns seis segundos, uma leitura por segundo como no app, e depois para
  pulse(tick, 1000, 6);
}

scene(board, { reset, play: () => void play() });
