/**
 * A curva do processador no último passo da instalação. A mesma conta serve o build (o gráfico
 * já vem desenhado) e o navegador (o gráfico anda ao vivo): um valor por segundo, espaçados por
 * igual, ligados por curvas suaves (Catmull-Rom) que passam por cima de cada leitura.
 */

/** Tamanho do desenho, em unidades do SVG: 60 s de largura. */
export const TRACE_W = 300;
export const TRACE_H = 72;
/** Distância entre duas leituras (1 s). */
export const STEP = TRACE_W / 60;

export interface Scale {
  min: number;
  max: number;
}

/** Altura de uma temperatura no desenho (0 é o topo). */
export const yOf = (t: number, s: Scale): number =>
  TRACE_H - ((t - s.min) / (s.max - s.min)) * TRACE_H;

const f = (n: number) => n.toFixed(2);

/**
 * Pontos de controle do trecho entre a leitura `i` e a `i + 1`. Com as leituras espaçadas por
 * igual, o x anda em linha reta dentro do trecho, então dá para achar a altura num ponto do
 * meio do trecho só pela curva do y (`along`).
 */
function controls(ys: readonly number[], i: number): [number, number, number, number] {
  const y0 = ys[Math.max(0, i - 1)] ?? 0;
  const y1 = ys[i] ?? 0;
  const y2 = ys[i + 1] ?? y1;
  const y3 = ys[Math.min(ys.length - 1, i + 2)] ?? y2;
  return [y1, y1 + (y2 - y0) / 6, y2 - (y3 - y1) / 6, y2];
}

/** A altura da curva a uma fração `t` (0 a 1) do trecho entre a leitura `i` e a seguinte. */
export function along(ys: readonly number[], i: number, t: number): number {
  const [a, b, c, d] = controls(ys, i);
  const u = 1 - t;
  return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
}

/** A linha e a área embaixo dela, para uma lista de temperaturas (a primeira em x = 0). */
export function curve(temps: readonly number[], s: Scale): { line: string; area: string } {
  const ys = temps.map((t) => yOf(t, s));
  let line = `M0 ${f(ys[0] ?? 0)}`;
  for (let i = 0; i < ys.length - 1; i++) {
    const [, b, c, d] = controls(ys, i);
    const x = i * STEP;
    line += `C${f(x + STEP / 3)} ${f(b)} ${f(x + (2 * STEP) / 3)} ${f(c)} ${f(x + STEP)} ${f(d)}`;
  }
  const end = (ys.length - 1) * STEP;
  return { line, area: `${line}L${f(end)} ${TRACE_H}L0 ${TRACE_H}Z` };
}
