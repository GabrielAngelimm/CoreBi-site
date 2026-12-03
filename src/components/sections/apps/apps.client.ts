/**
 * Instalar apps: um app de cada vez. O ícone aparece na janela do CoreBi, a barra enche e uma
 * cópia do ícone desce até o lugar dele na barra de tarefas (ease-in-out, ela anda na tela),
 * encolhendo até o tamanho do lugar. O próximo já começa enquanto o anterior voa, então a fila
 * corre sem pausa, mas nunca dois instalam ao mesmo tempo.
 */
import { required, scene, tween, wait } from "@/scripts/motion";

const desk = required(document, "[data-apps]");
const curs = [...desk.querySelectorAll<HTMLImageElement>("[data-cur]")];
const pins = [...desk.querySelectorAll<HTMLElement>("[data-pin]")];
const name = required(desk, "[data-name]");
const progress = required(desk, "[data-progress]");
const count = required(desk, "[data-count]");

const FILL_MS = 360;
const FLY_MS = 520;
const EASE_IN_OUT = "cubic-bezier(0.77, 0, 0.175, 1)";
const labels = JSON.parse(desk.dataset["names"] ?? "[]") as string[];

let run = 0;
let flyers: HTMLElement[] = [];

function reset(): void {
  run++;
  desk.dataset["state"] = "start";
  for (const f of flyers) f.remove();
  flyers = [];
  for (const p of pins) p.classList.remove("in");
  for (const c of curs) c.classList.remove("show");
  name.textContent = "Preparando a fila";
  progress.style.setProperty("--p", "0");
  count.textContent = "0";
}

function fly(i: number): void {
  const from = curs[i];
  const to = pins[i];
  if (!from || !to) return;
  const box = desk.getBoundingClientRect();
  const a = from.getBoundingClientRect();
  const b = to.getBoundingClientRect();
  const flyer = from.cloneNode() as HTMLImageElement;
  flyer.className = "flyer";
  flyer.removeAttribute("data-cur");
  desk.append(flyer);
  flyers.push(flyer);
  from.classList.remove("show");
  // o ícone pousa com 64 % do lugar, o mesmo tamanho dos ícones da barra
  const size = b.width * 0.64;
  const scale = size / a.width;
  flyer.style.width = `${a.width}px`;
  flyer.style.height = `${a.height}px`;
  const x0 = a.left - box.left;
  const y0 = a.top - box.top;
  const x1 = b.left - box.left + (b.width - size) / 2;
  const y1 = b.top - box.top + (b.height - size) / 2;
  flyer
    .animate(
      [
        { transform: `translate(${x0}px, ${y0}px) scale(1)` },
        { transform: `translate(${x1}px, ${y1}px) scale(${scale})` },
      ],
      { duration: FLY_MS, easing: EASE_IN_OUT, fill: "forwards" },
    )
    .finished.then(() => {
      to.classList.add("in");
      flyer.remove();
    })
    .catch(() => flyer.remove());
}

async function play(): Promise<void> {
  reset();
  const id = run;
  await wait(400);

  for (let i = 0; i < curs.length; i++) {
    if (id !== run) return;
    curs[i]?.classList.add("show");
    name.textContent = `Instalando ${labels[i] ?? ""}`.trim();
    await tween(FILL_MS, (p) => progress.style.setProperty("--p", p.toFixed(3)));
    if (id !== run) return;
    count.textContent = String(i + 1);
    fly(i);
    progress.style.setProperty("--p", "0");
  }
  await wait(FLY_MS);
  if (id !== run) return;
  name.textContent = "Tudo instalado";
  progress.style.setProperty("--p", "1");
  delete desk.dataset["state"];
}

scene(desk, { reset, play: () => void play() });
