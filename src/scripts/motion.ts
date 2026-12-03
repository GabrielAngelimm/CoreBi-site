/** Ferramentas de animação usadas pelos scripts das seções. */

export const prefersReducedMotion = (): boolean =>
  matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Repete `tick` a cada `ms` só enquanto `el` está na tela e a aba está aberta.
 * Assim nenhuma animação gasta CPU fora da vista.
 */
export function loopWhileVisible(el: Element, tick: () => void, ms: number): void {
  if (prefersReducedMotion()) return;
  let timer: number | undefined;
  let visible = false;
  const sync = () => {
    const run = visible && document.visibilityState === "visible";
    if (run && timer === undefined) timer = window.setInterval(tick, ms);
    if (!run && timer !== undefined) {
      window.clearInterval(timer);
      timer = undefined;
    }
  };
  new IntersectionObserver((entries) => {
    visible = entries.some((e) => e.isIntersecting);
    sync();
  }).observe(el);
  document.addEventListener("visibilitychange", sync);
}

/**
 * Chama `play` quando `el` aparece na tela (pelo menos `threshold` dele à vista) e de novo
 * cada vez que volta depois de ter saído por completo. Com movimento reduzido, nunca chama.
 */
export function onEachEntry(el: Element, play: () => void, threshold = 0.4): void {
  if (prefersReducedMotion()) return;
  let away = true;
  new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) away = true;
        else if (away && entry.intersectionRatio >= threshold) {
          away = false;
          play();
        }
      }
    },
    { threshold: [0, threshold] },
  ).observe(el);
}

/**
 * Repete `tick` a cada `ms`, `times` vezes, e para. Chamar de novo cancela a rodada anterior.
 * Serve para uma animação ficar viva por alguns segundos e depois descansar.
 */
export function burst(): (tick: () => void, ms: number, times: number) => void {
  let timer: number | undefined;
  return (tick, ms, times) => {
    window.clearInterval(timer);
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
      const t = Math.min(1, (now - start) / duration);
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

export const random = (min: number, max: number) => min + Math.random() * (max - min);

/** Resolve quando `el` está na tela e a aba está aberta; serve para pausar laços longos. */
export function whenVisible(el: Element): Promise<void> {
  return new Promise((resolve) => {
    const check = (visible: boolean) => {
      if (!visible || document.visibilityState !== "visible") return false;
      observer.disconnect();
      document.removeEventListener("visibilitychange", onTab);
      resolve();
      return true;
    };
    let inView = false;
    const observer = new IntersectionObserver((entries) => {
      inView = entries.some((e) => e.isIntersecting);
      check(inView);
    });
    const onTab = () => check(inView);
    document.addEventListener("visibilitychange", onTab);
    observer.observe(el);
  });
}

/**
 * Uma cena que toca quando aparece: `reset` põe o começo (sem animar) e `play` conta a
 * história. O começo é posto antes de a pessoa ver: no carregamento, se a cena ainda está fora
 * da tela, e sempre que ela sai por completo. Assim nunca se vê o fim pular para o começo.
 * Sem JavaScript, ou com movimento reduzido, fica o estado final que veio no HTML.
 */
export function scene(
  el: Element,
  { reset, play, threshold = 0.45 }: { reset: () => void; play: () => void; threshold?: number },
): void {
  if (prefersReducedMotion()) return;
  let away = true;
  let first = true;
  new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (first) {
          first = false;
          if (!entry.isIntersecting) reset();
        }
        if (!entry.isIntersecting) {
          if (!away) reset();
          away = true;
        } else if (away && entry.intersectionRatio >= threshold) {
          away = false;
          play();
        }
      }
    },
    { threshold: [0, threshold] },
  ).observe(el);
}
