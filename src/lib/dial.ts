/** Rastros de cor dos mostradores, calculados no build. Ângulos em graus, 0° às 3 horas. */

export interface Glow {
  /** onde a peça está no anel */
  readonly angle: number;
  readonly color: string;
}

const mod = (n: number) => ((n % 360) + 360) % 360;
const signed = (d: number) => mod(d + 180) - 180;

/**
 * A cor da linha nasce em cada peça: nela tem a cor da peça e, para os dois lados, vai perdendo
 * força devagar até sumir no meio do caminho até a vizinha (no máximo `reachMax` graus).
 * `tone` é a força da cor na peça, em %. Devolve um conic-gradient para recortar num traço.
 *
 * O navegador já interpola em linha reta entre duas paradas, então elas só ficam onde a curva
 * muda: nas bordas do trecho cheio em volta de cada peça e em `FADE_STEPS` pontos ao longo do
 * esmaecimento, mais juntos no começo, onde a curva cai mais rápido.
 * O conic-gradient conta a partir do meio-dia; os ângulos das peças, a partir das 3 horas.
 */
const FADE_STEPS = 7;
const HOLD = 4;

export function trackGradient(glows: readonly Glow[], tone: number, reachMax = 80): string {
  const bubbles = glows.map((g) => ({ at: mod(g.angle + 90), color: g.color }));
  if (bubbles.length === 0) return "none";
  const lit = bubbles.map((b) => {
    const others = bubbles.filter((o) => o !== b);
    const reach = (dir: number) => {
      const gaps = others.map((o) => mod((o.at - b.at) * dir));
      return Math.min(reachMax, (gaps.length ? Math.min(...gaps) : 360) / 2 - 2);
    };
    return { ...b, ahead: reach(1), behind: reach(-1) };
  });
  const weight = (theta: number, b: (typeof lit)[number]) => {
    const d = signed(theta - b.at);
    if (Math.abs(d) <= HOLD) return 1;
    const t = (Math.abs(d) - HOLD) / ((d > 0 ? b.ahead : b.behind) - HOLD);
    return t >= 1 ? 0 : (1 - t) ** 1.7;
  };
  const colorAt = (theta: number) => {
    let best = { w: 0, color: "" };
    for (const b of lit) {
      const w = weight(theta, b);
      if (w > best.w) best = { w, color: b.color };
    }
    const pct = Math.round(best.w * tone);
    return pct === 0 ? "transparent" : `color-mix(in oklab, ${best.color} ${pct}%, transparent)`;
  };

  // os pontos onde a curva muda, de cada peça para os dois lados, mais o começo e o fim
  const points = new Set<number>([0, 360]);
  for (const b of lit) {
    for (const [dir, reach] of [
      [1, b.ahead],
      [-1, b.behind],
    ] as const) {
      for (let k = 0; k <= FADE_STEPS; k++) {
        const t = (k / FADE_STEPS) ** 1.4;
        const d = HOLD + t * (reach - HOLD);
        points.add(Math.round(mod(b.at + dir * d) * 10) / 10);
      }
    }
  }
  const sorted = [...points].sort((a, b) => a - b);

  const stops: string[] = [];
  let last = "";
  for (const [i, theta] of sorted.entries()) {
    const color = colorAt(theta);
    const next = sorted[i + 1];
    // trechos apagados seguidos viram um só; o último ponto sempre fecha o círculo
    if (color === last && color === "transparent" && next !== undefined) {
      if (colorAt(next) === "transparent") continue;
    }
    stops.push(`${color} ${theta}deg`);
    last = color;
  }
  return `conic-gradient(${stops.join(", ")})`;
}
