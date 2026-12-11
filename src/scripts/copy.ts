for (const button of document.querySelectorAll<HTMLButtonElement>("[data-copy]")) {
  button.hidden = false;
  const original = button.getAttribute("aria-label") ?? "Copiar";
  button.addEventListener("click", async () => {
    if (button.dataset["busy"]) return;
    button.dataset["busy"] = "true";
    let message = "Copiado";
    try {
      await navigator.clipboard.writeText(button.dataset["copy"] ?? "");
    } catch {
      const target = button.parentElement?.querySelector("code");
      if (target) window.getSelection()?.selectAllChildren(target);
      message = "Copie a seleção";
    }
    button.textContent = message;
    button.setAttribute("aria-label", message);
    window.setTimeout(() => {
      button.textContent = "Copiar";
      button.setAttribute("aria-label", original);
      delete button.dataset["busy"];
    }, 2000);
  });
}
