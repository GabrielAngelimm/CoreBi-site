/**
 * "Baixar para Windows" baixa direto no Windows. Fora dele (celular, Mac, Linux) o mesmo
 * botão abre o aviso de que o CoreBi é para o PC, com o link para mandar ao computador.
 * O href continua sendo o do instalador: sem JavaScript, ele baixa em qualquer lugar.
 */
import { openSheet } from "@/components/ui/sheet.client";

const CONFIRM_MS = 1800;

interface UADataNavigator extends Navigator {
  userAgentData?: { platform?: string };
}

function onWindows(): boolean {
  const nav = navigator as UADataNavigator;
  if (/Android|iPhone|iPad|iPod/i.test(nav.userAgent)) return false;
  const platform = nav.userAgentData?.platform || nav.platform || "";
  return /^win/i.test(platform) || /Windows NT/.test(nav.userAgent);
}

const notice = document.querySelector<HTMLDialogElement>("#windows-notice");

if (notice && !onWindows()) {
  document.addEventListener("click", (event) => {
    const link = (event.target as Element | null)?.closest<HTMLAnchorElement>("[data-download]");
    if (!link || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    openSheet(notice);
  });
}

/** Mostra "Link copiado" no próprio botão por alguns segundos. */
function showCopied(button: HTMLElement): void {
  const label = button.querySelector("[data-share-label]");
  if (!label) return;
  const original = label.textContent;
  label.textContent = "Link copiado";
  window.setTimeout(() => (label.textContent = original), CONFIRM_MS);
}

/** Com o compartilhar do sistema, abre a lista de apps; sem ele (ou se falhar), copia o link. */
async function share(button: HTMLElement): Promise<void> {
  const url = button.dataset["url"] ?? location.href;
  const text = button.dataset["text"] ?? "";
  if (navigator.share) {
    try {
      await navigator.share({ title: "CoreBi", text, url });
      return;
    } catch (error) {
      // a pessoa fechou a lista: nada a fazer
      if (error instanceof DOMException && error.name === "AbortError") return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    showCopied(button);
  } catch {
    window.prompt("Copie o link do CoreBi:", url);
  }
}

document.querySelectorAll<HTMLElement>("[data-share]").forEach((button) => {
  button.addEventListener("click", () => void share(button));
});
