/**
 * Instalar apps: o botão afunda sob o clique e, já na volta, se achata até a altura do trilho, no
 * lugar dele, enquanto o rótulo sai e a cor escorre até a do trilho vazio. A frase da fila estava
 * atrás dele e vai aparecendo enquanto ele desce. Achatado, ele se apaga em cima do trilho, que
 * já está lá embaixo: só as frestas entre os trechos se abrem, sem nenhum vão. Depois, um app de
 * cada vez: ele dá um passo à frente, a cor sobe de baixo até cobrir o ícone e o trecho dele enche
 * no mesmo compasso, porque os dois leem o mesmo relógio. Quando a cor chega ao topo, o app está
 * instalado e o próximo começa. Os primeiros vão com calma, para ler; depois a fila embala. O
 * letreiro mostra o app da vez e a conta acompanha. No fim, o letreiro pousa em quantos chegaram
 * e a conta dá lugar ao visto.
 */
import { required, scene, wait } from "@/scripts/motion";

const pack = required(document, "[data-apps]");
const tiles = [...pack.querySelectorAll<HTMLElement>("[data-tile]")];
const colors = tiles.map((tile) => required(tile, ".color"));
const segs = [...pack.querySelectorAll<HTMLElement>("[data-seg]")];
const reel = required(pack, "[data-reel]");
const n = required(pack, "[data-n]");
const count = required(pack, ".count");
const finish = required(pack, "[data-finish]");
const cta = required(pack, "[data-cta]");
const label = required(cta, ".cta-label");
const status = required(pack, ".line");
const rail = required(pack, ".rail");
const track = required(rail, ".seg");
const total = tiles.length;

const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
const EASE_IN_OUT = "cubic-bezier(0.65, 0, 0.35, 1)";
/**
 * O botão se achatando até o trilho, e o tempo em que ele se apaga em cima do trilho. A troca é
 * linear porque os dois têm a mesma cor: o que se vê é só as frestas abrindo.
 */
const FOLD_MS = 300;
const SWAP_MS = 200;

/** Quanto dura cada app: 380 ms o primeiro, para ler, encolhendo até 200 ms o último. */
const slot = (i: number) => Math.round(200 + 180 * Math.pow(1 - i / Math.max(1, total - 1), 2));

/**
 * O andamento dentro de um app, de 0 a 1: começa e termina mais devagar, sem parar. A barra
 * respira a cada app, e dá para contar um por um sem a fila virar degraus.
 */
const PULSE = 0.7;
const pace = (u: number) => u - (PULSE * Math.sin(2 * Math.PI * u)) / (2 * Math.PI);

/** Onde começa cada app, contado do começo da fila, e quanto ela dura toda. */
const starts = tiles.map((_, i) => {
  let at = 0;
  for (let k = 0; k < i; k++) at += slot(k);
  return at;
});
const length = (starts.at(-1) ?? 0) + slot(total - 1);

/** O trecho de um app no trilho, cheio até `share` (0 a 1). */
const fillTo = (seg: HTMLElement | undefined, share: number) => {
  if (seg) seg.style.transform = `scaleX(${share.toFixed(4)})`;
};

/** A cor de um ícone até `share` (0 a 1) da altura, vindo de baixo. */
const rise = (share: number) => `inset(${((1 - share) * 100).toFixed(2)}% 0 0 0)`;

/**
 * Um valor que persegue um alvo como uma mola sem quique: sai macio, alcança e pousa sem
 * passar do ponto. Trocar o alvo no meio do caminho não dá tranco, porque a velocidade segue de
 * onde estava; é o que deixa o letreiro rolar liso com a fila embalada.
 */
function chase(frame: (value: number) => void, omega: number) {
  let x = 0;
  let v = 0;
  let target = 0;
  let last = 0;
  let raf = 0;
  const step = (now: number) => {
    // o primeiro quadro anda um quadro; depois, o tempo que passou, sem saltos maiores que dois
    const dt = last ? Math.min(0.032, Math.max(0, now - last) / 1000) : 1 / 60;
    last = now;
    v += (omega * omega * (target - x) - 2 * omega * v) * dt;
    x += v * dt;
    if (Math.abs(target - x) < 0.0005 && Math.abs(v) < 0.005) {
      x = target;
      v = 0;
    }
    frame(x);
    raf = x === target && v === 0 ? 0 : requestAnimationFrame(step);
  };
  return {
    /** Corre até `value`. */
    to(value: number) {
      target = value;
      if (raf) return;
      last = 0;
      raf = requestAnimationFrame(step);
    },
    /** Põe em `value` na hora, parado. */
    set(value: number) {
      cancelAnimationFrame(raf);
      raf = 0;
      x = target = value;
      v = 0;
      frame(value);
    },
  };
}

/**
 * O letreiro na frase `at`, contada do zero; é fracionário no meio da rolagem. A conta vira
 * junto com ele, quando a frase nova passa do meio da janela.
 */
const line = chase((at) => {
  reel.style.setProperty("--at", at.toFixed(4));
  const shown = String(Math.min(total, Math.round(at) + 1));
  if (n.textContent !== shown) n.textContent = shown;
}, 30);

let run = 0;
const animated = [cta, label, status, rail, count, finish];

function reset(): void {
  run++;
  pack.dataset["state"] = "start";
  tiles.forEach((tile, i) => {
    tile.classList.remove("now", "ok");
    const color = colors[i];
    if (color) color.style.clipPath = "";
  });
  for (const el of animated) el.getAnimations().forEach((a) => a.cancel());
  line.set(0);
  for (const seg of segs) fillTo(seg, 0);
}

/** O app `i` começa: dá o passo à frente, ainda sem cor, e o letreiro e a conta passam para ele. */
function begin(i: number): void {
  const color = colors[i];
  if (color) color.style.clipPath = rise(0);
  tiles[i]?.classList.add("now");
  line.to(i);
}

/** O app `i` termina: a cor cobre o ícone todo, o trecho dele enche e ele fica instalado. */
function settle(i: number): void {
  const color = colors[i];
  if (color) color.style.clipPath = rise(1);
  fillTo(segs[i], 1);
  tiles[i]?.classList.replace("now", "ok");
}

/**
 * A fila inteira num relógio só: a cada quadro, o tempo diz qual é o app da vez e quanto dele
 * já foi, e esse mesmo número sobe a cor do ícone e enche o trecho dele no trilho.
 */
function install(id: number): Promise<void> {
  return new Promise((resolve) => {
    let t0 = 0;
    let current = -1;
    const frame = (now: number) => {
      if (id !== run) return resolve();
      if (!t0) t0 = now;
      const t = Math.min(length, now - t0);

      let i = Math.max(0, current);
      while (i < total - 1 && t >= (starts[i + 1] ?? length)) i++;
      if (i !== current) {
        for (let k = current + 1; k <= i; k++) begin(k);
        for (let k = Math.max(0, current); k < i; k++) settle(k);
        current = i;
      }

      const q = pace(Math.min(1, (t - (starts[i] ?? 0)) / slot(i)));
      const color = colors[i];
      if (color) color.style.clipPath = rise(q);
      fillTo(segs[i], q);

      if (t < length) requestAnimationFrame(frame);
      else {
        settle(i);
        resolve();
      }
    };
    requestAnimationFrame(frame);
  });
}

async function play(): Promise<void> {
  reset();
  const id = run;
  await wait(350);
  if (id !== run) return;

  // o clique: o botão afunda rápido e, já na volta, começa a virar o trilho
  cta.animate(
    [
      { transform: "none", easing: "cubic-bezier(0.33, 0, 0.67, 1)" },
      { transform: "scale(0.97)", offset: 0.4, easing: EASE_OUT },
      { transform: "none" },
    ],
    { duration: 160 },
  );
  await wait(90);
  if (id !== run) return;

  // o botão vira o trilho: o rótulo sai, ele se achata até a altura do trilho, no lugar dele, e a
  // cor escorre até a do trilho vazio. A frase da fila está atrás dele e aparece enquanto ele
  // desce, junto com o primeiro app dando o passo à frente
  pack.dataset["state"] = "fold";
  label.animate(
    [
      { opacity: 1, filter: "none" },
      { opacity: 0, filter: "blur(2px)" },
    ],
    { duration: 140, easing: EASE_OUT, fill: "forwards" },
  );
  status.animate(
    [
      { opacity: 0, transform: "translateY(6px)" },
      { opacity: 1, transform: "none" },
    ],
    { duration: 280, delay: 70, easing: EASE_OUT, fill: "both" },
  );
  const flat = Math.max(0, cta.offsetHeight - rail.offsetHeight);
  const full = getComputedStyle(cta).backgroundColor;
  const empty = getComputedStyle(track).backgroundColor;
  const fold = cta.animate(
    [
      { clipPath: "inset(0px 0px 0px 0px round 999px)", backgroundColor: full },
      { backgroundColor: full, offset: 0.3 },
      { clipPath: `inset(${flat}px 0px 0px 0px round 999px)`, backgroundColor: empty },
    ],
    { duration: FOLD_MS, easing: EASE_IN_OUT, fill: "forwards" },
  );
  await wait(70);
  if (id !== run) return;
  begin(0);
  await fold.finished.catch(() => undefined);
  if (id !== run) return;

  // achatado e da cor do trilho, o botão se apaga em cima dele: só as frestas se abrem, e a fila
  // já começa. O primeiro app sai devagar, então a cor só aparece quando as frestas já abriram
  pack.dataset["state"] = "run";
  const swap = { duration: SWAP_MS, easing: "linear", fill: "forwards" } as const;
  rail.animate([{ opacity: 0 }, { opacity: 1 }], swap);
  cta.animate([{ opacity: 1 }, { opacity: 0 }], swap);

  await install(id);
  if (id !== run) return;

  // fim da fila: o letreiro pousa em quantos chegaram e a conta dá lugar ao visto, no mesmo lugar
  line.to(total);
  count.animate(
    [
      { opacity: 1, filter: "none" },
      { opacity: 0, filter: "blur(2px)" },
    ],
    { duration: 160, easing: EASE_OUT, fill: "forwards" },
  );
  finish.animate(
    [
      { opacity: 0, transform: "scale(0.8)", filter: "blur(2px)" },
      { opacity: 1, transform: "none", filter: "none" },
    ],
    { duration: 260, delay: 90, easing: EASE_OUT, fill: "both" },
  );
  await wait(520);
  if (id !== run) return;

  // a cena acaba no estado do HTML: sem estado, o CSS mostra o fim
  line.set(total);
  for (const seg of segs) seg.style.transform = "";
  for (const color of colors) color.style.clipPath = "";
  delete pack.dataset["state"];
  for (const el of animated) el.getAnimations().forEach((a) => a.cancel());
}

scene(pack, { reset, play: () => void play() });
