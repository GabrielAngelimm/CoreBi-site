import type { Part } from "@/data/parts";

/** Exemplo de atualização mostrado na seção Drivers: o backup primeiro, depois as fontes certas. */
export const driverExample = {
  /** Quantos drivers o backup salva antes de qualquer mudança. */
  saved: 214,
  gpu: {
    device: "GeForce RTX 4060 Ti",
    vendor: "NVIDIA",
    installed: "619.12",
    latest: "621.24",
    /** Tamanho do download, em MB. */
    size: 612,
  },
  /** O resto do PC: uns pelo Windows Update, outros já em dia. */
  others: [
    {
      part: "net",
      device: "Wi-Fi Intel AX210",
      kind: "Rede",
      installed: "23.60.1",
      latest: "23.80.0",
    },
    { part: "board", device: "Chipset AMD", kind: "Placa-mãe", installed: "6.10.17" },
    { part: "storage", device: "NVMe Samsung 980", kind: "Armazenamento", installed: "2.0.1" },
  ],
} as const satisfies {
  others: readonly {
    part: Part;
    device: string;
    kind: string;
    installed: string;
    latest?: string;
  }[];
} & Record<string, unknown>;
