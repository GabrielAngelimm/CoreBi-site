/**
 * Seção Drivers: o texto e o exemplo de atualização, com as duas fontes de um driver novo.
 * O de vídeo vem do site da NVIDIA; o resto, do Windows Update. As versões de cada par têm o
 * mesmo formato, porque na demonstração a nova escreve por cima da antiga, letra por letra.
 */
export const drivers = {
  title: "Driver novo,",
  soft: "sem\u00a0medo de quebrar.",
  // "Windows Update" não se separa numa quebra de linha. Sem "Formatou?" nem "de uma vez": é
  // o título da seção logo abaixo (Instalar apps), e as duas frases ficam na mesma tela.
  lead: "O de vídeo vem fresquinho, direto do site\u00a0da NVIDIA. O resto chega pelo Windows\u00a0Update. PC formatado? O backup devolve os drivers de uma tacada só.",
  gpu: {
    device: "GeForce RTX 4060 Ti",
    source: "nvidia.com",
    installed: "619.12",
    latest: "621.24",
    /** Tamanho do download, em MB. */
    size: 612,
    released: "saiu há 2 dias",
  },
  /** O que o Windows Update achou para as outras peças: drivers que a Microsoft testou. */
  windowsUpdate: [
    { device: "Wi-Fi Intel AX210", installed: "23.60.1.2", latest: "23.80.0.5" },
    { device: "Bluetooth Intel", installed: "23.60.0.1", latest: "23.80.0.3" },
    { device: "Áudio Realtek", installed: "6.0.9600.1", latest: "6.0.9693.1" },
  ],
} as const;
