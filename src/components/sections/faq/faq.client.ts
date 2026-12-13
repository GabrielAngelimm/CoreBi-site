/**
 * Perguntas frequentes: uma resposta aberta por vez. Abrir uma pergunta fecha a que estava
 * aberta, as duas juntas, na mesma curva e no mesmo tempo: a altura que uma ganha é a que a
 * outra perde, então a lista só troca de forma, sem inchar no meio do caminho.
 *
 * No computador a seção ocupa a tela e fica no meio dela. Para o título não subir e descer a
 * cada pergunta, a lista reserva a altura do pior caso (todas fechadas mais a resposta mais
 * alta), medida numa cópia invisível sempre que a janela muda de tamanho. No celular a lista
 * tem a altura do conteúdo, e quando a resposta que fecha está acima da pergunta tocada, a
 * página rola junto: a pergunta fica parada debaixo do dedo.
 *
 * Cada animação começa de onde a anterior parou, então clicar no meio dela não dá tranco. Sem
 * JavaScript, o <details name> nativo também deixa uma aberta por vez, sem animação.
 */
import { prefersReducedMotion } from "@/scripts/motion";

const MS = 290;
const EASING = "cubic-bezier(0.24, 0.72, 0.24, 1)";
// a mesma regra da casca da seção (Section.astro): no computador, uma tela por seção, centrada
const centered = window.matchMedia("(min-width: 1024px) and (min-height: 640px)");

function setup(list: HTMLElement): void {
  const items = [...list.querySelectorAll<HTMLDetailsElement>("details")];
  const running = new WeakMap<HTMLDetailsElement, Animation>();
  const answerOf = (item: HTMLDetailsElement) => item.querySelector<HTMLElement>("[data-answer]");

  // daqui em diante quem fecha a outra é o script, com animação; o name fecharia de uma vez
  for (const item of items) item.removeAttribute("name");

  const animate = (item: HTMLDetailsElement, opening: boolean) => {
    const answer = answerOf(item);
    if (!answer) return;
    // começa de onde a animação anterior parou (altura e opacidade); fechado, parte do zero
    const from = item.open ? answer.getBoundingClientRect().height : 0;
    const fade = item.open ? Number(getComputedStyle(answer).opacity) : 0;
    running.get(item)?.cancel();
    if (opening) item.open = true;
    const to = opening ? answer.scrollHeight : 0;
    // fechando, a resposta segura o zero até o <details> fechar: sem isso, num quadro entre o
    // fim da animação e o aviso de fim, ela voltava inteira e a lista dava um pulo
    const animation = answer.animate(
      [
        { height: `${from}px`, opacity: fade },
        { height: `${to}px`, opacity: opening ? 1 : 0 },
      ],
      {
        duration: prefersReducedMotion() ? 0 : MS,
        easing: EASING,
        fill: opening ? "none" : "forwards",
      },
    );
    running.set(item, animation);
    animation.onfinish = () => {
      running.delete(item);
      if (opening) return;
      item.open = false;
      animation.cancel();
    };
  };

  // um <details> fechando ainda está "open"; o que vale é para onde ele vai (data-target)
  const isOpening = (item: HTMLDetailsElement) => item.dataset["target"] === "open";

  const closeOthers = (keep: HTMLDetailsElement) => {
    for (const other of items) {
      if (other === keep || !isOpening(other)) continue;
      other.dataset["target"] = "";
      animate(other, false);
    }
  };

  // no celular, a pergunta tocada fica onde estava enquanto a resposta de cima fecha
  let holding = 0;
  const hold = (summary: HTMLElement) => {
    if (centered.matches) return;
    const id = ++holding;
    const start = summary.getBoundingClientRect().top;
    const until = performance.now() + (prefersReducedMotion() ? 0 : MS) + 100;
    const step = (now: number) => {
      if (id !== holding) return;
      const drift = summary.getBoundingClientRect().top - start;
      if (Math.abs(drift) >= 0.5) window.scrollBy({ top: drift, behavior: "instant" });
      if (now < until) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  for (const item of items) {
    const summary = item.querySelector<HTMLElement>("summary");
    if (!summary) continue;
    summary.addEventListener("click", (event) => {
      event.preventDefault();
      const opening = !isOpening(item);
      if (opening) hold(summary);
      item.dataset["target"] = opening ? "open" : "";
      animate(item, opening);
      if (opening) closeOthers(item);
    });
    // aberta por fora, como a busca do navegador abrindo a resposta que tem o termo procurado
    // (as que o próprio script abre e fecha já estão marcadas ou animando)
    item.addEventListener("toggle", () => {
      if (!item.open || isOpening(item) || running.has(item)) return;
      item.dataset["target"] = "open";
      closeOthers(item);
    });
    item.dataset["target"] = item.open ? "open" : "";
  }

  /*
   * A altura do pior caso: todas fechadas mais a resposta mais alta. A medida é numa cópia
   * invisível da lista, com a mesma largura, que entra e sai antes de a tela ser pintada.
   */
  const reserve = () => {
    if (!centered.matches) {
      list.style.minHeight = "";
      return;
    }
    const probe = list.cloneNode(true) as HTMLElement;
    probe.removeAttribute("data-faq");
    probe.setAttribute("aria-hidden", "true");
    probe.inert = true;
    probe.style.cssText = `position:absolute;top:0;left:0;width:${list.getBoundingClientRect().width}px;visibility:hidden;pointer-events:none`;
    const copies = [...probe.querySelectorAll<HTMLDetailsElement>("details")];
    for (const copy of copies) {
      copy.removeAttribute("name");
      copy.open = false;
    }
    list.after(probe);
    const closed = probe.getBoundingClientRect().height;
    for (const copy of copies) copy.open = true;
    const tallest = Math.max(
      0,
      ...copies.map((copy) => answerOf(copy)?.getBoundingClientRect().height ?? 0),
    );
    probe.remove();
    list.style.minHeight = `${Math.ceil(closed + tallest)}px`;
  };

  let queued = 0;
  const queue = () => {
    cancelAnimationFrame(queued);
    queued = requestAnimationFrame(reserve);
  };
  reserve();
  window.addEventListener("resize", queue);
  centered.addEventListener("change", queue);
  // a fonte do site muda a largura das linhas: mede de novo quando ela chega
  void document.fonts.ready.then(queue);
}

document.querySelectorAll<HTMLElement>("[data-faq]").forEach(setup);
