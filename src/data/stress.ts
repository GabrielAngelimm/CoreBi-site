/**
 * Números da demonstração do teste de carga. Um passo vale 5 s; 120 passos são os 10 minutos
 * do teste (a duração padrão do app). O corte é o do processador, que no app vem em 90 °C.
 */
import { tidy } from "@/lib/format";

export const stress = {
  /** temperatura que fica no centro do mostrador; a linha nunca chega tão baixo */
  min: 35,
  /** corte do processador: chegou aqui, o teste para sozinho */
  cut: 90,
  steps: 120,
  /** temperatura do PC parado, antes do teste */
  start: 42,
} as const;

/**
 * Os dois PCs da demonstração, na ordem em que rodam. `cpu` é onde a temperatura do
 * processador estabilizaria e `k`, a rapidez com que sobe. No cooler fraco ela passaria de
 * 90 °C, então o teste para antes, aos 3:10.
 */
export const scenarios = [
  { label: "Cooler fraco", cpu: 99, k: 0.05 },
  { label: "Cooler bom", cpu: 77, k: 0.06 },
] as const;

export type Scenario = (typeof scenarios)[number];

export interface Series {
  /** a temperatura do processador a cada passo */
  cpu: number[];
  /** passo em que o teste parou por calor, ou null se foi até o fim */
  stop: number | null;
}

/** O ruído miúdo de um sensor de verdade, sempre igual: o número vive, a linha quase não sente. */
const noise = (step: number) => 0.22 * Math.sin(step * 1.3) + 0.14 * Math.sin(step * 0.47 + 1.9);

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

/** O passo como o tempo do teste se fala: 38 → "3:10". */
export function elapsed(step: number): string {
  const s = Math.round(step * 5);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** As legendas da demonstração, as mesmas no HTML e na animação. */
export const captions = {
  running: "testando, tudo em 100\u00a0%…",
  stopped: (step: number) =>
    tidy(`bateu ${stress.cut}\u00a0°C aos ${elapsed(step)} e o teste parou sozinho.`),
  done: (peak: number) => tidy(`10 minutos firmes, sem passar de ${peak}\u00a0°C.`),
};
