/** Ferramentas de animação usadas pelos scripts das seções. */

/** A mesma curva para as entradas em CSS e na Web Animations API. */
export const ARRIVE =
  getComputedStyle(document.documentElement).getPropertyValue("--ease-arrive").trim() || "ease-out";

export const prefersReducedMotion = (): boolean =>
  matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Repete `tick` a cada `ms`, `times` vezes, e para. Chamar de novo cancela a rodada anterior.
 * Serve para uma animação ficar viva por alguns segundos e depois descansar.
 */
export function burst(): (tick: () => void, ms: number, times: number) => void {
  let timer: number | undefined;
  return (tick, ms, times) => {
    window.clearInterval(timer);
    if (times <= 0) return;
    let left = times;
    timer = window.setInterval(() => {
      tick();
      if (--left <= 0) window.clearInterval(timer);
    }, ms);
  };
}

/** Desacelera no fim; é a curva padrão dos números que sobem. */
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

/** Anima um número de 0 até o valor, com desaceleração (ou com a curva `ease`). */
export function tween(
  duration: number,
  frame: (progress: number) => void,
  ease: (t: number) => number = easeOut,
): Promise<void> {
  return new Promise((resolve) => {
    if (prefersReducedMotion()) {
      frame(1);
      resolve();
      return;
    }
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.max(0, Math.min(1, (now - start) / duration));
      frame(ease(t));
      if (t < 1) requestAnimationFrame(step);
      else resolve();
    };
    requestAnimationFrame(step);
  });
}

export const wait = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));

/**
 * Reserva a largura do valor final num número que vai contar do zero: "0" e "4.650" ocupam o
 * mesmo espaço, então a unidade ao lado não anda enquanto ele sobe. A medida é em em, para
 * acompanhar a fonte, e é refeita quando as fontes do site terminam de chegar.
 */
export function reserveWidth(el: HTMLElement, finalText: string): void {
  const measure = () => {
    const shown = el.textContent;
    el.style.display = "inline-block";
    el.style.minWidth = "";
    el.textContent = finalText;
    const size = Number.parseFloat(getComputedStyle(el).fontSize) || 16;
    el.style.minWidth = `${(el.getBoundingClientRect().width / size).toFixed(3)}em`;
    el.textContent = shown;
  };
  measure();
  document.fonts.addEventListener("loadingdone", measure);
  void document.fonts.ready.then(measure);
}

/** Busca um elemento obrigatório dentro de `root`; falha cedo se a marcação mudar. */
export function required<T extends Element = HTMLElement>(root: ParentNode, selector: string): T {
  const el = root.querySelector<T>(selector);
  if (!el) throw new Error(`Elemento não encontrado: ${selector}`);
  return el;
}

/**
 * Uma cena que toca quando aparece: `reset` põe o começo (sem animar) e `play` conta a
 * história. Ela toca uma vez por visita, na primeira vez que a seção aparece; ao voltar, a seção
 * já está como terminou. O começo é posto antes de a pessoa ver,
 * no carregamento, enquanto a cena ainda não está à vista. `again`, se houver, roda a cada volta
 * depois da primeira: serve para as leituras ao vivo mexerem de novo, sem refazer a entrada.
 * Sem JavaScript, ou com movimento reduzido, fica o estado final que veio no HTML.
 */
export function scene(
  el: Element,
  {
    reset,
    play,
    again,
    threshold = 0.45,
  }: { reset: () => void; play: () => void; again?: () => void; threshold?: number },
): void {
  if (prefersReducedMotion()) return;
  let first = true;
  let played = false;
  let away = true;
  let pending: number | undefined;
  function start() {
    pending = undefined;
    away = false;
    if (played) again?.();
    else {
      played = true;
      play();
      if (!again) observer.disconnect();
    }
  }
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const seen = entry.isIntersecting && entry.intersectionRatio >= threshold;
        if (first) {
          first = false;
          if (seen) {
            start();
            continue;
          }
          reset();
        }
        // Um salto pelo menu cruza várias seções. Guarde as cenas de passagem
        // para quando a pessoa de fato parar nelas.
        if (!seen) {
          window.clearTimeout(pending);
          pending = undefined;
          if (!entry.isIntersecting) away = true;
        } else if (away && pending === undefined) {
          pending = window.setTimeout(start, 100);
        }
      }
    },
    { threshold: [0, threshold] },
  );
  observer.observe(el);
}
