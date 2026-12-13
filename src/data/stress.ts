/**
 * Números da demonstração do teste de carga. Um passo vale 5 s; 120 passos são os 10 minutos
 * do teste (a duração padrão do app). O corte é o do processador, que no app vem em 90 °C.
 */

export const stress = {
  /** corte do processador: chegou aqui, o teste para sozinho */
  cut: 90,
  steps: 120,
  /** temperatura do PC parado, antes do teste */
  start: 42,
  secondsPerStep: 5,
  floor: 30,
} as const;

/**
 * Os dois PCs da demonstração, que rodam o teste ao mesmo tempo. `cpu` é onde a temperatura do
 * processador estabilizaria e `k`, a rapidez com que sobe. No cooler fraco ela passaria de
 * 90 °C, então o teste para antes, aos 3:10. No bom, ela estabiliza perto de 77 °C.
 */
export const scenarios = [
  { key: "fraco", label: "Cooler fraco", cpu: 99, k: 0.05 },
  { key: "bom", label: "Cooler bom", cpu: 76.6, k: 0.06 },
] as const;

export type Scenario = (typeof scenarios)[number];

export interface Series {
  /** a temperatura do processador a cada passo */
  cpu: number[];
  /** passo em que o teste parou por calor, ou null se foi até o fim */
  stop: number | null;
}

/** Variação determinística das leituras. O último valor continua estável. */
const noise = (step: number) => {
  const variance = Math.min(1, Math.max(0, (step - 38) / 15), (stress.steps - step) / 8);
  return (
    0.22 * Math.sin(step * 1.3) +
    0.14 * Math.sin(step * 0.47 + 1.9) -
    variance *
      (0.75 +
        0.58 * Math.sin(step * 0.71) +
        0.39 * Math.cos(step * 1.62) +
        0.27 * Math.sin(step * 2.09))
  );
};

/**
 * A temperatura passo a passo: sobe rápido no começo e assenta onde o cooler segura. Se chega
 * ao corte, a série acaba ali, como o teste do app.
 */
export function series(s: Scenario): Series {
  const { start, steps, cut } = stress;
  const cpu: number[] = [];
  for (let step = 0; step <= steps; step++) {
    const t = s.cpu - (s.cpu - start) * Math.exp(-s.k * step) + (step ? noise(step) : 0);
    if (t >= cut) {
      cpu.push(cut);
      return { cpu, stop: step };
    }
    cpu.push(t);
  }
  return { cpu, stop: null };
}

/** O valor no passo fracionário `at`, entre os dois passos vizinhos. */
export function sample(values: readonly number[], at: number): number {
  const i = Math.max(0, Math.min(Math.floor(at), values.length - 1));
  const next = values[i + 1] ?? values[i] ?? 0;
  const here = values[i] ?? 0;
  return here + (next - here) * Math.min(1, Math.max(0, at - i));
}

/** Coordenadas compartilhadas pela linha e pelo marcador da amostra atual. */
export function level(value: number): number {
  return (stress.cut - value) / (stress.cut - stress.floor);
}
