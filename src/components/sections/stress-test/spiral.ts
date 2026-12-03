/**
 * A geometria do mostrador do teste de carga, a mesma no build e no navegador. O ângulo é o
 * tempo (uma volta inteira são os 10 minutos, a partir do meio-dia, no sentido do relógio) e a
 * distância do centro é a temperatura: quanto mais quente, mais perto da borda, que é o corte.
 * Unidades do viewBox, com o centro em 0,0.
 */
import { stress } from "@/data/stress";

/** raio da temperatura mínima (a borda da leitura do centro) e do corte */
export const R_MIN = 40;
export const R_CUT = 76;

export const radius = (t: number) =>
  R_MIN + ((t - stress.min) / (stress.cut - stress.min)) * (R_CUT - R_MIN);

/** Ângulo do passo, em radianos, a partir do meio-dia no sentido do relógio. */
export const angle = (step: number) => (step / stress.steps) * Math.PI * 2;

/** O ponto do passo `step` com a temperatura `t`. */
export function point(step: number, t: number): [number, number] {
  const a = angle(step);
  const r = radius(t);
  return [Math.sin(a) * r, -Math.cos(a) * r];
}

/** O valor no passo fracionário `at`, entre os dois passos vizinhos. */
export function sample(values: readonly number[], at: number): number {
  const i = Math.max(0, Math.min(Math.floor(at), values.length - 1));
  const next = values[i + 1] ?? values[i] ?? 0;
  const here = values[i] ?? 0;
  return here + (next - here) * Math.min(1, Math.max(0, at - i));
}

/**
 * A linha das temperaturas como curva lisa (Catmull-Rom convertida em Bézier): passa por todos
 * os pontos sem as quinas de uma linha quebrada.
 */
export function spiral(values: readonly number[]): string {
  const pts = values.map((t, i) => point(i, t));
  const at = (i: number) => pts[Math.max(0, Math.min(i, pts.length - 1))] ?? [0, 0];
  const f = (n: number) => n.toFixed(2);
  const [x0, y0] = at(0);
  let d = `M${f(x0)} ${f(y0)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = at(i - 1);
    const [bx, by] = at(i);
    const [cx, cy] = at(i + 1);
    const [dx, dy] = at(i + 2);
    d += `C${f(bx + (cx - ax) / 6)} ${f(by + (cy - ay) / 6)} ${f(cx - (dx - bx) / 6)} ${f(cy - (dy - by) / 6)} ${f(cx)} ${f(cy)}`;
  }
  return d;
}

/**
 * O recorte em fatia que revela o que já aconteceu até a fração `share` da volta: do centro ao
 * meio-dia e dali, no sentido do relógio, até o ângulo atual, passando pelos cantos da caixa.
 * Como cada ângulo é um instante, a fatia mostra exatamente o que já passou. `lead` abre a
 * fatia um tico antes do meio-dia (em radianos), para a marca do 0:00 já nascer acesa inteira;
 * a linha usa zero, senão o fim da volta, que chega ao meio-dia, apareceria antes da hora.
 */
export function wedge(share: number, lead = 0): string {
  if (share >= 1) return "none";
  const edge = (a: number) => {
    const s = Math.sin(a);
    const c = -Math.cos(a);
    const k = 1 / Math.max(Math.abs(s), Math.abs(c));
    return `${(50 + 50 * s * k).toFixed(2)}% ${(50 + 50 * c * k).toFixed(2)}%`;
  };
  const a = Math.max(0, share) * Math.PI * 2;
  const points = ["50% 50%", edge(-lead)];
  const corners: [number, string][] = [
    [Math.PI / 4, "100% 0%"],
    [(3 * Math.PI) / 4, "100% 100%"],
    [(5 * Math.PI) / 4, "0% 100%"],
    [(7 * Math.PI) / 4, "0% 0%"],
  ];
  for (const [corner, p] of corners) if (a > corner) points.push(p);
  points.push(edge(a));
  return `polygon(${points.join(", ")})`;
}
