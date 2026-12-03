/**
 * A simulação do teste de rede (seção Rede): um teste de exemplo nas fases do app. O build mostra
 * o resultado e o navegador anima o caminho até ele, com os mesmos números.
 */
export const networkTest = {
  /** Ping até o roteador (a sua casa): as amostras que aparecem e o valor em que assenta. */
  router: { ms: 2, samples: [3, 2, 2, 2] },
  /** Ping até a internet (fora dela). */
  internet: { ms: 18, samples: [21, 17, 18] },
  /** Velocidade, em Mbps. */
  download: 486,
  upload: 243,
} as const;

/** O que a linha de estado diz em cada fase; o app mede nessa ordem: ping, download e upload. */
export const networkPhases = {
  ready: "Pronto para testar",
  latency: "Medindo o ping",
  download: "Medindo o download",
  upload: "Medindo o upload",
  done: "Conexão estável. Hoje a culpa não é da rede.",
} as const;

export type NetworkPhase = keyof typeof networkPhases;
