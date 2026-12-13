import { required } from "@/scripts/motion";

// A projeção é a mesma para toda a matriz. O topo muda de altura, a base não.
const pitch = 16;
const tilt = -0.32;
const squash = 0.78;
const radius = 34;
const cos = Math.cos(tilt),
  sin = Math.sin(tilt);
const project = (x: number, y: number) => ({
  x: pitch * (x * cos - y * sin),
  y: pitch * squash * (x * sin + y * cos),
});
const clamp = (n: number) => Math.max(0, Math.min(1, n));

function relief(root: HTMLElement) {
  const canvas = required<HTMLCanvasElement>(root, "canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return root.classList.add("unavailable");

  // A amostragem usa o mesmo SVG do cabeçalho, inclusive o i de outra cor.
  const outlines = [...root.querySelectorAll("polygon")].map((p) => ({
    path: new Path2D("M" + p.getAttribute("points") + "Z"),
    core: p.classList.contains("core"),
  }));
  const pins: {
    x: number;
    y: number;
    fade: number;
    material: "base" | "metal" | "mint";
    light: number;
    delay: number;
    pressure: number;
    lift: number;
    finish: number;
    row: number;
    shade: number;
  }[] = [];
  for (let j = -radius; j <= radius; j++) {
    for (let i = -radius; i <= radius; i++) {
      const { x, y } = project(i, j);
      const edge = clamp((1 - Math.hypot(x / 550, y / 452)) * 2.75);
      const fade = edge * edge * (3 - 2 * edge);
      if (fade === 0) continue;
      const part = outlines.find((o) => ctx.isPointInPath(o.path, 128 + 5 * i, 128 + 5 * j));
      const material = part ? (part.core ? "mint" : "metal") : "base";
      const light = clamp(
        0.5 + 0.26 * Math.sin(i * 0.16 + j * 0.12) - y / 1250 + 0.06 * Math.sin(i * 41 + j * 27),
      );
      pins.push({
        x: Math.round(x + 560),
        y: Math.round(y + 508),
        pressure: 0,
        lift: 0,
        finish: 0,
        row: 0,
        shade: -1,
        fade,
        material,
        light,
        delay: clamp(0.5 + (x + y * 0.62) / 1010),
      });
    }
  }
  pins.sort((a, b) => a.y - b.y);

  // Pré-renderiza as faces em poucos tons. Cada quadro só recorta a altura de cada pino.
  const tiles = document.createElement("canvas");
  const paint = tiles.getContext("2d");
  if (!paint) return root.classList.add("unavailable");
  const tones = 12,
    tileWidth = 24,
    tileHeight = 126,
    top = 10;
  tiles.width = tones * tileWidth;
  // Tons intermediários entre o grafite e o verde evitam uma borda brusca na onda.
  const accents = 18;
  tiles.height = (3 + accents) * tileHeight;
  const half = 0.442;
  const corners = [
    project(-half, -half),
    project(half, -half),
    project(half, half),
    project(-half, half),
  ] as const;
  const [a, b, c, d] = corners;
  const face = new Path2D();
  face.moveTo(a.x, a.y);
  for (const v of [b, c, d]) face.lineTo(v.x, v.y);
  face.closePath();
  for (let row = 0; row < 3 + accents; row++) {
    const accent = row === 2 ? 1 : Math.max(0, row - 2) / accents;
    const ramp = (n: number) =>
      `rgb(${n * (0.92 - 0.55 * accent)},${n * (0.98 + 0.14 * accent)},${n * (1.03 - 0.06 * accent)})`;
    for (let t = 0; t < tones; t++) {
      const f = t / (tones - 1);
      const n = row === 1 ? 155 + f * 110 : row === 2 ? 145 + f * 90 : 20 + f * 45 + accent * 74;
      paint.save();
      paint.translate(t * tileWidth + tileWidth / 2, row * tileHeight + top);
      for (const [from, to, gain] of [
        [d, c, 0.56],
        [c, b, 0.33],
      ] as const) {
        const side = paint.createLinearGradient(0, 3, 0, 65);
        side.addColorStop(0, ramp(n * gain));
        side.addColorStop(1, ramp(n * gain * 0.33));
        paint.fillStyle = side;
        paint.beginPath();
        paint.moveTo(from.x, from.y);
        paint.lineTo(to.x, to.y);
        paint.lineTo(to.x, 115);
        paint.lineTo(from.x, 115);
        paint.fill();
      }
      const surface = paint.createLinearGradient(-6, -5, 4, 7);
      surface.addColorStop(0, ramp(n * 1.12));
      surface.addColorStop(1, ramp(n * 0.92));
      paint.fillStyle = surface;
      paint.fill(face);
      paint.strokeStyle =
        row === 1 || row === 2 ? "#ffffff77" : `rgba(177,209,227,${0.13 + accent * 0.26})`;
      paint.lineWidth = 0.9;
      paint.beginPath();
      paint.moveTo(d.x, d.y);
      paint.lineTo(a.x, a.y);
      paint.lineTo(b.x, b.y);
      paint.stroke();
      paint.restore();
    }
  }

  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const sweep = 760;
  const ascent = 760;
  let last = performance.now();
  let elapsed = reduce.matches ? Infinity : 0;
  let frame = 0;
  let hovering = false;
  let x = 0,
    y = 0;

  // A distância é medida até a face visível em repouso, e não até a base do pino.
  // A subida rápida e a volta mais lenta deixam um rastro curto sob o cursor.
  function draw(now: number) {
    if (!ctx) return;
    frame = 0;
    const dt = Math.min(64, Math.max(1, now - last));
    // Um quadro demorado não deve consumir toda a subida da marca.
    if (elapsed < sweep + ascent) elapsed += dt;
    last = now;
    const up = 1 - Math.exp(-dt / 48);
    const down = 1 - Math.exp(-dt / 110);
    let moving = elapsed < sweep + ascent;
    let left = canvas.width,
      right = 0,
      upper = canvas.height,
      lower = 0;
    for (const pin of pins) {
      const phase = elapsed - pin.delay * sweep;
      const t = clamp(phase / ascent);
      const rise = 1 - (1 - t) ** 4 * (1 + 4 * t);
      const height = pin.material === "base" ? 0 : pin.material === "mint" ? 74 : 56;
      const faceY = pin.y - height;
      const distance = ((pin.x - x) ** 2 + (faceY - y) ** 2) / (132 * 132);
      const target = hovering && distance < 1 ? (1 - distance) ** 3 : 0;
      const delta = target - pin.pressure;
      if (reduce.matches || Math.abs(delta) < 0.003) pin.pressure = reduce.matches ? 0 : target;
      else {
        pin.pressure += delta * (delta > 0 ? up : down);
        moving = true;
      }
      const touch = pin.pressure;
      // O metal ganha cor à medida que o pino sobe, sem desenhar uma marca plana no primeiro quadro.
      const finish = height ? Math.round(rise * 32) / 32 : 0;
      const lift = Math.round(height * rise + touch * (height ? 18 : 27));
      const accent = Math.round(touch * accents);
      const row =
        height && finish > 0 ? (pin.material === "mint" ? 2 : 1) : accent ? 2 + accent : 0;
      const shade = Math.round((tones - 1) * clamp(pin.light + touch * (height ? 0.4 : 0.23)));
      if (pin.lift === lift && pin.shade === shade && pin.row === row && pin.finish === finish)
        continue;
      left = Math.min(left, pin.x - tileWidth / 2);
      right = Math.max(right, pin.x + tileWidth / 2);
      upper = Math.min(upper, pin.y - top - Math.max(lift, pin.lift));
      lower = Math.max(lower, pin.y + 11);
      pin.lift = lift;
      pin.row = row;
      pin.finish = finish;
      pin.shade = shade;
    }

    // Recompõe apenas a região alterada, na ordem de profundidade original.
    if (left < right) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(left, upper, right - left, lower - upper);
      ctx.clip();
      ctx.clearRect(left, upper, right - left, lower - upper);
      for (const pin of pins) {
        const dx = pin.x - tileWidth / 2,
          dy = pin.y - top - pin.lift;
        if (dx >= right || dx + tileWidth <= left || dy >= lower || pin.y + 11 <= upper) continue;
        const h = pin.lift + 21;
        ctx.globalAlpha = pin.fade * 0.56;
        if (pin.finish > 0) {
          if (pin.finish < 1) {
            ctx.drawImage(tiles, pin.shade * tileWidth, 0, tileWidth, h, dx, dy, tileWidth, h);
          }
          ctx.globalAlpha = pin.finish;
        }
        ctx.drawImage(
          tiles,
          pin.shade * tileWidth,
          pin.row * tileHeight,
          tileWidth,
          h,
          dx,
          dy,
          tileWidth,
          h,
        );
      }
      ctx.restore();
    }
    if (moving) schedule();
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  function point(event: PointerEvent) {
    if (reduce.matches || event.pointerType !== "mouse" || event.buttons !== 0) return;
    const rect = canvas.getBoundingClientRect();
    x = ((event.clientX - rect.left) * canvas.width) / rect.width;
    y = ((event.clientY - rect.top) * canvas.height) / rect.height;
    // Os cantos transparentes da tela continuam com o cursor padrão.
    const inside = Math.hypot((x - 560) / 515, (y - 488) / 435) <= 1;
    if (!inside) {
      if (hovering) leave();
      return;
    }
    if (!hovering) {
      hovering = true;
      canvas.classList.add("tracking");
      if (!frame) last = performance.now() - 16;
    }
    schedule();
  }
  function leave() {
    hovering = false;
    canvas.classList.remove("tracking");
    schedule();
  }
  reduce.addEventListener("change", () => {
    elapsed = Infinity;
    leave();
  });
  canvas.addEventListener("pointermove", point);
  canvas.addEventListener("pointerleave", leave);
  canvas.addEventListener("pointercancel", leave);
  window.addEventListener("blur", leave);
  draw(last);
  root.classList.add("ready");
}
relief(required(document, "[data-relief]"));
