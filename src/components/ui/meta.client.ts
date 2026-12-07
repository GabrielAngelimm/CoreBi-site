/** Linhas de dados (Meta.astro): o item que começa uma linha nova perde o ponto separador. */
function mark(meta: HTMLElement): void {
  const items = [...meta.children] as HTMLElement[];
  items.forEach((item) => item.classList.remove("line-start"));
  let top = items[0]?.offsetTop ?? 0;
  for (const item of items.slice(1)) {
    if (item.offsetTop > top + 2) {
      item.classList.add("line-start");
      top = item.offsetTop;
    }
  }
}

const metas = [...document.querySelectorAll<HTMLElement>("[data-meta]")];
const all = () => metas.forEach(mark);
all();
void document.fonts.ready.then(all);
let timer: number | undefined;
window.addEventListener("resize", () => {
  window.clearTimeout(timer);
  timer = window.setTimeout(all, 100);
});
