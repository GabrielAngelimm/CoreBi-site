/**
 * Saúde do SSD: uma gravação passa pelas células, coluna a coluna e de cima para baixo,
 * enquanto o total gravado sobe de 0 a 18,4 TB e a vida útil desce de 100 % a 94 %. Ela começa
 * devagar, pega ritmo e desacelera até a última célula: tudo segue a mesma curva, então a régua,
 * a agulha e os números assentam juntos. Cada célula acende clara no instante em que é gravada
 * e esfria até a cor dela; a cena só termina quando a última esfriou, sem nada sumir de uma vez.
 * O HTML já traz o estado final (as células gravadas e os números).
 */
import { decimal } from "@/lib/format";
import { required, reserveWidth, scene, tween, wait } from "@/scripts/motion";

const drive = required(document, "[data-storage]");
const byOrder = (a: SVGElement, b: SVGElement) =>
  Number(a.dataset["order"]) - Number(b.dataset["order"]);
const cells = [...drive.querySelectorAll<SVGRectElement>(".cell-on")].sort(byOrder);
const glows = [...drive.querySelectorAll<SVGRectElement>(".cell-hot")].sort(byOrder);
const lifeText = required(drive, "[data-life]");
const writtenText = required(drive, "[data-written]");
const ruler = required(drive, ".ruler");

const LIFE = 94;
const WRITTEN = 18.4;
const DURATION = 3000;
// quanto tempo a célula recém-gravada leva para esfriar até a cor dela
const COOL = 900;
const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";

/**
 * Uma curva cúbica (como a do CSS) em função do tempo: parte do repouso, pega ritmo e passa
 * mais tempo desacelerando do que acelerando, como uma gravação que assenta.
 */
function cubic(x1: number, y1: number, x2: number, y2: number): (t: number) => number {
  const at = (a: number, b: number, s: number) =>
    3 * a * s * (1 - s) ** 2 + 3 * b * s * s * (1 - s) + s ** 3;
  return (t) => {
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 24; i++) {
      const s = (lo + hi) / 2;
      if (at(x1, x2, s) < t) lo = s;
      else hi = s;
    }
    return at(y1, y2, (lo + hi) / 2);
  };
}
const settle = cubic(0.5, 0, 0.15, 1);

reserveWidth(writtenText, "18,4");

let run = 0;
let written = 0;
let running: Animation[] = [];

const numbers = (p: number) => {
  const life = 100 - (100 - LIFE) * p;
  lifeText.textContent = String(Math.round(life));
  writtenText.textContent = decimal(WRITTEN * p);
  ruler.style.setProperty("--life", (life / 100).toFixed(4));
};

/** Grava as células até a de número `upTo`: cada uma acende clara e esfria até a cor dela. */
const write = (upTo: number) => {
  for (; written < upTo; written++) {
    const cell = cells[written];
    const glow = glows[written];
    if (cell)
      running.push(
        cell.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: 240,
          easing: EASE_OUT,
          fill: "forwards",
        }),
      );
    if (glow)
      running.push(
        glow.animate(
          [
            { opacity: 0, easing: EASE_OUT },
            { opacity: 1, offset: 0.1, easing: "cubic-bezier(0.33, 0, 0.4, 1)" },
            { opacity: 0 },
          ],
          { duration: COOL },
        ),
      );
  }
};

scene(drive, {
  reset: () => {
    run++;
    for (const a of running) a.cancel();
    running = [];
    written = 0;
    drive.dataset["state"] = "start";
    numbers(0);
  },
  play: () => {
    const id = ++run;
    for (const a of running) a.cancel();
    running = [];
    written = 0;
    drive.dataset["state"] = "start";
    numbers(0);
    // um respiro para a rolagem assentar antes de a gravação começar
    void wait(360)
      .then(() => {
        if (id !== run) return;
        return tween(
          DURATION,
          (p) => {
            if (id !== run) return;
            write(Math.round(cells.length * p));
            numbers(p);
          },
          settle,
        );
      })
      .then(() => (id === run ? wait(COOL) : undefined))
      .then(() => {
        if (id !== run) return;
        // a última célula esfriou: o estado final do HTML assume sem nenhum salto
        delete drive.dataset["state"];
        for (const a of running) a.cancel();
        running = [];
      });
  },
});
