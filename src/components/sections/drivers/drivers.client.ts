/**
 * Drivers: a ordem certa de uma atualização, em uns quatro segundos.
 * 1. Backup: uma faixa desce pela lista lendo cada driver, o número de salvos conta até 214 e as
 *    folhas do backup se empilham; no fim, a marca de pronto.
 * 2. Placa de vídeo: baixa de nvidia.com (a linha enche e os megabytes contam), a assinatura é
 *    conferida e os rolos giram da versão instalada até a nova, da direita para a esquerda.
 * 3. O resto: o Windows Update troca a versão do Wi-Fi e o que está em dia só diz isso.
 */
import { integer } from "@/lib/format";
import { required, reserveWidth, scene, tween, wait } from "@/scripts/motion";

const ledger = required(document, "[data-drivers]");
const scan = required(ledger, "[data-scan]");
const saved = required(ledger, "[data-saved]");
const ticks = required(ledger, "[data-ticks]");
const glyph = required(ledger, ".glyph");
const sheets = [...ledger.querySelectorAll<SVGRectElement>("[data-sheet]")];
const srcs = [...ledger.querySelectorAll<HTMLElement>("[data-src]")];
const [gpuSrc, ...otherSrcs] = srcs;
const mb = required(ledger, "[data-mb]");
const dl = required(ledger, "[data-dl]");
const was = required(ledger, "[data-was]");
const rolls = [...ledger.querySelectorAll<HTMLElement>(".roll")];
const flips = [...ledger.querySelectorAll<HTMLElement>("[data-flip]")];

const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
const EASE_IN_OUT = "cubic-bezier(0.77, 0, 0.175, 1)";
const SAVED = Number(saved.textContent?.replace(/\D/g, "")) || 0;
const MB = Number(mb.textContent?.replace(/\D/g, "")) || 0;
const BACKUP_MS = 1300;
const DOWNLOAD_MS = 1100;
const ROLL_MS = 900;
const ROLL_STAGGER = 90;
const inOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

reserveWidth(saved, integer(SAVED));
reserveWidth(mb, integer(MB));

let run = 0;
let scanning: Animation | undefined;

const strip = (roll: HTMLElement) => required(roll, ".strip");

function reset(): void {
  run++;
  ledger.dataset["state"] = "start";
  scanning?.cancel();
  for (const s of sheets) s.classList.remove("in");
  glyph.classList.remove("done");
  for (const s of srcs) s.classList.remove("on", "done");
  for (const f of flips) f.classList.remove("on");
  was.classList.remove("on");
  saved.textContent = "0";
  ticks.style.setProperty("--saved-p", "0");
  mb.textContent = "0";
  dl.style.visibility = "";
  dl.style.transform = "";
  for (const roll of rolls) {
    const el = strip(roll);
    el.style.transition = "none";
    el.style.setProperty("--n", roll.dataset["from"] ?? "0");
  }
}

async function backup(id: number): Promise<void> {
  // a faixa desce pela lista enquanto o número conta; uma folha entra a cada terço
  scan.style.visibility = "visible";
  scanning = scan.animate([{ transform: "translateY(-100%)" }, { transform: "translateY(100%)" }], {
    duration: BACKUP_MS + 200,
    easing: EASE_IN_OUT,
  });
  scanning.finished.then(() => (scan.style.visibility = "")).catch(() => undefined);
  let shown = 0;
  await tween(
    BACKUP_MS,
    (p) => {
      if (id !== run) return;
      saved.textContent = integer(SAVED * p);
      ticks.style.setProperty("--saved-p", p.toFixed(4));
      const want = Math.min(sheets.length, Math.floor(p * sheets.length + 0.34));
      for (; shown < want; shown++) sheets[shown]?.classList.add("in");
    },
    inOut,
  );
  if (id !== run) return;
  for (const s of sheets) s.classList.add("in");
  glyph.classList.add("done");
  ticks.style.removeProperty("--saved-p");
}

async function gpu(id: number): Promise<void> {
  if (!gpuSrc) return;
  gpuSrc.classList.add("on");
  dl.style.visibility = "visible";
  await tween(
    DOWNLOAD_MS,
    (p) => {
      if (id !== run) return;
      mb.textContent = integer(MB * p);
      dl.style.transform = `scaleX(${p.toFixed(4)})`;
    },
    inOut,
  );
  if (id !== run) return;

  // baixou: a linha some, a assinatura aparece no lugar do download e os rolos giram
  dl.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, easing: "ease", fill: "forwards" })
    .finished.then(() => {
      if (id !== run) return;
      dl.style.visibility = "";
      dl.getAnimations().forEach((a) => a.cancel());
    })
    .catch(() => undefined);
  gpuSrc.classList.remove("on");
  gpuSrc.classList.add("done");
  void gpuSrc.offsetWidth;
  gpuSrc.classList.add("on");
  await wait(160);
  if (id !== run) return;

  rolls
    .slice()
    .reverse()
    .forEach((roll, i) => {
      const el = strip(roll);
      const from = Number(roll.dataset["from"]);
      const to = Number(roll.dataset["to"]);
      el.style.transition = `transform ${ROLL_MS}ms ${EASE_IN_OUT} ${i * ROLL_STAGGER}ms`;
      el.style.setProperty("--n", String(to < from ? to + 10 : to));
    });
  // a versão antiga aparece ao lado quando os rolos assentam, e então é riscada
  await wait(ROLL_MS - 200);
  if (id !== run) return;
  was.classList.add("on");
  was.animate([{ transform: "translateX(6px)" }, { transform: "none" }], {
    duration: 320,
    easing: EASE_OUT,
  });
}

async function others(id: number): Promise<void> {
  for (const [i, src] of otherSrcs.entries()) {
    if (id !== run) return;
    src.classList.add("on", "done");
    if (i === 0) for (const f of flips) f.classList.add("on");
    await wait(i === 0 ? 260 : 120);
  }
}

async function play(): Promise<void> {
  reset();
  const id = run;
  await wait(300);
  if (id !== run) return;

  await backup(id);
  if (id !== run) return;
  await wait(260);
  if (id !== run) return;

  await gpu(id);
  if (id !== run) return;
  await wait(200);
  await others(id);
  if (id !== run) return;

  await wait(ROLL_MS);
  if (id !== run) return;
  delete ledger.dataset["state"];
  // os rolos que passaram do 9 voltam para a primeira volta da fita, sem animar
  for (const roll of rolls) {
    const el = strip(roll);
    el.style.transition = "none";
    el.style.setProperty("--n", roll.dataset["to"] ?? "0");
  }
}

scene(ledger, { reset, play: () => void play() });
