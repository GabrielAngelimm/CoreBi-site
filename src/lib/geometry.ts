/** Geometria dos mostradores (anéis, arcos e marcas). Ângulos em graus, 0° às 3 horas, sentido horário. */

export interface Point {
  readonly x: number;
  readonly y: number;
}

const round = (n: number) => Math.round(n * 100) / 100;

export function polar(angle: number, radius: number): Point {
  const t = (angle * Math.PI) / 180;
  return { x: round(Math.cos(t) * radius), y: round(Math.sin(t) * radius) };
}

function linePath(angle: number, r0: number, r1: number): string {
  const a = polar(angle, r0);
  const b = polar(angle, r1);
  return `M${a.x} ${a.y}L${b.x} ${b.y}`;
}

/** Marcas de um mostrador: `count` riscos entre `from` e `to`; a cada `majorEvery`, um risco maior. */
export function ticks(options: {
  from: number;
  to: number;
  count: number;
  radius: number;
  length: number;
  majorLength?: number;
  majorEvery?: number;
}): string[] {
  const { from, to, count, radius, length, majorLength = length, majorEvery = 0 } = options;
  const step = (to - from) / (count - 1);
  return Array.from({ length: count }, (_, i) => {
    const size = majorEvery && i % majorEvery === 0 ? majorLength : length;
    return linePath(from + step * i, radius, radius - size);
  });
}
