/**
 * Instalar apps: o botão afunda sob o clique; o rótulo some, depois o fundo, e a barra da fila
 * aparece no lugar. Um app por vez: o nome dele sobe na barra, o aro acende e a placa sobe, a
 * cor volta ao ícone num giro de relógio, o visto aparece, a placa desce e a barra anda um
 * décimo. Os primeiros vão com calma, para ler; depois a fila embala. No fim, a barra diz
 * quantos chegaram e o pacote dá uma ondinha, na diagonal.
 */
import { required, scene, tween, wait } from "@/scripts/motion";

const pack = required(document, "[data-apps]");
const tiles = [...pack.querySelectorAll<HTMLElement>("[data-tile]")];
const colors = tiles.map((t) => required(t, "[data-color]"));
const plates = tiles.map((t) => required(t, ".plate"));
const fill = required(pack, "[data-fill]");
const what = required(pack, "[data-what]");
const n = required(pack, "[data-n]");
const count = required(pack, ".count");
const finish = required(pack, "[data-finish]");
const cta = required(pack, "[data-cta]");
const names = JSON.parse(pack.dataset["names"] ?? "[]") as string[];
const total = names.length;

/** Colunas da grade (iguais no celular): a ondinha do fim anda na diagonal por elas. */
const COLUMNS = 5;

const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/**
 * O ritmo da fila: 1 no primeiro app e 0 no último, caindo rápido no começo. Os dois primeiros
 * vão devagar, para dar tempo de entender; o resto embala.
 */
const calm = (i: number) => Math.pow(1 - i / Math.max(1, total - 1), 2);
/** O aro acende um pouco antes de a cor começar a voltar. */
const leadMs = (i: number) => Math.round(100 + 80 * calm(i));
/** O giro da cor, de 680 ms no primeiro a 280 ms no último. */
const sweepMs = (i: number) => Math.round(280 + 400 * calm(i));
/** A pausa depois do visto, antes de o próximo começar. */
const restMs = (i: number) => Math.round(100 + 160 * calm(i));

let run = 0;

/** A fatia do ícone colorido até `deg` graus, a partir do meio-dia, no sentido do relógio. */
function pie(deg: number): string {
  if (deg >= 360) return "none";
  const at = (a: number) => {
    const r = (a * Math.PI) / 180;
    return `${(50 + 80 * Math.sin(r)).toFixed(2)}% ${(50 - 80 * Math.cos(r)).toFixed(2)}%`;
  };
  const points = ["50% 50%", at(0)];
  for (let a = 45; a < deg; a += 45) points.push(at(a));
  points.push(at(Math.max(0, deg)));
  return `polygon(${points.join(", ")})`;
}

/** A barra até `share` (0 a 1) do pacote. */
const bar = (share: number) => `inset(0 ${((1 - share) * 100).toFixed(2)}% 0 0 round 999px)`;

/**
 * Troca o texto de um letreiro sem corte: o velho sobe um pouco e some, desfocando de leve, e o
 * novo vem de baixo do mesmo jeito, um tico depois, para os dois não se lerem juntos.
 */
function roll(el: HTMLElement, text: string, ms = 420): void {
  const old = el.lastElementChild as HTMLElement | null;
  const next = document.createElement("span");
  next.textContent = text;
  el.append(next);
  next.animate(
    [
      { opacity: 0, transform: "translateY(40%)", filter: "blur(2px)" },
      { opacity: 1, transform: "none", filter: "none" },
    ],
    { duration: ms, delay: old ? 80 : 0, easing: EASE_OUT, fill: "backwards" },
  );
  if (!old) return;
  old
    .animate(
      [
        { opacity: 1, transform: "none", filter: "none" },
        { opacity: 0, transform: "translateY(-40%)", filter: "blur(2px)" },
      ],
      { duration: Math.round(ms * 0.5), easing: EASE_OUT, fill: "forwards" },
    )
    .finished.then(() => old.remove())
    .catch(() => old.remove());
}

/** Deixa um letreiro com um texto só, sem animar. */
function setText(el: HTMLElement, text: string): void {
  const span = document.createElement("span");
  span.textContent = text;
  el.replaceChildren(span);
}

function reset(): void {
  run++;
  pack.dataset["state"] = "start";
  for (const t of tiles) t.classList.remove("on", "ok");
  for (const c of colors) c.style.clipPath = "";
  for (const el of [...plates, cta, count, finish]) el.getAnimations().forEach((a) => a.cancel());
  fill.style.clipPath = bar(0);
  setText(what, `Instalando ${names[0] ?? ""}`.trim());
  setText(n, "1");
  count.style.opacity = "";
  finish.style.opacity = "";
  finish.style.transform = "";
}

async function play(): Promise<void> {
  reset();
  const id = run;
  await wait(900);
  if (id !== run) return;

  // o clique: o botão afunda rápido e volta devagar
  await cta.animate(
    [
      { transform: "none", easing: "cubic-bezier(0.33, 0, 0.67, 1)" },
      { transform: "scale(0.97)", offset: 0.35, easing: EASE_OUT },
      { transform: "none" },
    ],
    { duration: 340 },
  ).finished;
  if (id !== run) return;

  // o botão vira a barra: o rótulo sai, o fundo some, e a fila aparece com o primeiro nome
  pack.dataset["state"] = "run";
  await wait(640);

  for (let i = 0; i < total; i++) {
    if (id !== run) return;
    const tile = tiles[i];
    const color = colors[i];
    if (!tile || !color) continue;

    // o app da vez: o nome dele sobe na barra junto com o aro, e a placa sobe um pouco
    if (i > 0) {
      roll(what, `Instalando ${names[i] ?? ""}`.trim());
      roll(n, String(i + 1));
    }
    tile.classList.add("on");
    await wait(leadMs(i));
    if (id !== run) return;

    // a cor volta ao ícone num giro de relógio
    await tween(
      sweepMs(i),
      (p) => {
        if (id === run) color.style.clipPath = pie(p * 360);
      },
      easeInOut,
    );
    if (id !== run) return;

    // instalado: o visto aparece, o aro apaga, a placa desce e a barra anda um décimo
    color.style.clipPath = "";
    tile.classList.remove("on");
    tile.classList.add("ok");
    void tween(520, (p) => {
      if (id === run) fill.style.clipPath = bar((i + p) / total);
    });
    await wait(restMs(i));
  }
  if (id !== run) return;
  await wait(260);
  if (id !== run) return;

  // fim da fila: a conta dá lugar ao visto e a barra diz quantos chegaram
  roll(what, `${total} apps instalados`, 480);
  count.style.opacity = "0";
  count.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, easing: "ease-out" });
  finish.style.opacity = "1";
  finish.style.transform = "none";
  finish.animate(
    [
      { opacity: 0, transform: "scale(0.6)" },
      { opacity: 1, transform: "none" },
    ],
    { duration: 380, delay: 140, easing: EASE_OUT, fill: "backwards" },
  );

  // a ondinha do pacote pronto, na diagonal: do canto de cima à esquerda ao de baixo à direita
  const step = 55;
  let last = 0;
  plates.forEach((plate, i) => {
    const delay = 300 + ((i % COLUMNS) + Math.floor(i / COLUMNS)) * step;
    last = Math.max(last, delay);
    plate.animate(
      [{ transform: "none" }, { transform: "translateY(-3px)" }, { transform: "none" }],
      { duration: 520, delay, easing: "cubic-bezier(0.37, 0, 0.63, 1)" },
    );
  });
  await wait(last + 520);
  if (id !== run) return;
  // a cena acaba no estado do HTML: sem estado, o CSS mostra o fim
  delete pack.dataset["state"];
}

scene(pack, { reset, play: () => void play() });
