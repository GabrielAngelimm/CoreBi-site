/**
 * Perguntas frequentes. Cada resposta é uma lista de parágrafos;
 * trechos entre **asteriscos** aparecem em destaque.
 */
export interface FaqItem {
  readonly question: string;
  readonly answer: readonly string[];
}

export const faq: readonly FaqItem[] = [
  {
    question: "Por que o Windows mostra um aviso ao abrir o instalador?",
    answer: [
      "O instalador do CoreBi ainda não tem assinatura digital. Antes de abrir o arquivo, confira se ele veio do **GitHub oficial** e compare o código SHA256 na seção **Instalar**. Se os códigos forem diferentes, não execute o arquivo.",
    ],
  },
  {
    question: "Por que o CoreBi pede permissão de administrador?",
    answer: [
      "O CoreBi precisa dessa permissão para ler alguns sensores, medir o FPS e fazer alterações no Windows, como atualizar drivers ou mudar o plano de energia.",
    ],
  },
  {
    question: "Preciso instalar o PawnIO e o RTSS?",
    answer: [
      "Os dois são opcionais. O **PawnIO** permite ler a temperatura, o consumo e a frequência do processador. O **RTSS** permite exibir o OverlayBi em tela cheia exclusiva nos jogos compatíveis. Em janela ou sem bordas, o OverlayBi funciona sem ele.",
    ],
  },
  {
    question: "Que dados saem do meu PC?",
    answer: [
      "O CoreBi não coleta estatísticas de uso. Para baixar apps, buscar drivers e testar a conexão, ele acessa serviços externos. Se a Cloudflare não concluir o teste de velocidade, o CoreBi usa o **M-Lab** automaticamente. Esse serviço publica seu IP público e o resultado do teste.",
    ],
  },
  {
    question: "Posso comparar a pontuação com a de outros programas?",
    answer: [
      "Cada programa mede o desempenho de um jeito. Para comparar dois PCs ou avaliar um upgrade, rode o mesmo teste do CoreBi com as mesmas configurações.",
    ],
  },
  {
    question: "Como desinstalo o CoreBi?",
    answer: [
      "Nas configurações do Windows, abra **Aplicativos instalados**, procure o CoreBi e escolha **Desinstalar**. Você decide se quer apagar as configurações, o histórico e os backups da inicialização. O PawnIO e o RTSS podem ser removidos separadamente.",
    ],
  },
];
