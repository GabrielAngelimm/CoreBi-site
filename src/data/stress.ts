/** Números da demonstração do teste de carga. Um passo vale 5 s; 120 passos são 10 min. */
export const stress = {
  min: 30,
  max: 92,
  cut: 85,
  steps: 120,
  /** temperatura do processador parado, antes do teste */
  start: 42,
} as const;

/** No cenário com pouca refrigeração, a curva chegaria a 96 °C sem o corte. */
export const scenarios = [
  { label: "Cooler bom", cpu: 77, k: 0.06 },
  { label: "Cooler fraco", cpu: 96, k: 0.045 },
] as const;
