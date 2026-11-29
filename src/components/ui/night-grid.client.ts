/**
 * Grade escura: a faixa só desce enquanto a tela dela está à vista, e a grade se encaixa no
 * elemento com data-grid-anchor da mesma seção (os botões): ele fica no meio de uma fileira
 * de quadrados, com a borda esquerda numa linha. Recalcula quando a seção muda de tamanho,
 * o que inclui o zoom do navegador.
 */
for (const grid of document.querySelectorAll<HTMLElement>("[data-night-grid]")) {
  grid.toggleAttribute("data-paused", true);
  new IntersectionObserver((entries) => {
    grid.toggleAttribute("data-paused", !entries.some((e) => e.isIntersecting));
  }).observe(grid);

  const section = grid.parentElement;
  const anchor = section?.querySelector<HTMLElement>("[data-grid-anchor]");
  if (!section || !anchor) continue;

  const align = () => {
    const cell = Number.parseFloat(getComputedStyle(grid).backgroundSize);
    if (!(cell > 0)) return;
    const box = grid.getBoundingClientRect();
    const target = anchor.getBoundingClientRect();
    if (target.height === 0) return;
    const x = target.left - box.left;
    const y = target.top + target.height / 2 - box.top - cell / 2;
    grid.style.setProperty("--grid-x", `${x.toFixed(1)}px`);
    grid.style.setProperty("--grid-y", `${y.toFixed(1)}px`);
  };
  new ResizeObserver(align).observe(section);
  void document.fonts.ready.then(align);
}
