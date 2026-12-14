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
      "O instalador do CoreBi ainda não tem assinatura digital. Baixe o arquivo pelo **GitHub oficial**. Na seção **Instalar**, abra **Como conferir o arquivo?** e siga os passos para comparar os códigos SHA256. Se forem diferentes, não abra o instalador.",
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
      "Os dois são opcionais. O **PawnIO** dá acesso à temperatura, ao consumo e à frequência do processador. O **RTSS** é necessário para exibir o OverlayBi em tela cheia exclusiva nos jogos compatíveis. Se você joga em janela ou sem bordas, pode dispensar o RTSS.",
    ],
  },
  {
    question: "Que dados saem do meu PC?",
    answer: [
      "O CoreBi não coleta estatísticas de uso. Para baixar apps, buscar drivers e testar a conexão, ele acessa serviços externos. Se o teste de velocidade com a Cloudflare falhar, o CoreBi tenta de novo pelo **M-Lab**. Esse serviço publica o endereço IP da sua conexão e o resultado do teste.",
    ],
  },
  {
    question: "Posso comparar a pontuação com a de outros programas?",
    answer: [
      "As pontuações variam de um programa para outro. Para comparar dois PCs ou medir o efeito de uma mudança, rode o mesmo teste no CoreBi com as mesmas configurações.",
    ],
  },
  {
    question: "Como desinstalo o CoreBi?",
    answer: [
      "Nas configurações do Windows, abra **Aplicativos instalados**, procure o CoreBi e escolha **Desinstalar**. Você decide se quer apagar as configurações, o histórico e os backups da inicialização. O PawnIO e o RTSS podem ser removidos separadamente.",
    ],
  },
];
