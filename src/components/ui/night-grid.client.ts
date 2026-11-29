/** A faixa da grade escura só desce enquanto a tela dela está à vista. */
for (const grid of document.querySelectorAll<HTMLElement>("[data-night-grid]")) {
  grid.toggleAttribute("data-paused", true);
  new IntersectionObserver((entries) => {
    grid.toggleAttribute("data-paused", !entries.some((e) => e.isIntersecting));
  }).observe(grid);
}
