/**
 * Instalar apps, em uns três segundos: o botão afunda sob o clique, o rótulo some, depois o
 * fundo, e a barra da fila aparece no lugar. Os apps chegam numa onda, cada um começando antes
 * de o anterior terminar: a cor abre do meio do ícone e ele se assenta no tamanho cheio. Os
 * primeiros vêm com um respiro, para ler o nome; depois a fila embala. Na barra, o letreiro rola
 * para o app da vez, a conta acompanha e o fundo enche conforme cada um termina. No fim, o
 * letreiro pousa em quantos chegaram e o visto aparece.
 */
import { required, scene, wait } from "@/scripts/motion";

const pack = required(document, "[data-apps]");
const tiles = [...pack.querySelectorAll<HTMLElement>("[data-tile]")];
const fill = required(pack, "[data-fill]");
const reel = required(pack, "[data-reel]");
const n = required(pack, "[data-n]");
const count = required(pack, ".count");
const finish = required(pack, "[data-finish]");
const cta = required(pack, "[data-cta]");
const total = tiles.length;

const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";

/** Quanto tempo depois de começar um app já conta como instalado: a cor tomou o ícone. */
const DONE_MS = 300;

/** O intervalo entre um app e o próximo: 260 ms no começo, para ler, encolhendo até 110 ms. */
const gap = (i: number) => Math.round(110 + 150 * Math.pow(1 - i / Math.max(1, total - 2), 2));

/**
 * Um valor que persegue um alvo como uma mola sem quique: sai macio, alcança e pousa sem
 * passar do ponto. Trocar o alvo no meio do caminho não dá tranco, porque a velocidade segue de
 * onde estava; é o que deixa o letreiro e a barra correrem lisos com a fila embalada.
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

/** A barra até `share` (0 a 1) do pacote. */
const bar = (share: number) => `inset(0 ${((1 - share) * 100).toFixed(2)}% 0 0 round 999px)`;

/**
 * O letreiro na frase `at`, contada do zero; é fracionário no meio da rolagem. A conta vira
 * junto com ele, quando a frase nova passa do meio da janela.
 */
const line = chase((at) => {
  reel.style.setProperty("--at", at.toFixed(4));
  const shown = String(Math.min(total, Math.round(at) + 1));
  if (n.textContent !== shown) n.textContent = shown;
}, 22);
const filled = chase((share) => (fill.style.clipPath = bar(share)), 15);

let run = 0;

function reset(): void {
  run++;
  pack.dataset["state"] = "start";
  for (const t of tiles) t.classList.remove("ok");
  for (const el of [cta, count, finish]) el.getAnimations().forEach((a) => a.cancel());
  line.set(0);
  filled.set(0);
}

async function play(): Promise<void> {
  reset();
  const id = run;
  await wait(450);
  if (id !== run) return;

  // o clique: o botão afunda rápido e volta
  await cta
    .animate(
      [
        { transform: "none", easing: "cubic-bezier(0.33, 0, 0.67, 1)" },
        { transform: "scale(0.97)", offset: 0.4, easing: EASE_OUT },
        { transform: "none" },
      ],
      { duration: 160 },
    )
    .finished.catch(() => undefined);
  if (id !== run) return;

  // o botão vira a barra: o rótulo sai, o fundo some, e a fila aparece com o primeiro nome
  pack.dataset["state"] = "run";
  await wait(120);

  // a onda: cada app começa antes de o anterior terminar
  let done = 0;
  for (let i = 0; i < total; i++) {
    if (id !== run) return;
    line.to(i);
    tiles[i]?.classList.add("ok");
    void wait(DONE_MS).then(() => {
      if (id === run) filled.to(++done / total);
    });
    if (i < total - 1) await wait(gap(i));
  }
  await wait(DONE_MS);
  if (id !== run) return;

  // fim da fila: o letreiro pousa em quantos chegaram e a conta dá lugar ao visto
  line.to(total);
  count.animate([{ opacity: 1 }, { opacity: 0 }], {
    duration: 160,
    easing: EASE_OUT,
    fill: "forwards",
  });
  finish.animate(
    [
      { opacity: 0, transform: "scale(0.6)" },
      { opacity: 1, transform: "none" },
    ],
    { duration: 280, delay: 80, easing: EASE_OUT, fill: "both" },
  );
  await wait(520);
  if (id !== run) return;

  // a cena acaba no estado do HTML: sem estado, o CSS mostra o fim
  line.set(total);
  filled.set(1);
  fill.style.clipPath = "";
  delete pack.dataset["state"];
  for (const el of [count, finish]) el.getAnimations().forEach((a) => a.cancel());
}

scene(pack, { reset, play: () => void play() });
