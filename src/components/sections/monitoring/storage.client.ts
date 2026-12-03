/**
 * Saúde do SSD: as células acendem coluna a coluna, como uma gravação passando, enquanto o
 * total gravado sobe de 0 a 18,4 TB e a vida útil desce de 100 % a 94 %. A régua e a agulha
 * andam por transform; o número acompanha a mesma curva.
 */
import { decimal } from "@/lib/format";
import { required, reserveWidth, scene, tween } from "@/scripts/motion";

const drive = required(document, "[data-storage]");
const cells = [...drive.querySelectorAll<SVGRectElement>(".cell")];
const lifeText = required(drive, "[data-life]");
const writtenText = required(drive, "[data-written]");
const ruler = required(drive, ".ruler");

const LIFE = 94;
const WRITTEN = 18.4;
// quantas células ficam acesas no fim: o SSD já gravou bastante, mas ainda tem espaço livre
const LIT = 0.62;
const DURATION = 1800;

// a ordem em que acendem: por coluna, com um sorteio fixo dentro de cada uma (sempre igual)
const order = cells
  .map((cell, i) => ({ cell, key: Number(cell.dataset["col"]) + ((i * 37) % 11) / 11 }))
  .sort((a, b) => a.key - b.key)
  .map((c) => c.cell);
const target = Math.round(order.length * LIT);

reserveWidth(writtenText, "18,4");

const paint = (p: number) => {
  const lit = Math.round(target * p);
  order.forEach((cell, i) => cell.classList.toggle("on", i < lit));
  const life = 100 - (100 - LIFE) * p;
  lifeText.textContent = String(Math.round(life));
  writtenText.textContent = decimal(WRITTEN * p);
  ruler.style.setProperty("--life", (life / 100).toFixed(4));
};

// estado final do HTML: as células acesas (o HTML só traz o número)
paint(1);

let run = 0;

scene(drive, {
  reset: () => {
    run++;
    paint(0);
  },
  play: () => {
    const id = ++run;
    paint(0);
    void tween(
      DURATION,
      (p) => {
        if (id === run) paint(p);
      },
      (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    );
  },
});
