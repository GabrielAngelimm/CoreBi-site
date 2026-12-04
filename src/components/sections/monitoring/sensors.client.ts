/**
 * Sensores: a placa aparece quieta e as quatro peças acendem uma depois da outra, de cima para
 * baixo, como as leituras chegando ao app: o processador, a memória (pente a pente), o SSD e a
 * placa de vídeo. Cada peça ganha um tom leve da própria cor e o contorno; um ponto marca a peça,
 * o fio corre dele até a margem e a leitura aparece na ponta. Nada pisca e nada gira: o tom, o
 * ponto e a leitura entram e assentam (ease-out), e o fio corre em ease-in-out. Depois os números
 * ficam vivos por uns seis segundos, uma leitura por segundo como no app, e o tom de cada peça
 * acompanha o número. Então tudo descansa. O HTML já traz o estado final.
 */
import { burst, random, required, scene, wait } from "@/scripts/motion";
import { decimal, integer } from "@/lib/format";

const board = required(document, "[data-sensors]");
const drawing = required(board, ".draw");
const reads = [...board.querySelectorAll<HTMLElement>("[data-read]")];
const all = <T extends Element>(root: ParentNode, selector: string) => [
  ...root.querySelectorAll<T>(selector),
];

const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
const EASE_IN_OUT = "cubic-bezier(0.77, 0, 0.175, 1)";
/** O tom de uma peça acesa: o mesmo `--heat` do CSS, para o fim da cena não dar salto. */
const HEAT = 0.16;
/** O peso do tom numa peça (`--k` no CSS): a placa de vídeo, grande, fica mais leve. */
const weight = (el: Element) =>
  Number.parseFloat(getComputedStyle(el).getPropertyValue("--k")) || 1;
/** As peças, na ordem em que acendem, e o intervalo entre uma e a próxima. */
const ORDER = ["cpu", "memory", "storage", "gpu"] as const;
const STEP = 420;
/** Quando a primeira peça acende (depois de a placa aparecer) e quanto dura cada uma. */
const FIRST = 380;
const PART = 1100;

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

/** Um elemento entra de `from` até `to` de opacidade e assenta (ease-out). */
function fade(el: Element, delay: number, to: number, ms: number): void {
  running.push(
    el.animate([{ opacity: 0 }, { opacity: to }], {
      duration: ms,
      delay,
      easing: EASE_OUT,
      fill: "both",
    }),
  );
}

/**
 * Uma peça acende: o tom leve da cor dela e o contorno (os pentes de memória, um depois do
 * outro). O ponto aparece na peça, o fio corre dele até a margem e a leitura surge na ponta.
 */
function lightUp(hook: Hook, at: number): void {
  const pieces =
    hook === "memory" ? all(board, "[data-stick]") : all(board, `[data-heat="${hook}"]`);
  pieces.forEach((piece, i) => {
    const t = at + i * 110;
    for (const heat of all(piece, ".heat")) fade(heat, t, HEAT * weight(heat), 800);
    for (const on of all(piece, ".on")) fade(on, t, 1, 600);
  });

  const lead = required(board, `[data-lead="${hook}"]`);
  running.push(
    required(lead, ".dot").animate(
      [
        { opacity: 0, transform: "scale(0.6)" },
        { opacity: 1, transform: "scale(1)" },
      ],
      { duration: 320, delay: at + 140, easing: EASE_OUT, fill: "both" },
    ),
  );
  for (const line of all(lead, ".halo, .lead"))
    running.push(
      line.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], {
        duration: 620,
        delay: at + 220,
        easing: EASE_IN_OUT,
        fill: "both",
      }),
    );

  running.push(
    required(board, `[data-read="${hook}"]`).animate(
      [
        { opacity: 0, transform: "translateY(6px)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 460, delay: at + 640, easing: EASE_OUT, fill: "both" },
    ),
  );
}

/** O tom da peça segue o número, de leve: um pouco mais forte quando ele sobe. */
function heatOf(hook: Hook, value: number): void {
  const spec = live[hook];
  const level = HEAT + ((value - spec.base) / spec.spread) * 0.06;
  const clamped = Math.min(0.24, Math.max(0.1, level));
  for (const part of all<SVGElement>(board, `[data-heat="${hook}"]`))
    part.style.setProperty("--heat", clamped.toFixed(3));
}

function reset(): void {
  run++;
  for (const a of running) a.cancel();
  running = [];
  pulse(() => {}, 1000, 0);
  delete board.dataset["live"];
  // o tom volta ao valor do HTML, o mesmo em que a cena termina
  for (const part of all<SVGElement>(board, "[data-heat]")) part.style.removeProperty("--heat");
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
  await wait(300);
  if (id !== run) return;

  fade(drawing, 0, 1, 600);
  ORDER.forEach((hook, i) => lightUp(hook, FIRST + i * STEP));

  await wait(FIRST + (ORDER.length - 1) * STEP + PART);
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
