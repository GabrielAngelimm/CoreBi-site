/**
 * O que cada ferramenta faz, em itens curtos, na coluna de texto de cada uma. Cada item traz
 * um detalhe que o parágrafo de cima não diz: os dois juntos nunca repetem a mesma coisa.
 */
export const toolPoints = {
  stress: [
    "Processador, placa de vídeo e memória em 100\u00a0% por 10\u00a0minutos",
    "Para sozinho se o processador chegar a 85\u00a0°C",
    "A temperatura de cada peça, minuto a minuto, até o fim",
  ],
  drivers: [
    "Backup dos drivers atuais antes de atualizar",
    "O de vídeo direto do site da NVIDIA, com a assinatura conferida",
    "Os outros drivers pelo Windows Update",
  ],
  apps: [
    "73\u00a0apps prontos para instalar, pelo winget",
    "Navegador, jogos, música, vídeo e programação",
    "Uma fila só, com o progresso de cada app",
  ],
} as const;
