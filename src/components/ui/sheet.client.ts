/**
 * Folhas: o X fecha, e tocar no fundo escurecido em volta também. Quem abre cada folha é o
 * script de quem a usa (o menu, o aviso do Windows), com `openSheet`.
 */

/** Abre a folha, fechando antes a que estiver aberta: só uma de cada vez. */
export function openSheet(sheet: HTMLDialogElement): void {
  for (const other of document.querySelectorAll<HTMLDialogElement>("[data-sheet][open]")) {
    if (other !== sheet) other.close();
  }
  if (!sheet.open) sheet.showModal();
}

for (const sheet of document.querySelectorAll<HTMLDialogElement>("[data-sheet]")) {
  sheet.querySelector("[data-sheet-close]")?.addEventListener("click", () => sheet.close());
  // o clique no fundo chega no próprio <dialog>, fora da caixa dele
  sheet.addEventListener("click", (event) => {
    if (event.target !== sheet) return;
    const box = sheet.getBoundingClientRect();
    const outside =
      event.clientX < box.left ||
      event.clientX > box.right ||
      event.clientY < box.top ||
      event.clientY > box.bottom;
    if (outside) sheet.close();
  });
}
