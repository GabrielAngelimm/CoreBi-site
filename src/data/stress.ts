/**
 * Números da demonstração do teste de carga. Um passo vale 5 s; 120 passos são os 10 minutos
 * do teste (a duração padrão do app). O corte é o do processador, que no app vem em 90 °C.
 */
import { tidy } from "@/lib/format";

export const stress = {
  /** corte do processador: chegou aqui, o teste para sozinho */
  cut: 90,
  steps: 120,
  /** temperatura do PC parado, antes do teste */
  start: 42,
  /** quantos segundos do teste cada listra da faixa resume */
  stripe: 10,
} as const;

/**
 * Os dois PCs da demonstração, que rodam o teste ao mesmo tempo. `cpu` é onde a temperatura do
 * processador estabilizaria e `k`, a rapidez com que sobe. No cooler fraco ela passaria de
 * 90 °C, então o teste para antes, aos 3:10. No bom ela assenta logo abaixo dos 77 °C, e o
 * ruído do sensor nunca leva o número da tela além dos 77 °C que a frase promete.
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

/** O ruído miúdo de um sensor de verdade, sempre igual: o número vive, a faixa quase não sente. */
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

/** O valor no passo fracionário `at`, entre os dois passos vizinhos. */
export function sample(values: readonly number[], at: number): number {
  const i = Math.max(0, Math.min(Math.floor(at), values.length - 1));
  const next = values[i + 1] ?? values[i] ?? 0;
  const here = values[i] ?? 0;
  return here + (next - here) * Math.min(1, Math.max(0, at - i));
}

/**
 * As listras de uma série: a temperatura média de cada trecho de `stress.stripe` segundos,
 * do começo do teste até onde ele foi (o corte ou os 10 minutos).
 */
export function stripes(cpu: readonly number[]): number[] {
  const per = stress.stripe / 5;
  const out: number[] = [];
  for (let i = 0; i + per < cpu.length; i += per) {
    const part = cpu.slice(i, i + per + 1);
    out.push(part.reduce((sum, t) => sum + t, 0) / part.length);
  }
  return out;
}

/** A temperatura que fica no pé da faixa: uma listra nesse ponto teria altura zero. */
const FLOOR = 30;

/**
 * A altura de uma listra, de 0 a 1: a temperatura do processador entre o pé da faixa e o corte,
 * que é o teto. A listra que chega a 1 encostou no corte.
 */
export function level(t: number): number {
  return Math.min(1, Math.max(0.06, (t - FLOOR) / (stress.cut - FLOOR)));
}

/**
 * O tom de uma listra, de 0 a 1: a mesma cor do começo ao fim, mais apagada com a máquina fria e
 * mais acesa perto do corte. Quente se lê pela altura e pelo brilho, sem trocar de cor.
 */
export function tone(t: number): number {
  const k = Math.min(1, Math.max(0, (t - stress.start) / (stress.cut - stress.start)));
  return 0.3 + 0.7 * k ** 1.4;
}

/** O passo como o tempo do teste se fala: 38 → "3:10". */
export function elapsed(step: number): string {
  const s = Math.round(step * 5);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** As frases embaixo de cada faixa, as mesmas no HTML e na animação. */
export const captions = {
  stopped: (step: number) =>
    tidy(`Bateu ${stress.cut}\u00a0°C aos ${elapsed(step)} e o teste parou sozinho.`),
  done: (peak: number) => tidy(`10 minutos firmes, sem passar de ${peak}\u00a0°C.`),
};
