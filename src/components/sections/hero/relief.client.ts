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
  if (!ctx) return;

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
  }[] = [];
  for (let j = -radius; j <= radius; j++) {
    for (let i = -radius; i <= radius; i++) {
      const { x, y } = project(i, j);
      const fade = clamp((1 - Math.hypot(x / 560, y / 480)) * 3.3);
      if (fade === 0) continue;
      const part = outlines.find((o) => ctx.isPointInPath(o.path, 128 + 5 * i, 128 + 5 * j));
      const material = part ? (part.core ? "mint" : "metal") : "base";
      const light = clamp(
        0.5 + 0.26 * Math.sin(i * 0.16 + j * 0.12) - y / 1250 + 0.06 * Math.sin(i * 41 + j * 27),
      );
      pins.push({
        x: x + 560,
        y: y + 508,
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
  if (!paint) return;
  const tones = 12,
    tileWidth = 24,
    tileHeight = 110,
    top = 10;
  tiles.width = tones * tileWidth;
  tiles.height = 3 * tileHeight;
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
  const ramp = (n: number, mint: boolean) =>
    mint ? `rgb(${n * 0.37},${n * 1.12},${n * 0.97})` : `rgb(${n * 0.92},${n * 0.98},${n * 1.03})`;
  const palette = () => {
    const light = document.documentElement.dataset["theme"] === "light";
    paint.clearRect(0, 0, tiles.width, tiles.height);
    for (const row of [0, 1, 2]) {
      for (let t = 0; t < tones; t++) {
        const f = t / (tones - 1);
        const n =
          row === 0
            ? light
              ? 195 + f * 47
              : 20 + f * 45
            : row === 1
              ? light
                ? 27 + f * 55
                : 155 + f * 110
              : light
                ? 85 + f * 53
                : 145 + f * 90;
        const mint = row === 2;
        paint.save();
        paint.translate(t * tileWidth + tileWidth / 2, row * tileHeight + top);
        for (const [from, to, gain] of [
          [d, c, 0.56],
          [c, b, 0.33],
        ] as const) {
          const side = paint.createLinearGradient(0, 3, 0, 65);
          side.addColorStop(0, ramp(n * gain, mint));
          side.addColorStop(1, ramp(n * gain * 0.33, mint));
          paint.fillStyle = side;
          paint.beginPath();
          paint.moveTo(from.x, from.y);
          paint.lineTo(to.x, to.y);
          paint.lineTo(to.x, 98);
          paint.lineTo(from.x, 98);
          paint.fill();
        }
        const surface = paint.createLinearGradient(-6, -5, 4, 7);
        surface.addColorStop(0, ramp(n * 1.12, mint));
        surface.addColorStop(1, ramp(n * 0.92, mint));
        paint.fillStyle = surface;
        paint.fill(face);
        paint.strokeStyle = row === 0 ? "#b1d1e321" : "#ffffff77";
        paint.lineWidth = 0.9;
        paint.beginPath();
        paint.moveTo(d.x, d.y);
        paint.lineTo(a.x, a.y);
        paint.lineTo(b.x, b.y);
        paint.stroke();
        paint.restore();
      }
    }
  };
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const begin = performance.now();
  let glow = -Infinity;
  let focusX = 0,
    focusY = 0;
  let frame = 0;
  function draw(now: number) {
    if (!ctx) return;
    frame = 0;
    const elapsed = reduce.matches ? Infinity : now - begin;
    const age = reduce.matches ? Infinity : now - glow;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const pin of pins) {
      const phase = elapsed - pin.delay * 1040;
      const rise = 1 - (1 - clamp(phase / 760)) ** 4;
      const wave = phase > 0 && phase < 560 ? Math.sin((phase * Math.PI) / 560) ** 2 : 0;
      const hover =
        age < 1100
          ? Math.exp(-(((Math.hypot(pin.x - focusX, pin.y - focusY) - age * 0.62) / 72) ** 2)) *
            clamp(1 - age / 1100)
          : 0;
      const raised = pin.material !== "base";
      const level = raised ? rise * (pin.material === "mint" ? 74 : 56) : 0;
      const lift = Math.round(level + wave * 18 + hover * 29);
      const row = !raised || rise === 0 ? 0 : pin.material === "mint" ? 2 : 1;
      const shade = Math.round((tones - 1) * clamp(pin.light + 0.32 * wave + 0.65 * hover));
      const h = lift + 21;
      ctx.globalAlpha = raised ? 1 : pin.fade * pin.fade * 0.68;
      ctx.drawImage(
        tiles,
        shade * tileWidth,
        row * tileHeight,
        tileWidth,
        h,
        Math.round(pin.x) - tileWidth / 2,
        Math.round(pin.y) - top - lift,
        tileWidth,
        h,
      );
    }
    if (elapsed < 1810 || age < 1100) frame = requestAnimationFrame(draw);
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  function theme() {
    palette();
    schedule();
  }
  new MutationObserver(theme).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  reduce.addEventListener("change", schedule);
  palette();
  draw(begin);
  root.classList.add("ready");
  function pulse(event: PointerEvent) {
    if (reduce.matches || performance.now() - begin < 1650 || performance.now() - glow < 650)
      return;
    const rect = canvas.getBoundingClientRect();
    focusX = ((event.clientX - rect.left) * canvas.width) / rect.width;
    focusY = ((event.clientY - rect.top) * canvas.height) / rect.height;
    glow = performance.now();
    schedule();
  }
  canvas.addEventListener("pointerenter", pulse);
  canvas.addEventListener("pointerdown", pulse);
}
relief(required(document, "[data-relief]"));
