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
    question: "Por que o Windows pode mostrar um aviso ao instalar?",
    answer: [
      "O instalador do CoreBi ainda não tem assinatura digital. Baixe o arquivo na página oficial do projeto e confira o SHA256. Um código igual confirma que o arquivo corresponde ao publicado, mas não garante que ele seja seguro.",
    ],
  },
  {
    question: "Posso usar o CoreBi sem instalar?",
    answer: [
      "Sim. Na página de versões do GitHub, baixe o arquivo terminado em **portable.zip**. Extraia a pasta inteira e abra **CoreBi.exe** sem mover as bibliotecas que vêm junto. A versão portátil também precisa de permissão de administrador.",
    ],
  },
  {
    question: "Por que ele pede permissão de administrador?",
    answer: [
      "Os sensores do hardware, os eventos que contam o FPS e as ferramentas de sistema (drivers, inicialização, plano de energia) só funcionam com essa permissão. Sem ela, essas leituras aparecem como indisponíveis, com o motivo.",
    ],
  },
  {
    question: "O que é o PawnIO e eu preciso dele?",
    answer: [
      "É o driver que lê a temperatura, o consumo e o clock internos do processador. Ele é opcional. Sem ele, só esses sensores ficam de fora. O instalador baixa o PawnIO pelo winget, da fonte oficial. Na versão portátil, ele é instalado pelo próprio app, em **Corrigir**, no pé do menu.",
    ],
  },
  {
    question: "O CoreBi envia os meus dados para algum lugar?",
    answer: [
      "O CoreBi não tem conta, telemetria nem servidor próprio. Quando você solicita um teste de conexão, busca de drivers ou instalação de apps, ele acessa serviços externos. Relatórios exportados podem incluir o nome do PC e detalhes do hardware. Revise os dados antes de compartilhar.",
    ],
  },
  {
    question: "Posso comparar o benchmark com os de outros programas?",
    answer: [
      "Não um a um. Os testes fazem trabalho real, mas com métodos próprios, então servem para comparar o seu PC com ele mesmo (antes e depois de trocar uma peça ou um driver) e com outros PCs rodando o CoreBi.",
    ],
  },
  {
    question: "Como desinstalar?",
    answer: [
      "Pelo Windows, em Aplicativos instalados. O desinstalador pergunta se também apaga configurações, histórico e backups da inicialização; o padrão é manter. PawnIO e RTSS continuam instalados, porque outros programas podem usá-los.",
    ],
  },
];
