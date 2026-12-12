/**
 * O teste de exemplo da seção Rede, na ordem do app: o ping até o roteador (a sua casa) e até a
 * internet (fora dela), depois a velocidade de download e de upload. O build mostra o resultado
 * e o navegador anima o caminho até ele, com os mesmos números.
 */
export const networkTest = {
  /** Tempo de resposta, em ms. */
  ping: { router: 2, internet: 18 },
  /** Velocidade, em Mbps. */
  speed: { download: 486, upload: 243 },
  /** A frase que aparece no fim, quando o teste termina. */
  verdict: "Conexão estável. Ping baixo nos dois trechos.",
} as const;
