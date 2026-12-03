/**
 * Drivers: dois downloads, um de cada fonte, um depois do outro, em uns cinco segundos.
 * 1. nvidia.com: a versão nova escreve por cima da instalada, da esquerda para a direita, com
 *    uma agulha na borda e os megabytes contando no mesmo passo. Baixou: a assinatura é
 *    conferida, a cor de pronto atravessa o número e a versão antiga aparece riscada ao lado.
 * 2. Windows Update: os drivers entram em cascata, cada versão reescrita do mesmo jeito, e a
 *    marca de pronto chega quando a linha termina.
 * A borda entre a versão antiga e a nova é um único corte: o que está à esquerda já é novo, o
 * que está à direita ainda é o antigo, e nunca aparecem as duas no mesmo ponto.
 */
import { integer } from "@/lib/format";
import { required, reserveWidth, scene, tween, wait } from "@/scripts/motion";

const feed = required(document, "[data-drivers]");
const big = required(feed, "[data-big]");
const bigOld = required(big, ".old");
const bigNew = required(big, ".new");
const bigOk = required(big, ".ok");
const bigCaret = required(big, "[data-caret]");
const mb = required(feed, "[data-mb]");
const status = required(feed, "[data-status]");
const meta = required(feed, "[data-meta]");
const was = required(feed, "[data-was]");
const rows = [...feed.querySelectorAll<HTMLElement>("[data-row]")].map((row) => ({
  old: required(row, ".old"),
  now: required(row, ".new"),
  caret: required(row, "[data-caret]"),
  tick: required(row, "[data-tick]"),
}));

const SIZE = Number(mb.textContent?.replace(/\D/g, "")) || 0;
const DOWNLOAD_MS = 2000;
const VERIFY_MS = 420;
const SWEEP_MS = 640;
const ROW_MS = 720;
const ROW_STAGGER = 260;
const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
const SWEEP_EASE = "cubic-bezier(0.65, 0, 0.35, 1)";
/** Sai devagar, cruza e chega devagar: um download que começa e termina sem tranco. */
const inOutSine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;

reserveWidth(mb, integer(SIZE));

let run = 0;
let running: Animation[] = [];

/** Põe a borda entre a versão antiga e a nova em `p` (0 a 1) e a agulha em cima dela. */
function cut(old: HTMLElement, now: HTMLElement, caret: HTMLElement, width: number, p: number) {
  const at = (p * 100).toFixed(2);
  old.style.clipPath = `inset(0 0 0 ${at}%)`;
  now.style.clipPath = `inset(0 ${(100 - p * 100).toFixed(2)}% 0 0)`;
  caret.style.transform = `translateX(${(width * p).toFixed(1)}px)`;
}

function clear(...els: HTMLElement[]): void {
  for (const el of els) {
    el.style.clipPath = "";
    el.style.transform = "";
    el.style.visibility = "";
  }
}

/** Troca a frase do status com uma revelação curta da esquerda para a direita. */
function phase(name: "busy" | "check" | "done"): void {
  if (name === "done") delete status.dataset["phase"];
  else status.dataset["phase"] = name;
  const shown = status.querySelector<HTMLElement>(
    name === "busy" ? ".busy" : name === "check" ? ".checking" : ".final",
  );
  shown?.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], {
    duration: 320,
    easing: EASE_OUT,
  });
}

/** A agulha acende ao começar a escrever e apaga ao terminar, sem piscar no lugar. */
function showCaret(caret: HTMLElement): void {
  caret.style.visibility = "visible";
  running.push(caret.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: "ease" }));
}

function hideCaret(caret: HTMLElement, id: number): void {
  const fade = caret.animate([{ opacity: 1 }, { opacity: 0 }], {
    duration: 220,
    easing: "ease",
    fill: "forwards",
  });
  running.push(fade);
  fade.finished
    .then(() => {
      if (id === run) caret.style.visibility = "";
    })
    .catch(() => undefined);
}

function reset(): void {
  run++;
  for (const a of running) a.cancel();
  running = [];
  feed.dataset["state"] = "start";
  status.dataset["phase"] = "busy";
  clear(bigOld, bigNew, bigOk, bigCaret);
  for (const r of rows) clear(r.old, r.now, r.caret);
  for (const r of rows) r.tick.classList.remove("on");
  meta.classList.remove("on");
  was.classList.remove("struck");
  mb.textContent = "0";
}

async function download(id: number): Promise<void> {
  const width = bigNew.getBoundingClientRect().width;
  showCaret(bigCaret);
  await tween(
    DOWNLOAD_MS,
    (p) => {
      if (id !== run) return;
      cut(bigOld, bigNew, bigCaret, width, p);
      mb.textContent = integer(SIZE * p);
    },
    inOutSine,
  );
  if (id !== run) return;
  hideCaret(bigCaret, id);
}

/** Conferida a assinatura, a cor de pronto atravessa o número na mesma direção do download. */
async function verify(id: number): Promise<void> {
  phase("check");
  await wait(VERIFY_MS);
  if (id !== run) return;
  const timing = { duration: SWEEP_MS, easing: SWEEP_EASE, fill: "forwards" as const };
  running.push(
    bigOk.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)" }], timing),
    bigNew.animate([{ clipPath: "inset(0 0 0 0%)" }, { clipPath: "inset(0 0 0 100%)" }], timing),
  );
  await wait(140);
  if (id !== run) return;
  phase("done");

  // a versão antiga aparece ao lado quando a cor chega ao fim, e então é riscada
  await wait(SWEEP_MS - 300);
  if (id !== run) return;
  meta.classList.add("on");
  running.push(
    meta.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], {
      duration: 460,
      easing: EASE_OUT,
    }),
  );
  await wait(240);
  if (id !== run) return;
  was.classList.add("struck");
}

/** Cada driver do Windows Update: a versão é reescrita e a marca de pronto chega no fim. */
async function row(r: (typeof rows)[number], id: number): Promise<void> {
  const width = r.now.getBoundingClientRect().width;
  showCaret(r.caret);
  await tween(
    ROW_MS,
    (p) => {
      if (id !== run) return;
      cut(r.old, r.now, r.caret, width, p);
    },
    inOutSine,
  );
  if (id !== run) return;
  hideCaret(r.caret, id);
  r.tick.classList.add("on");
}

async function play(): Promise<void> {
  reset();
  const id = run;
  await wait(360);
  if (id !== run) return;

  await download(id);
  if (id !== run) return;
  await verify(id);
  if (id !== run) return;
  await wait(220);
  if (id !== run) return;

  // o Windows Update só começa quando a placa de vídeo terminou: um assunto de cada vez
  await Promise.all(
    rows.map(async (r, i) => {
      await wait(i * ROW_STAGGER);
      if (id !== run) return;
      await row(r, id);
    }),
  );
  if (id !== run) return;
  await wait(400);
  if (id !== run) return;

  // fim: as camadas voltam para o estado final do HTML, sem nada mudar na tela
  for (const a of running) a.cancel();
  running = [];
  clear(bigOld, bigNew, bigOk, bigCaret);
  for (const r of rows) clear(r.old, r.now, r.caret);
  delete feed.dataset["state"];
}

scene(feed, { reset, play: () => void play() });
