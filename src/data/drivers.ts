/**
 * Seção Drivers: o texto e o exemplo de atualização, com as duas fontes de um driver novo.
 * O de vídeo vem do site da NVIDIA; o resto, do Windows Update. As versões de cada par têm o
 * mesmo formato, porque na demonstração cada algarismo gira, como um hodômetro, da versão
 * instalada até a nova; os pares foram escolhidos para os algarismos andarem poucas casas.
 */
const windowsUpdate = [
  { device: "Wi-Fi Intel AX210", installed: "23.60.0.5", latest: "23.80.0.8" },
  { device: "Bluetooth Intel", installed: "23.60.0.1", latest: "23.80.0.3" },
  { device: "Áudio Realtek", installed: "6.0.9671.1", latest: "6.0.9693.1" },
] as const;

export const drivers = {
  title: "Drivers em dia.",
  soft: "Backup à mão.",
  // "Windows Update" não se separa numa quebra de linha. Sem "Formatou?" nem "de uma vez": é
  // o título da seção logo abaixo (Instalar apps), e as duas frases ficariam repetidas.
  lead: "Atualize o driver de vídeo direto da NVIDIA e os demais pelo Windows Update. Vai formatar? Salve uma cópia dos drivers e restaure tudo depois.",
  gpu: {
    device: "GeForce RTX 4060 Ti",
    source: "nvidia.com",
    installed: "619.12",
    latest: "621.24",
  },
  /** O que o Windows Update achou para as outras peças: drivers que a Microsoft testou. */
  windowsUpdate,
  /**
   * A linha embaixo de "Windows Update" em cada momento da cena. A última fica no fim e diz o
   * que veio de onde, no mesmo formato da linha da placa de vídeo.
   */
  status: {
    searching: "Procurando atualizações…",
    found: `Instalando ${windowsUpdate.length} drivers…`,
    done: "3 drivers atualizados",
  },
} as const;
