const tools = document.querySelectorAll<HTMLButtonElement>(".tools h3 button");
function select(button: HTMLButtonElement) {
  for (const item of tools) {
    item.setAttribute("aria-expanded", String(item === button));
    item.setAttribute("aria-disabled", String(item === button));
  }
}

function fromLocation() {
  const active = Array.from(tools).find((b) => b.closest("article")?.id === location.hash.slice(1));
  if (!active) return;
  select(active);
  const target = matchMedia("(max-width:840px)").matches ? active : active.closest(".tools");
  target?.scrollIntoView({ block: "start", behavior: "instant" });
}
if (tools[0]) select(tools[0]);
fromLocation();
window.addEventListener("hashchange", fromLocation);

tools.forEach((button) =>
  button.addEventListener("click", () => {
    if (button.getAttribute("aria-expanded") === "true") return;
    const top = button.getBoundingClientRect().top;
    select(button);
    // Em telas estreitas, fechar o bloco anterior deslocaria o botão que acabou de receber o toque.
    if (matchMedia("(max-width:840px)").matches) {
      const offset = button.getBoundingClientRect().top - top;
      if (offset !== 0) window.scrollBy({ top: offset, behavior: "instant" });
      if (top > innerHeight / 2) button.scrollIntoView({ block: "start" });
    }
    history.replaceState(null, "", "#" + (button.closest("article")?.id ?? "ferramentas"));
  }),
);

const apps = document.querySelector(".apps");
const count = document.querySelector("[data-count]");
function updateCount() {
  if (!apps || !count) return;
  const n = apps.querySelectorAll("input:checked").length;
  count.textContent = n === 1 ? "1 selecionado" : n + " selecionados";
}
apps?.addEventListener("change", updateCount);
updateCount();
