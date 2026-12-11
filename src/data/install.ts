/**
 * Os três passos da seção Instalar e o fim, com o app aberto. A tela de cada um fica no componente.
 * `ms` é quanto tempo o passo fica na tela antes de ir sozinho para o próximo: o bastante para
 * ler o texto e acompanhar a tela. O último não tem, porque o passeio termina nele.
 */
export const installSteps = [
  {
    id: "conferir",
    title: "Baixe e confira",
    text: "Rode o comando no PowerShell, na pasta do download, e veja se o código bate.",
    ms: 8000,
  },
  {
    id: "aviso",
    title: "Passe pelo aviso",
    text: "O instalador não tem assinatura paga, então o Windows dá um susto. É normal.",
    ms: 7500,
  },
  {
    id: "extras",
    title: "Escolha os extras",
    text: "Dois extras grátis, já marcados. Desmarque se não quiser.",
    ms: 6500,
  },
  {
    id: "pronto",
    title: "Pronto para usar",
    text: "O CoreBi abre já lendo os sensores. Sem conta e sem configurar nada.",
  },
] as const;

/** O que a janela do app mostra no último passo, quando abre pela primeira vez. */
export const firstOpen = [
  { part: "cpu", label: "Processador", value: "51", unit: "°C", meter: 0.51 },
  { part: "gpu", label: "Placa de vídeo", value: "44", unit: "°C", meter: 0.44 },
  { part: "memory", label: "Memória", value: "7,9", unit: "GB", meter: 0.25 },
  { part: "storage", label: "SSD", value: "97", unit: "% vida", meter: 0.97 },
] as const;

/**
 * O processador no primeiro minuto do app: sobe de 41 °C e assenta perto de 52 °C, com a
 * oscilação miúda de um sensor de verdade. Um valor por segundo, do mais antigo ao de agora.
 */
export const cpuMinute = Array.from({ length: 61 }, (_, i) => {
  const t =
    41 + 11 * (1 - Math.exp(-i / 16)) + Math.sin(i * 0.9) * 0.35 + Math.sin(i * 0.31) * 0.45;
  return Math.round(t * 10) / 10;
});

/** A faixa de temperatura que o gráfico mostra, em °C, e as linhas de referência. */
export const cpuScale = { min: 37, max: 56, lines: [40, 50] } as const;

/** Componentes opcionais que o instalador oferece, marcados por padrão. */
export const installerExtras = [
  { name: "PawnIO", detail: "sensores do processador" },
  { name: "RTSS", detail: "overlay em tela cheia" },
] as const;
