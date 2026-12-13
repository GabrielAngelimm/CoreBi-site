import type { IconName } from "@/components/ui/icons";
import type { Part } from "./parts";

/** Os programas que o CoreBi substitui: cada um vira uma seção do menu, na cena do Sobre. */
export const replacedTools: readonly { label: string; part: Part; icon?: IconName }[] = [
  { label: "Sensores", part: "cpu" },
  { label: "Overlay de FPS", part: "gpu" },
  { label: "Saúde do disco", part: "storage" },
  { label: "Benchmark", part: "memory", icon: "gauge" },
  { label: "Rede", part: "net" },
  { label: "Drivers", part: "board" },
];

export const facts = [
  { value: 1, unit: "s", text: "entre as leituras" },
  { value: 6, unit: "", text: "testes de desempenho" },
  { value: 14, unit: "", text: "telas no CoreBi" },
  { value: 73, unit: "", text: "apps no catálogo" },
] as const;
