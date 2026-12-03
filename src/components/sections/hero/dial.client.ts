/** Mostrador da abertura: os anéis só giram enquanto ela está na tela; ao voltar, seguem dali. */
const dial = document.querySelector<HTMLElement>("[data-dial]");
const hero = dial?.closest("section");

if (dial && hero) {
  new IntersectionObserver((entries) => {
    dial.toggleAttribute("data-paused", !entries.some((e) => e.isIntersecting));
  }).observe(hero);
}
