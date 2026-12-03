/** Números da demonstração do teste de carga. Um passo vale 5 s; 120 passos são 10 min. */
export const stress = {
  /** faixa do gráfico, em °C */
  min: 35,
  max: 95,
  cut: 85,
  steps: 120,
  /** temperatura do PC parado, antes do teste */
  start: 42,
} as const;

/**
 * Os dois PCs que a demonstração alterna. `cpu` e `gpu` são onde cada temperatura
 * estabilizaria; `k` é a rapidez com que sobe. No cooler fraco o processador passaria de
 * 85 °C, então o teste para antes.
 */
export const scenarios = [
  { label: "Cooler bom", cpu: 77, gpu: 71, k: 0.06 },
  { label: "Cooler fraco", cpu: 96, gpu: 73, k: 0.045 },
] as const;

export type Scenario = (typeof scenarios)[number];

export interface Series {
  cpu: number[];
  gpu: number[];
  /** passo em que o teste parou por calor, ou null se foi até o fim */
  stop: number | null;
}

/** Um tremor pequeno e sempre igual, para a curva não sair lisa como régua. */
const jitter = (step: number, seed: number) =>
  0.35 * Math.sin(step * 1.7 + seed) + 0.22 * Math.sin(step * 0.63 + seed * 2.1);

/**
 * As temperaturas passo a passo de um PC: sobem rápido no começo e assentam onde o cooler
 * segura. Se o processador chega a 85 °C, a série acaba ali, como o teste do app.
 */
export function series(s: Scenario): Series {
  const { start, steps, cut } = stress;
  const cpu: number[] = [];
  const gpu: number[] = [];
  for (let step = 0; step <= steps; step++) {
    const lift = step === 0 ? 0 : 1;
    const c = s.cpu - (s.cpu - start) * Math.exp(-s.k * step) + jitter(step, 0.4) * lift;
    const g = s.gpu - (s.gpu - start) * Math.exp(-s.k * 0.8 * step) + jitter(step, 2.3) * lift;
    if (c >= cut) {
      cpu.push(cut);
      gpu.push(g);
      return { cpu, gpu, stop: step };
    }
    cpu.push(c);
    gpu.push(g);
  }
  return { cpu, gpu, stop: null };
}
