/**
 * Perguntas frequentes: abre e fecha com animação de altura, uma de cada vez. A que fecha e a
 * que abre andam juntas, com a mesma duração e a mesma curva, então a lista troca de resposta
 * num movimento só. Cada animação começa de onde a anterior parou: clicar no meio dela não dá
 * tranco. Sem JavaScript, o <details> nativo continua funcionando.
 */
import { prefersReducedMotion } from "@/scripts/motion";

const MS = 250;
const EASING = "cubic-bezier(0.23, 1, 0.32, 1)";

function setup(list: HTMLElement): void {
  const items = [...list.querySelectorAll<HTMLDetailsElement>("details")];
  const running = new WeakMap<HTMLDetailsElement, Animation>();
  const answerOf = (item: HTMLDetailsElement) => item.querySelector<HTMLElement>("[data-answer]");

  const animate = (item: HTMLDetailsElement, opening: boolean) => {
    const answer = answerOf(item);
    if (!answer) return;
    // começa de onde a animação anterior parou (altura e opacidade); fechado, parte do zero
    const from = item.open ? answer.getBoundingClientRect().height : 0;
    const fade = item.open ? Number(getComputedStyle(answer).opacity) : 0;
    running.get(item)?.cancel();
    if (opening) item.open = true;
    const to = opening ? answer.scrollHeight : 0;
    const animation = answer.animate(
      [
        { height: `${from}px`, opacity: fade },
        { height: `${to}px`, opacity: opening ? 1 : 0 },
      ],
      { duration: prefersReducedMotion() ? 0 : MS, easing: EASING },
    );
    running.set(item, animation);
    animation.onfinish = () => {
      running.delete(item);
      if (!opening) item.open = false;
    };
  };

  for (const item of items) {
    item.querySelector("summary")?.addEventListener("click", (event) => {
      event.preventDefault();
      // um <details> fechando ainda está "open"; o que vale é para onde ele vai (data-target)
      const willOpen = item.dataset["target"] !== "open";
      item.dataset["target"] = willOpen ? "open" : "";
      for (const other of items) {
        if (other !== item && other.dataset["target"] === "open") {
          other.dataset["target"] = "";
          animate(other, false);
        }
      }
      animate(item, willOpen);
    });
    item.dataset["target"] = item.open ? "open" : "";
  }
}

document.querySelectorAll<HTMLElement>("[data-faq]").forEach(setup);
