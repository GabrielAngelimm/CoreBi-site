/**
 * Instalar: os três passos e o fim, como pontos numa linha. Quando a seção entra na tela, o
 * passeio começa do primeiro passo e cada um fica o tempo de ler (`data-ms`) antes de ir para o
 * próximo; o trecho da linha até o ponto seguinte enche nesse tempo. O mouse ou o foco nos passos
 * seguram o tempo; um clique leva ao passo e o passeio segue dali. Termina em "Pronto para usar",
 * com o gráfico do processador andando ao vivo por alguns segundos.
 * O passeio toca uma vez por visita: ao sair, o tempo para onde estava, e ao voltar segue dali;
 * se já chegou ao fim, só o gráfico volta a andar ao vivo, sem se desenhar de novo.
 * As animações de cada tela são CSS e recomeçam quando a tela volta (classe "playing").
 */
import { decimal } from "@/lib/format";
import { prefersReducedMotion, required, scene, tween, wait } from "@/scripts/motion";
import { along, curve, STEP, TRACE_H, yOf } from "./trace";

const root = required(document, "[data-install]");
const tabs = [...root.querySelectorAll<HTMLButtonElement>("[data-tab]")];
const panels = [...root.querySelectorAll<HTMLElement>("[data-panel]")];
const last = tabs.length - 1;
const row = matchMedia("(max-width: 1023px)");
// no celular os passos viram uma lista parada (veja o fim do arquivo): sem passeio nem gráfico
const phone = matchMedia("(max-width: 639px)");
const fine = matchMedia("(hover: hover) and (pointer: fine)");
const still = prefersReducedMotion();

let current = 0;
let fill: Animation | undefined;
let inView = false;
let hovered = false;
let focused = false;

function show(index: number): void {
  current = index;
  tabs.forEach((tab, i) => {
    const selected = i === index;
    tab.setAttribute("aria-selected", String(selected));
    tab.classList.toggle("done", i < index);
    tab.tabIndex = selected ? 0 : -1;
  });
  panels.forEach((panel, i) => {
    panel.classList.toggle("current", i === index);
    panel.inert = i !== index;
    panel.classList.remove("playing");
  });
  const panel = panels[index];
  if (panel) {
    void panel.offsetWidth; // reinicia as animações CSS da tela
    panel.classList.add("playing");
  }
  if (index === last) chart.play();
  else chart.stop();
  time();
}

/** O tempo do passo da vez: o trecho enche e, cheio, leva ao próximo passo. */
function time(): void {
  fill?.cancel();
  fill = undefined;
  const tab = tabs[current];
  const seg = tab?.querySelector<HTMLElement>(".seg");
  const ms = Number(tab?.dataset["ms"]);
  if (still || !seg || !ms) return;
  const axis = row.matches ? "scaleX" : "scaleY";
  const run = seg.animate([{ transform: `${axis}(0)` }, { transform: `${axis}(1)` }], {
    duration: ms,
    easing: "linear",
  });
  fill = run;
  hold();
  run.finished
    .then(() => {
      if (fill === run) show(current + 1);
    })
    .catch(() => undefined);
}

/** O tempo só corre com a seção na tela e ninguém lendo (mouse ou foco nos passos). */
function hold(): void {
  if (!fill) return;
  if (inView && !hovered && !focused) fill.play();
  else fill.pause();
}

/*
 * O gráfico do processador. Entra se desenhando da esquerda para a direita com a ponta junto;
 * depois anda: a cada segundo chega uma leitura pela direita, a curva desliza um passo para a
 * esquerda (linear, é tempo passando) e a ponta acompanha a altura da curva na borda.
 */
const chart = (() => {
  const box = required(root, "[data-trace]");
  const plot = required(box, "[data-plot]");
  const svg = required<SVGSVGElement>(plot, "svg");
  const scroll = required<SVGGElement>(plot, "[data-scroll]");
  const line = required<SVGPathElement>(plot, "[data-line]");
  const area = required<SVGPathElement>(plot, "[data-area]");
  const head = required(plot, "[data-tip]");
  const now = required(box, "[data-now]");
  const cpu = root.querySelector<HTMLElement>(".read b");
  const scale = JSON.parse(box.dataset["scale"] ?? "{}") as { min: number; max: number };
  const first = JSON.parse(box.dataset["samples"] ?? "[]") as number[];
  const LIVE = 14; // leituras ao vivo antes de parar

  let temps = [...first];
  let id = 0;
  let drawn = false;
  let slide: Animation | undefined;
  let rideHead: Animation | undefined;

  const px = (t: number) => (yOf(t, scale) / TRACE_H) * plot.clientHeight;
  const place = (y: number) => (head.style.transform = `translateY(${y.toFixed(2)}px)`);

  function draw(list: number[]): void {
    const { line: d, area: a } = curve(list, scale);
    line.setAttribute("d", d);
    area.setAttribute("d", a);
  }

  function read(t: number): void {
    now.textContent = decimal(t);
    if (cpu?.firstChild) cpu.firstChild.textContent = String(Math.round(t));
  }

  // a próxima leitura: puxa de volta para perto de 52 °C, com a oscilação de um sensor
  function next(t: number): number {
    const v = t + (52 - t) * 0.25 + (Math.random() - 0.5) * 1.6;
    return Math.round(Math.min(55, Math.max(49, v)) * 10) / 10;
  }

  /** Volta à curva do começo, parada (outro passo na tela, ou antes de a entrada terminar). */
  function stop(): void {
    id++;
    drawn = false;
    slide?.cancel();
    rideHead?.cancel();
    svg.style.clipPath = "";
    head.style.right = "";
    temps = [...first];
    draw(temps);
    place(px(temps.at(-1) ?? 0));
    read(temps.at(-1) ?? 0);
  }

  /** A seção saiu da tela: a curva fica como está, só sem a leitura que vinha chegando. */
  function pause(): void {
    if (!drawn) return stop();
    id++;
    slide?.cancel();
    rideHead?.cancel();
    if (temps.length > first.length) temps.shift();
    draw(temps);
    place(px(temps.at(-1) ?? 0));
    read(temps.at(-1) ?? 0);
  }

  /** De volta à seção no último passo: só o ao vivo, ou tudo, se a entrada não terminou. */
  function resume(): void {
    if (still) return;
    if (!drawn) return void play();
    id++;
    void live(id);
  }

  async function play(): Promise<void> {
    stop();
    if (still) return;
    const run = id;
    const ys = temps.map((t) => yOf(t, scale));
    const end = temps.length - 1;
    const W = svg.clientWidth;
    const H = plot.clientHeight;
    // a curva se desenha depois que a janela termina de entrar, e a ponta vai junto, na
    // altura da curva onde o desenho está
    svg.style.clipPath = "inset(0 100% 0 0)";
    head.style.right = "auto";
    head.style.transform = `translate(-5px, ${px(temps[0] ?? 0).toFixed(2)}px)`;
    read(temps[0] ?? 0);
    await wait(250);
    if (run !== id) return;
    await tween(
      1600,
      (p) => {
        if (run !== id) return;
        const x = p * end;
        const i = Math.min(end - 1, Math.floor(x));
        const y = (along(ys, i, x - i) / TRACE_H) * H;
        svg.style.clipPath = `inset(0 ${((1 - p) * 100).toFixed(2)}% 0 0)`;
        head.style.transform = `translate(${(p * W - 5).toFixed(2)}px, ${y.toFixed(2)}px)`;
        read(temps[Math.round(x)] ?? 0);
      },
      (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    );
    if (run !== id) return;
    head.style.right = "";
    svg.style.clipPath = "";
    place(px(temps[end] ?? 0));
    read(temps[end] ?? 0);
    drawn = true;
    await live(run);
  }

  /** Ao vivo: uma leitura por segundo, por alguns segundos, e para. */
  async function live(run: number): Promise<void> {
    const H = plot.clientHeight;
    for (let n = 0; n < LIVE; n++) {
      temps.push(next(temps.at(-1) ?? 52));
      draw(temps);
      const ys2 = temps.map((t) => yOf(t, scale));
      const i = temps.length - 2;
      const k = H / TRACE_H;
      const frames = Array.from({ length: 9 }, (_, f) => ({
        transform: `translateY(${(along(ys2, i, f / 8) * k).toFixed(2)}px)`,
      }));
      slide = scroll.animate(
        [{ transform: "translateX(0)" }, { transform: `translateX(${-STEP}px)` }],
        {
          duration: 1000,
          easing: "linear",
        },
      );
      rideHead = head.animate(frames, { duration: 1000, easing: "linear", fill: "forwards" });
      try {
        await slide.finished;
      } catch {
        return;
      }
      if (run !== id) return;
      temps.shift();
      draw(temps);
      place(px(temps.at(-1) ?? 0));
      rideHead.cancel();
      read(temps.at(-1) ?? 0);
      head.classList.remove("ping");
      void head.offsetWidth;
      head.classList.add("ping");
    }
  }

  return { play: () => void play(), stop, pause, resume };
})();

tabs.forEach((tab, i) => {
  tab.addEventListener("click", () => show(i));
  // setas trocam de passo, como em qualquer grupo de abas
  tab.addEventListener("keydown", (event) => {
    const step =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? 1
        : event.key === "ArrowLeft" || event.key === "ArrowUp"
          ? -1
          : 0;
    if (!step) return;
    event.preventDefault();
    const next = (i + step + tabs.length) % tabs.length;
    show(next);
    tabs[next]?.focus();
  });
});

root.addEventListener("pointerenter", () => {
  hovered = fine.matches;
  hold();
});
root.addEventListener("pointerleave", () => {
  hovered = false;
  hold();
});
// só o foco do teclado segura o tempo: um clique também foca o botão, e aí o passeio pararia
root.addEventListener("focusin", (event) => {
  focused = (event.target as Element).matches(":focus-visible");
  hold();
});
root.addEventListener("focusout", (event) => {
  focused = root.contains(event.relatedTarget as Node | null);
  hold();
});
row.addEventListener("change", () => {
  if (fill) {
    const at = fill.currentTime;
    time();
    if (fill && at !== null) fill.currentTime = at;
  }
});

// o passeio começa do primeiro passo na primeira vez que a seção aparece; nas outras, segue
// de onde parou, e no fim só o gráfico volta a andar
let away = true;
let started = false;
new IntersectionObserver(
  ([entry]) => {
    if (!entry || phone.matches) return;
    inView = entry.isIntersecting && entry.intersectionRatio >= 0.35;
    if (!entry.isIntersecting) {
      away = true;
      chart.pause();
    } else if (inView && away) {
      away = false;
      if (!started) {
        started = true;
        if (!still) show(0);
      } else if (current === last) chart.resume();
    }
    hold();
  },
  { threshold: [0, 0.35] },
).observe(root);

show(0);

/*
 * No celular: a lista dos passos. Quando ela aparece, os pontos acendem um depois do outro e a
 * linha enche entre eles, no mesmo compasso, como o trajeto do computador andando sozinho. Toca
 * uma vez e termina com tudo aceso, que é o que o HTML traz.
 */
const list = document.querySelector<HTMLElement>("[data-install-phone]");
if (list) {
  const steps = [...list.querySelectorAll<HTMLElement>("[data-step]")];
  const LIGHT_MS = 280;
  let pass = 0;
  scene(list, {
    threshold: 0.6,
    reset: () => {
      pass++;
      for (const step of steps) delete step.dataset["lit"];
      list.dataset["state"] = "start";
    },
    play: async () => {
      const id = ++pass;
      for (const step of steps) {
        if (id !== pass) return;
        step.dataset["lit"] = "";
        await wait(LIGHT_MS);
      }
      if (id !== pass) return;
      delete list.dataset["state"];
      for (const step of steps) delete step.dataset["lit"];
    },
  });
}
