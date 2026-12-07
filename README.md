# CoreBi · site

Site oficial do [CoreBi](https://github.com/GabrielAngelimm/CoreBi), o app para Windows que monitora, testa e cuida do PC num app só.

**No ar em [corebi.vercel.app](https://corebi.vercel.app).**

Página estática feita com [Astro](https://astro.build) e TypeScript estrito. Não usa framework de interface: as animações são CSS e Web Animations API, com um pouco de TypeScript que só liga classes e troca textos. O HTML sai pronto do build, então a página abre rápido e funciona até com o JavaScript desligado.

## Rodar no computador

Requer Node 22 ou mais novo.

```sh
npm install
npm run dev        # http://localhost:4321, recarrega ao salvar
```

| Comando                      | O que faz                                                |
| ---------------------------- | -------------------------------------------------------- |
| `npm run dev`                | Servidor de desenvolvimento                              |
| `npm run build`              | Gera o site em `dist/`                                   |
| `npm run preview`            | Serve o `dist/` como em produção                         |
| `npm run verify`             | Formato, lint, tipos e build: o mesmo que o CI roda      |
| `npm test`                   | Testes no navegador com Playwright (rode o build antes)  |
| `npm run lighthouse`         | Lighthouse no `dist/` com as notas mínimas do projeto    |
| `npm run lighthouse:celular` | O mesmo, emulando um celular                             |
| `npm run og`                 | Refaz `public/og.png`, a prévia dos links (após o build) |
| `npm run format`             | Formata tudo com Prettier                                |

## Como o código está organizado

```
src/
├── pages/            index e 404
├── layouts/          BaseLayout: <head>, fontes, metadados e os dados do app para buscadores
├── components/
│   ├── layout/       cabeçalho (com a folha de seções), rodapé, Section e Split (texto + demonstração)
│   ├── sections/     uma pasta por seção da página, na ordem em que aparecem
│   │   ├── hero/       abertura: o mostrador com os três anéis girando em volta do ícone do app (só no PC; no celular, o símbolo e o texto)
│   │   ├── about/      seis janelas espalhadas e tortas, cada uma no seu canto sem encostar na outra, que se fecham e pousam como linhas da visão geral do CoreBi (no celular, a janela do CoreBi com a lista)
│   │   ├── monitoring/ Sensores (a placa-mãe em 3D e em escala real, montada em `board.ts`: ela aparece sem as quatro peças que o CoreBi lê, que descem para o lugar uma de cada vez, e a leitura de cada uma chega na cor dela quando a peça assenta), Saúde do SSD (o pente M.2 gravando) e Rede (o fio que acende do PC ao roteador e à internet, com a velocidade embaixo), uma seção cada
│   │   ├── gaming/     Overlay de FPS (o monitor com o jogo) e Benchmark (a corrida antes × depois), sobre o palco
│   │   └── ...         stress-test (as listras do calor: dois PCs no mesmo teste, a altura de cada listra é a temperatura até o teto de 90 °C, e um para sozinho ao bater nele), drivers (o fio do download entra pela esquerda, enche e sai pela direita, e a versão gira para a nova como um hodômetro, na placa de vídeo e no Windows Update), apps (o botão se achata até virar o trilho vazio, revelando a frase da fila, e se abre em um trecho por app; um app por vez, a cor sobe no ícone e o trecho dele enche no mesmo compasso), install-steps, faq (uma resposta aberta por vez), final
│   ├── download/     o aviso de quem não está no Windows ("O CoreBi é para o PC")
│   └── ui/           peças reutilizadas (botão, folha, ícone, logo, janela...)
├── data/             textos e números das seções, tipados
├── config/site.ts    nome, links, seções e rodapé: tudo que aparece em mais de um lugar
├── lib/              funções puras usadas no build (release, rastros dos anéis, formatos)
├── scripts/          utilidades do navegador (copiar, cenas e laços de animação)
├── styles/           tokens de design, base global e keyframes
└── assets/           imagens otimizadas pelo Astro: ícones dos apps e, em gerado/, as fotos geradas para o site
public/               favicon, ícone da tela inicial e og.png (a prévia dos links)
scripts/og-image.mjs  gera o og.png a partir da própria abertura, parada, em 1200 × 630
tests/site.spec.ts    os testes do Playwright
```

Regras que o projeto segue:

- **Conteúdo fora da marcação.** Textos, listas e números ficam em `src/data/` e `src/config/`. Para mudar uma pergunta do FAQ, mexa só em `data/faq.ts`.
- **Cores e medidas só por token.** `styles/tokens.css` define cores (uma por peça, como no app), fontes, tamanhos, raios, sombras e movimento. Componentes não usam valores soltos; a única exceção são o preto e o branco das máscaras, que valem como transparência e não como cor.
- **Um site só, para qualquer tela.** A mesma página serve o computador, o tablet e o celular, com o layout se ajustando pela largura. Nenhuma grade estoura a tela: colunas únicas usam `minmax(0, 1fr)`, e o Playwright confere de 320 a 1920 px.
- **No celular, cada seção pensada para a tela pequena; o PC não muda.** Tudo o que é do celular fica dentro de `@media (max-width: 639px)`, escrito depois das regras do PC, então de 640 px para cima a página é a mesma. A abertura perde o mostrador (os anéis e os ícones ficam no PC) e cabe na primeira tela só com o símbolo, o título e os dois botões, empilhados na largura da coluna; o fim também fica sem os anéis. Fora a abertura e o fim, tudo alinha à esquerda numa coluna só: os títulos seguem a largura da tela (`--display-md`), e as leituras em duas colunas (Sobre, Sensores, SSD, Rede) começam a segunda coluna na mesma linha. O Sobre troca as seis janelas pela janela do CoreBi com a lista das ferramentas, que chega item por item; nos Sensores a placa vem logo depois do texto, menor, com as leituras embaixo dela; o SSD aparece de perto, de uma ponta à outra da tela; na Rede o caminho vai de borda a borda da coluna; o monitor do Overlay fica 16:10, sem o pé, com o OverlayBi proporcional à tela; e a Instalação vira uma lista de passos que acende até o app conferir, sem abas. As seções respiram menos (`--section-y` de 64 px). Os blocos só do celular ficam com `display: none` no PC e vice-versa, e o script de cada cena escolhe pelo mesmo `matchMedia`.
- **Uma seção por tela, e a rolagem assenta nela.** Em telas de computador (a partir de 1024 × 720), a página tem `scroll-snap-type: y mandatory` e cada seção ocupa a altura da tela, com o conteúdo no meio (`layout/Section.astro`); o rodapé assenta pelo pé. Nada pode passar da altura da tela, senão a parada esconde um pedaço: as demonstrações se dimensionam pela altura (`width: min(100%, 60svh * 16 / 10)` com `aspect-ratio`, nunca `max-height`, que desalinha os rótulos em %), e telas baixas ganham respiros menores. Um teste confere que nenhuma seção passa da tela. No celular e em telas baixas, a rolagem é livre e cada seção tem a altura do conteúdo (`--section-y`), parando logo abaixo do cabeçalho fixo (`scroll-margin-top`).
- **A paleta é o tema escuro do app.** As cores saem do tema "Grafite" do CoreBi (`Shell/ThemeManager.cs` no repositório do app): a página é a bancada, os painéis ficam um degrau acima e o palco (Jogos e o fim) desce um degrau. Os fios são brancos translúcidos (`--edge`), não cinzas sólidos, então valem sobre qualquer fundo. O verde-água do "i" do logo fica nos dados das demonstrações, no estado de pronto e no foco. A ação principal (baixar) é clara, a coisa mais visível da tela; as secundárias são um fio com fundo translúcido. Nada acende: sem brilho, neon ou degradê de enfeite.
- **Tipo numa escala curta.** Tamanhos só pelos tokens `--fs-*` (11 a 24 px), `--num-*` (números) e `--display-*` (títulos). Peso 400 no texto, 500 em títulos, rótulos e botões, 600 nos números. Títulos grandes com espaçamento negativo; sem itálico e sem caixa alta. Número e unidade nunca se separam numa quebra de linha (espaço inseparável).
- **Todo número leva `.num`.** A classe garante algarismos de largura fixa, para um valor que muda não empurrar o que está ao lado, e vence o atalho `font:` dos componentes (veja as armadilhas).
- **Sem palavra solta no fim da linha.** Títulos, subtítulos, textos de painel e listas passam por `tidy()` (`lib/format.ts`), que prende à seguinte, com um espaço inseparável, as palavras de uma ou duas letras ("e", "de", "o") e as preposições, artigos e contrações mais longos ("sem", "pelo", "uma"). Siglas como "PC" ficam de fora. Os subtítulos (`.lead`) quebram em linhas equilibradas (`text-wrap: balance`); quando uma frase ainda cai mal, prenda as palavras no texto com `\u00a0` e confira em 1920, 1366, 390 e 360 px.
- **Sem enfeite.** Nada de selos acima dos títulos, brilhos, efeito de entrada ao rolar ou mola nos botões. Cor e movimento aparecem onde mostram um dado do app.
- **Sem cards.** Cada seção explica uma coisa do app desenhando o objeto de que ela fala, não uma grade de cartões: a placa-mãe em 3D e em escala, com as peças lidas descendo para o lugar e a leitura de cada uma na cor dela, o SSD gravando célula por célula com a régua de vida, o fio que acende do PC ao roteador e à internet com o ping e a velocidade embaixo, o monitor com o OverlayBi, as barras de antes e depois, as listras do calor de dois PCs no mesmo teste de 10 minutos, a versão do driver de vídeo girando para a nova, com o Windows Update fazendo o mesmo com o resto, e o pacote de apps em que cada ícone se enche de cor enquanto o trecho dele no trilho da fila enche. Os desenhos são SVG no próprio componente (a placa dos sensores sai de `board.ts`, na mesma pasta, montada no build), com as cores de peça dos tokens.
- **Espaço em múltiplos de 4.**
- **Geometria no build.** Os rastros de cor dos anéis da abertura (`lib/dial.ts`) são calculados no build. O navegador recebe o desenho pronto.
- **Fotos geradas, nunca obrigatórias.** A cena de jogo do monitor fica em `src/assets/gerado/` e foi feita com a skill do Nano Banana (modelo `gemini-carbon`) no PC do Gabriel; os originais ficam em `.site-imagens/`, fora do Git. O componente procura a imagem com `import.meta.glob` e tem um desenho em SVG de reserva, então apagar a foto não quebra o build.
- **Movimento com propósito, e só o necessário.** Toda animação responde "por que isto anima?": explicar o app (as demonstrações), dar retorno a um toque ou evitar uma troca brusca. As curvas são fortes (`--ease-out`, `--ease-in-out`, `--ease-drawer`), nunca `ease-in`. Botões afundam um pouco sob o dedo (`scale(0.97)` em 160 ms); a interface responde em menos de 300 ms, e só as folhas passam disso (500 ms para abrir, 300 ms para fechar). Só `transform`, `opacity` e `clip-path` animam; a exceção é a altura da resposta do FAQ. Hover só onde há mouse (`@media (hover: hover) and (pointer: fine)`), porque no toque o hover gruda.
- **A abertura entra como uma onda, uma vez.** Título, texto e botões entram na mesma onda do ícone que se monta: cada linha do título sobe de trás da própria base, como se saísse de uma fresta (200, 290 e 400 ms), o texto vem quando o ponto do "i" acende (560 ms) e os botões logo atrás (680 e 740 ms). Tudo termina parado no lugar (`both`), sem desfoque nem escala, para o LCP continuar no cabeçalho. O ícone é grande, porque é a marca; o sistema e o tamanho do instalador ficam no fim da página e na folha de seções do celular, não embaixo dos botões. Os anéis, as peças e a cor entram depois, como cenário. O cabeçalho não anima. Os anéis só giram com a abertura na tela, e no celular não aparecem.
- **Demonstrações tocam quando aparecem, uma vez por visita.** Cada seção é uma cena (`scene` em `scripts/motion.ts`): o HTML já traz o estado final, `reset()` monta o começo enquanto a seção ainda está fora da tela e `play()` toca na primeira vez que ela entra. Quem volta a uma seção já vista encontra a cena como ela terminou, e só recarregar a página toca tudo de novo; é o padrão das animações de rolagem (o NN/g pede que elas aconteçam uma vez só, e o GSAP e o Motion tocam uma vez por padrão). O que é leitura ao vivo volta a mexer na volta, sem refazer a entrada (`again`): os números dos sensores, o FPS do overlay e o gráfico do Instalar, que para fora da tela e segue dali. Cada `play()` guarda o número da rodada e para se uma nova começou, então nada deixa dois finais brigando. Depois do final, a cena fica viva alguns segundos (`burst`) e para. Números que contam do zero reservam a largura do valor final (`reserveWidth`), para a unidade ao lado não andar.
- **Menos movimento é mais calmo, não vazio.** Com `prefers-reduced-motion`, nada se desloca: as entradas viram troca de opacidade, os anéis ficam parados e cada demonstração aparece no estado final.
- **Estado inicial legível.** O ponto de partida de uma animação não pode esconder texto com transparência: o Lighthouse mede o contraste no meio dela. Um passo pendente é um aro vazio, não uma linha apagada.
- **Cada seção na sua pasta.** O componente (`Apps.astro`) e o script que roda no navegador (`apps.client.ts`) ficam juntos. O sufixo `.client.ts` separa o que vai para o navegador dos dados em `src/data/`, que só existem no build.
- **Cabeçalho que diz onde você está.** Nas telas largas, o menu acende a seção que cruza o meio da tela: uma cópia acesa da lista, recortada só no item atual, anda até ele, e texto e fundo trocam juntos. Nas estreitas, o botão mostra o nome da seção atual e abre uma folha com todas as seções e os botões de baixar. No tablet, o botão tem sempre a largura do nome mais longo (todos os nomes ficam empilhados, invisíveis, na mesma célula), então trocar de seção nunca empurra o GitHub e o Baixar ao lado. No celular, onde ele está sozinho, o botão fica do tamanho do nome atual: na troca, o script mede as duas larguras e a caixa do nome anda de uma à outra em 250 ms, com o nome encostado no ícone, e no fim volta a seguir o nome sozinha.
- **Folhas que seguem o dedo.** As folhas (`ui/Sheet.astro`) são `<dialog>` nativos: sobem do pé da tela no celular e abrem no meio nas telas maiores. No celular, a alça arrasta a folha 1:1, sem transição; para cima ela resiste em vez de travar. Ao soltar, fecha se desceu mais de 30% da altura ou se foi um peteleco (mais de 0,11 px/ms), e senão volta. Dá para pegar a folha no meio da descida: ela para onde está e segue o dedo dali. Se o sistema cancela o gesto, a folha volta e fica aberta, porque ninguém decidiu fechar. Tocar no fundo fecha só quando o toque começa e termina no fundo; selecionar um texto da folha e soltar fora dela não fecha.
- **Nada pula enquanto carrega.** As duas fontes da primeira tela vêm pré-carregadas, os números que contam reservam a largura do valor final e as larguras que dependem de texto são reservadas no CSS, não por JavaScript, que numa rede lenta chega tarde. Um teste carrega a página em 4G lento, sem cache, e exige deslocamento acumulado (CLS) abaixo de 0,01.
- **Baixar baixa, no Windows.** Fora dele (celular, Mac, Linux), "Baixar para Windows" abre o aviso `download/WindowsNotice.astro` ("O CoreBi é para o PC"), que manda o link para o computador pelo compartilhar do sistema (ou copia o link) e ainda deixa baixar o instalador mesmo assim. Sem JavaScript, o botão baixa direto em qualquer lugar. Links antigos da versão do celular (`#m-drivers`) caem na seção de mesmo nome.

## A versão do app

O botão de download e o SHA256 da seção Instalar vêm da última release do CoreBi, lida da API do GitHub **no build** (`lib/release.ts`). Se o GitHub não responder, o site usa a versão de reserva escrita no arquivo, e o build não quebra.

Para o site acompanhar cada release nova sem ninguém mexer aqui, crie um Deploy Hook na Vercel e chame-o no fim do workflow de release do CoreBi (passo a passo abaixo).

Para ver o layout com dados ruins mas plausíveis, há duas releases de pior caso, só no build e só quando pedidas:

```sh
RELEASE_FIXTURE=pior npm run build      # versão e nome do instalador longos, instalador de 1,2 GB
RELEASE_FIXTURE=sem-hash npm run build  # o GitHub sem o SHA256 do arquivo
```

## Publicar na Vercel

1. O projeto `corebi-site` da Vercel já está ligado a este repositório (para montar de novo: entre em [vercel.com](https://vercel.com) com a conta do GitHub e importe o repositório). A Vercel reconhece o Astro sozinha; `vercel.json` já define build, saída, cabeçalhos de segurança e cache.
2. Em **Settings → Environment Variables**, crie:
   - `SITE_URL` (opcional): o endereço final. Sem ela vale `https://corebi.vercel.app`. Usado no link canônico e nas prévias de compartilhamento.
   - `GITHUB_TOKEN` (opcional): um token sem permissões extras, só para não esbarrar no limite da API do GitHub em builds seguidos.
3. Cada branch e cada PR ganham um link de prévia próprio. O `main` vai para produção.
4. **Domínio próprio:** em **Settings → Domains**, adicione o domínio e copie os registros DNS que a Vercel mostrar para o painel de onde o domínio foi comprado.
5. **Deploy a cada release do app:** em **Settings → Git → Deploy Hooks**, crie um hook para `main`. Guarde a URL como segredo `VERCEL_DEPLOY_HOOK` no repositório do CoreBi e adicione ao fim do workflow de release:

   ```yaml
   - name: Atualizar o site
     run: curl -fsS -X POST "${{ secrets.VERCEL_DEPLOY_HOOK }}"
   ```

## Qualidade

O CI (`.github/workflows/ci.yml`) roda em todo PR:

1. Prettier, ESLint, `astro check` e build.
2. Playwright em três telas (1920×1080, 1366×768 e celular), depois do build:
   - **em todas:** página sem erros no console, links de download válidos, todas as seções visíveis, nenhuma rolagem lateral de 320 a 1920 px, abrir uma pergunta do FAQ fechando a que estava aberta, o teste de carga parando o cooler fraco sozinho, nenhuma peça da placa dos sensores encostando na outra e as quatro lidas assentando no lugar, a fila de apps acabando com os dez instalados, cada cena tocando uma vez (quem volta encontra a seção como ela terminou), botão Copiar, links antigos do celular, movimento reduzido, todo número com algarismos de largura fixa, nada pulando ao carregar em 4G lento, o fundo da folha fechando só com um toque que começa nele e, no Windows, baixar sem aviso;
   - **só no computador:** o Tab pulando para o conteúdo, as abas da instalação, o cabeçalho com vidro, a seção acesa e o menu parando a seção sob o cabeçalho, cada seção do tamanho da tela e, nas perguntas, o título parado com qualquer resposta aberta;
   - **só no celular:** a abertura cabendo na primeira tela sem o mostrador, o Sobre como lista, os passos da instalação em lista, a folha de seções, o botão de seções do tamanho do nome, o arraste da folha (curto e lento volta, peteleco fecha, pegar no meio da descida traz de volta), o aviso de que o CoreBi é para o PC e o Enviar o link para o PC.

   As capturas de cada seção ficam no relatório do job.

3. Lighthouse no computador e no celular, com nota mínima de 90 em desempenho, 95 em boas práticas e 100 em acessibilidade e SEO (hoje tudo dá 100 nos dois).

Para rodar o Playwright com um Chromium que já está na máquina, aponte para ele: `PLAYWRIGHT_CHROMIUM_PATH=/caminho/do/chrome npm test`.

## Armadilhas

Coisas que já custaram tempo aqui e que não dão erro, só um resultado errado:

- **O atalho `font:` zera `font-variant-numeric`.** Um `font: 600 20px/1 var(--font-display)` num componente desliga os algarismos de largura fixa sem aviso. Por isso `.num` usa `!important` (`styles/global.css`), e um teste confere todos os números da página.
- **No Astro, o seletor do componente pesa mais.** Os estilos ganham um atributo de escopo, então `div + div` dentro do componente vence um `div:nth-child(…)` ou uma classe vinda de fora. Uma regra que precisa ganhar repete a forma do seletor e acrescenta uma classe.
- **`clip-path` num elemento inline que quebra linha recorta só o primeiro pedaço.** O texto digitado da instalação é `inline-block` por isso.
- **`1fr` não encolhe abaixo do conteúdo.** Uma palavra longa estoura a coluna; colunas únicas usam `minmax(0, 1fr)`.
- **Largura reservada por JavaScript chega tarde.** Numa rede lenta, o script roda depois da primeira pintura e o elemento já pulou. Quando der, reserve no CSS (como os nomes do botão de seções, empilhados na mesma célula).
- **`document.fonts.ready` pode terminar antes de a fonte começar a carregar.** Quem mede texto escuta também o evento `loadingdone` (`reserveWidth` em `scripts/motion.ts`).
- **Para testar a folha pega no meio da descida, deixe a descida lenta pelo CSS**, como o teste faz. Pausar a transição com `getAnimations()` fez o Chromium cancelar o ponteiro (`pointercancel`), um caso que não aconteceu com a transição de verdade.

## Skills de design

`.claude/skills/` traz as skills de [emilkowalski/skills](https://github.com/emilkowalski/skills) (licença MIT, em `.claude/skills/LICENSE`), que o Claude Code carrega sozinho neste repositório: `emil-design-eng` (a base), `animate`, `choreograph`, `gestures`, `apple-design`, `mobile-native`, `fix-layout-shift`, `break-ui` e as outras. Elas guiaram este desenho. Duas só rodam quando você pede: `/review-animations`, para revisar uma mudança de movimento, e `/learn-taste`, que transforma as correções de design de uma sessão em regras escritas. Os arquivos ficam como vieram, então Prettier, ESLint e `astro check` deixam a pasta de fora.

## Licença

[MIT](LICENSE), como o app.
