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
  { icon: "report", title: "Ficha técnica", text: "Salve os dados do PC em PDF." },
  { icon: "energy", title: "Energia", text: "Veja o consumo da CPU e da GPU." },
  { icon: "gauge", title: "Gargalo", text: "Veja o que pode limitar o FPS." },
  { icon: "power", title: "Inicialização", text: "Escolha o que abre com o Windows." },
] as const;
