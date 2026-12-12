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

export const facts: readonly { value: string; text: string }[] = [
  { value: "14", text: "páginas em um só app" },
  { value: "6", text: "benchmarks de hardware" },
  { value: "73", text: "apps para instalar via WinGet" },
  { value: "0", text: "contas para criar" },
];
