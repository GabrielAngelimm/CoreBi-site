/**
 * Folhas: o X fecha, tocar no fundo escurecido em volta também e, no celular, arrastar a folha
 * para baixo pela alça. Quem abre cada folha é o script de quem a usa (o menu, o aviso do
 * Windows), com `openSheet`.
 *
 * O arraste segue as duas fases de um gesto:
 * - com o dedo na tela, a folha é o dedo: anda 1:1, sem transição; para cima ela resiste em
 *   vez de travar, e o fundo clareia junto com ela;
 * - ao soltar, fecha se desceu mais de 30% da altura ou se foi um peteleco, e senão volta
 *   rápido. As duas saídas partem de onde a folha está, pela transição do CSS.
 * E dá para pegar a folha no meio da descida: ela só fecha de verdade quando chega embaixo, e
 * o dedo que a alcança antes continua o arraste da posição em que ela está na tela.
 */

/** Abre a folha, fechando antes a que estiver aberta: só uma de cada vez. */
export function openSheet(sheet: HTMLDialogElement): void {
  for (const other of document.querySelectorAll<HTMLDialogElement>("[data-sheet][open]")) {
    if (other !== sheet) other.close();
  }
  if (!sheet.open) sheet.showModal();
}

const DISMISS_SHARE = 0.3; // fração da altura que fecha ao soltar
const DISMISS_SPEED = 0.11; // px/ms: um peteleco para baixo fecha mesmo curto
const MIN_FLICK = 24; // px: tremer o dedo no lugar não conta como peteleco
const START = 6; // px antes de assumir que é arraste e não toque
const phone = matchMedia("(max-width: 639px)");

/** Resistência para cima: quanto mais longe, menos a folha acompanha. */
const rubberband = (over: number, size: number) => (over * size * 0.55) / (size + 0.55 * over);

function draggable(sheet: HTMLDialogElement): void {
  const handle = sheet.querySelector<HTMLElement>("[data-sheet-handle]");
  if (!handle) return;

  let id: number | null = null;
  let startY = 0;
  let offset = 0;
  let dragging = false;
  let samples: { t: number; y: number }[] = [];

  const place = (y: number) => {
    offset = y;
    sheet.style.transform = `translateY(${y}px)`;
    const progress = Math.max(0, Math.min(1, y / sheet.offsetHeight));
    sheet.style.setProperty("--drag", progress.toFixed(3));
  };

  const reset = () => {
    sheet.removeAttribute("data-dragging");
    sheet.style.transform = "";
    sheet.style.removeProperty("--drag");
    id = null;
    dragging = false;
    samples = [];
  };

  /** Onde a folha está agora na tela, mesmo no meio de uma transição. */
  const shownOffset = () => new DOMMatrixReadOnly(getComputedStyle(sheet).transform).m42;

  handle.addEventListener("pointerdown", (event) => {
    // só no celular, só um dedo, e nunca a partir do X
    if (!phone.matches || id !== null || (event.target as Element).closest("button")) return;
    id = event.pointerId;
    let from = 0;
    if (sheet.hasAttribute("data-closing")) {
      // pegou no meio da descida: a folha para onde está e segue o dedo dali
      from = shownOffset();
      sheet.removeAttribute("data-closing");
      sheet.setAttribute("data-dragging", "");
      dragging = true;
      handle.setPointerCapture(event.pointerId);
      place(from);
    }
    startY = event.clientY - from;
    samples = [{ t: event.timeStamp, y: from }];
  });

  handle.addEventListener("pointermove", (event) => {
    if (event.pointerId !== id) return;
    const dy = event.clientY - startY;
    if (!dragging) {
      if (Math.abs(dy) < START) return;
      dragging = true;
      handle.setPointerCapture(event.pointerId);
      sheet.setAttribute("data-dragging", "");
    }
    place(dy >= 0 ? dy : -rubberband(-dy, sheet.offsetHeight));
    samples.push({ t: event.timeStamp, y: dy });
    if (samples.length > 5) samples.shift();
  });

  const release = (event: PointerEvent) => {
    if (event.pointerId !== id) return;
    if (!dragging) {
      id = null;
      return;
    }
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const close = event.type === "pointerup" && offset > sheet.offsetHeight * DISMISS_SHARE;
      reset();
      if (close) sheet.close();
      return;
    }
    const first = samples[0];
    const last = samples.at(-1);
    const speed = first && last && last.t > first.t ? (last.y - first.y) / (last.t - first.t) : 0;
    // um gesto cancelado pelo sistema não é decisão de ninguém: a folha volta e fica aberta
    const close =
      event.type === "pointerup" &&
      (offset > sheet.offsetHeight * DISMISS_SHARE ||
        (speed > DISMISS_SPEED && offset > MIN_FLICK));
    // a volta é mais rápida que a abertura: a interface não discorda da pessoa em câmera lenta
    sheet.setAttribute(close ? "data-closing" : "data-snapping", "");
    reset();
  };

  handle.addEventListener("pointerup", release);
  handle.addEventListener("pointercancel", release);
  sheet.addEventListener("transitionend", (event) => {
    if (event.target !== sheet || event.propertyName !== "transform") return;
    sheet.removeAttribute("data-snapping");
    // chegou embaixo sem ninguém pegar: agora fecha de verdade
    if (sheet.hasAttribute("data-closing")) {
      sheet.removeAttribute("data-closing");
      sheet.close();
    }
  });
  sheet.addEventListener("close", () => {
    sheet.removeAttribute("data-closing");
    reset();
  });
}

/** O toque caiu no fundo escurecido? Ele chega no próprio <dialog>, fora da caixa dele. */
function onBackdrop(sheet: HTMLDialogElement, event: MouseEvent): boolean {
  if (event.target !== sheet) return false;
  const box = sheet.getBoundingClientRect();
  return (
    event.clientX < box.left ||
    event.clientX > box.right ||
    event.clientY < box.top ||
    event.clientY > box.bottom
  );
}

for (const sheet of document.querySelectorAll<HTMLDialogElement>("[data-sheet]")) {
  sheet.querySelector("[data-sheet-close]")?.addEventListener("click", () => sheet.close());
  // fecha só se o toque começou e terminou no fundo: selecionar um texto da folha e soltar o
  // mouse fora dela também vira um clique no <dialog>, e isso não é pedir para fechar
  let pressedBackdrop = false;
  sheet.addEventListener("pointerdown", (event) => {
    pressedBackdrop = onBackdrop(sheet, event);
  });
  sheet.addEventListener("click", (event) => {
    if (pressedBackdrop && onBackdrop(sheet, event)) sheet.close();
    pressedBackdrop = false;
  });
  draggable(sheet);
}
