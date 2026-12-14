import type { IconName } from "@/components/ui/icons";

/** As peças do PC e a cor de cada uma, iguais às do app. */
export const parts = {
  cpu: { label: "Processador", color: "var(--cpu)", icon: "cpu" },
  gpu: { label: "Placa de vídeo", color: "var(--gpu)", icon: "gpu" },
  memory: { label: "Memória", color: "var(--memory)", icon: "memory" },
  storage: { label: "Armazenamento", color: "var(--storage)", icon: "storage" },
  board: { label: "Placa-mãe", color: "var(--board)", icon: "board" },
  net: { label: "Rede", color: "var(--net)", icon: "net" },
} as const satisfies Record<string, { label: string; color: string; icon: IconName }>;

export type Part = keyof typeof parts;

// Leituras ilustrativas. As seis amostras cobrem o mesmo intervalo das leituras do app.
// A última é também o valor estático e o ponto de partida ao rever a seção.
export const readings = [
  { hook: "cpu", unit: "°C", digits: 1, samples: [61.6, 62.1, 61.8, 61.3, 60.9, 61.2] },
  { hook: "memory", unit: "%", digits: 0, samples: [62, 62, 63, 63, 62, 62] },
  { hook: "storage", unit: "°C", digits: 0, samples: [41, 41, 41, 42, 42, 41] },
  { hook: "gpu", unit: "°C", digits: 1, samples: [54.1, 54.5, 54.7, 54.2, 54, 53.8] },
] as const;
