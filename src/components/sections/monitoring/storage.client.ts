/**
 * Saúde do SSD: uma gravação passa pelas células, coluna a coluna e de cima para baixo, com as
 * recém-gravadas mais claras por um instante, enquanto o total gravado sobe de 0 a 18,4 TB e a
 * vida útil desce de 100 % a 94 %. A régua e a agulha andam por transform; o número acompanha
 * a mesma curva. O HTML já traz o estado final (as células acesas e os números).
 */
import { decimal } from "@/lib/format";
import { required, reserveWidth, scene, tween } from "@/scripts/motion";

const drive = required(document, "[data-storage]");
const cells = [...drive.querySelectorAll<SVGRectElement>(".cell")].sort(
  (a, b) => Number(a.dataset["order"]) - Number(b.dataset["order"]),
);
const lifeText = required(drive, "[data-life]");
const writtenText = required(drive, "[data-written]");
const ruler = required(drive, ".ruler");

const LIFE = 94;
const WRITTEN = 18.4;
// quantas células ficam acesas no fim (o HTML já marca as mesmas): o SSD gravou bastante, mas
// ainda tem espaço livre
const target = cells.filter((c) => c.classList.contains("on")).length;
// o rastro claro da gravação: as últimas sete células gravadas
const TRAIL = 7;
const DURATION = 2200;

reserveWidth(writtenText, "18,4");

let shown = -1;
const paint = (p: number, trail: boolean) => {
  const lit = Math.round(target * p);
  if (lit !== shown) {
    shown = lit;
    cells.forEach((cell, i) => {
      cell.classList.toggle("on", i < lit);
      cell.classList.toggle("fresh", trail && i < lit && i >= lit - TRAIL);
    });
  }
  const life = 100 - (100 - LIFE) * p;
  lifeText.textContent = String(Math.round(life));
  writtenText.textContent = decimal(WRITTEN * p);
  ruler.style.setProperty("--life", (life / 100).toFixed(4));
};

let run = 0;

scene(drive, {
  reset: () => {
    run++;
    shown = -1;
    paint(0, false);
  },
  play: () => {
    const id = ++run;
    shown = -1;
    paint(0, false);
    void tween(
      DURATION,
      (p) => {
        if (id === run) paint(p, true);
      },
      // começa e termina devagar, como uma gravação que pega velocidade e assenta
      (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    ).then(() => {
      if (id !== run) return;
      shown = -1;
      paint(1, false);
    });
  },
});
