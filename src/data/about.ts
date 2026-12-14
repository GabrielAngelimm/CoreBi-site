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

/** Ferramentas úteis que não têm uma demonstração própria na página. */
export const facts = [
  {
    icon: "board",
    title: "Ficha técnica",
    color: "var(--storage)",
    text: "Identifique o modelo de cada peça do seu PC.",
  },
  {
    icon: "energy",
    title: "Energia",
    color: "var(--board)",
    text: "Veja quantos watts a CPU e a GPU consomem.",
  },
  {
    icon: "gauge",
    title: "Gargalo nos jogos",
    color: "var(--memory)",
    text: "Descubra o que pode estar limitando seu FPS.",
  },
  {
    icon: "power",
    title: "Inicialização",
    color: "var(--signal)",
    text: "Escolha quais apps abrem com o Windows.",
  },
] as const;
