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

| Comando                      | O que faz                                               |
| ---------------------------- | ------------------------------------------------------- |
| `npm run dev`                | Servidor de desenvolvimento                             |
| `npm run build`              | Gera o site em `dist/`                                  |
| `npm run preview`            | Serve o `dist/` como em produção                        |
| `npm run verify`             | Formato, lint, tipos e build: o mesmo que o CI roda     |
| `npm test`                   | Testes no navegador com Playwright (rode o build antes) |
| `npm run lighthouse`         | Lighthouse no `dist/` com as notas mínimas do projeto   |
| `npm run lighthouse:celular` | O mesmo, emulando um celular                            |
| `npm run format`             | Formata tudo com Prettier                               |

## Como o código está organizado

```
src/
├── pages/            index e 404
├── layouts/          BaseLayout: <head>, fontes, metadados e os dados do app para buscadores
├── components/
│   ├── layout/       cabeçalho (com a folha de seções), rodapé, Section e Split (texto + demonstração)
│   ├── sections/     uma pasta por seção da página, na ordem em que aparecem
│   │   ├── hero/       abertura: o mostrador com os três anéis girando em volta do ícone do app
│   │   ├── monitoring/ sensores, armazenamento e rede, um painel por bloco
│   │   ├── gaming/     OverlayBi e Benchmark, sobre o palco (a seção um degrau mais escura)
│   │   └── ...         about, stress-test, drivers, apps, install-steps, faq, final
│   ├── download/     o aviso de quem não está no Windows ("O CoreBi é para o PC")
│   └── ui/           peças reutilizadas (botão, painel, leituras, folha, ícone, logo, janela...)
├── data/             textos e números das seções, tipados
├── config/site.ts    nome, links, seções e rodapé: tudo que aparece em mais de um lugar
├── lib/              funções puras usadas no build (release, geometria, rastros dos anéis, formatos)
├── scripts/          utilidades do navegador (copiar, laços de animação)
├── styles/           tokens de design, base global e keyframes
└── assets/           imagens otimizadas pelo Astro (ícones dos apps)
```

Regras que o projeto segue:

- **Conteúdo fora da marcação.** Textos, listas e números ficam em `src/data/` e `src/config/`. Para mudar uma pergunta do FAQ, mexa só em `data/faq.ts`.
- **Cores e medidas só por token.** `styles/tokens.css` define cores (uma por peça, como no app), fontes, tamanhos, raios, sombras e movimento. Componentes não usam valores soltos; a única exceção são o preto e o branco das máscaras, que valem como transparência e não como cor.
- **Um site só, para qualquer tela.** A mesma página serve o computador, o tablet e o celular, com o layout se ajustando pela largura. Nenhuma grade estoura a tela: colunas únicas usam `minmax(0, 1fr)`, e o Playwright confere de 320 a 1920 px.
- **A rolagem é do navegador.** Sem paradas por seção e sem escala forçada: cada seção tem a altura do próprio conteúdo e o mesmo respiro em cima e embaixo (`--section-y`). Pelo menu, a seção para logo abaixo do cabeçalho fixo (`scroll-margin-top`).
- **A paleta é o tema escuro do app.** As cores saem do tema "Grafite" do CoreBi (`Shell/ThemeManager.cs` no repositório do app): a página é a bancada, os painéis ficam um degrau acima e o palco (Jogos e o fim) desce um degrau. Os fios são brancos translúcidos (`--edge`), não cinzas sólidos, então valem sobre qualquer fundo. O verde-água do "i" do logo fica nos dados das demonstrações, no estado de pronto e no foco. A ação principal (baixar) é clara, a coisa mais visível da tela; as secundárias são um fio com fundo translúcido. Nada acende: sem brilho, neon ou degradê de enfeite.
- **Tipo numa escala curta.** Tamanhos só pelos tokens `--fs-*` (11 a 24 px), `--num-*` (números) e `--display-*` (títulos). Peso 400 no texto, 500 em títulos, rótulos e botões, 600 nos números, sempre com algarismos de largura fixa. Títulos grandes com espaçamento negativo; sem itálico e sem caixa alta. Número e unidade nunca se separam numa quebra de linha (espaço inseparável).
- **Sem enfeite.** Nada de selos acima dos títulos, brilhos, efeito de entrada ao rolar ou mola nos botões. Cor e movimento aparecem onde mostram um dado do app.
- **Espaço em múltiplos de 4.**
- **Geometria no build.** Arcos, marcas do mostrador, posições em órbita (`lib/geometry.ts`) e os rastros de cor dos anéis (`lib/dial.ts`) são calculados no build. O navegador recebe o desenho pronto.
- **Movimento com propósito, e só o necessário.** Toda animação responde "por que isto anima?": explicar o app (as demonstrações), dar retorno a um toque ou evitar uma troca brusca. As curvas são fortes (`--ease-out`, `--ease-in-out`, `--ease-drawer`), nunca `ease-in`. Botões afundam um pouco sob o dedo (`scale(0.97)` em 160 ms); a interface responde em menos de 300 ms, e só as folhas passam disso (500 ms para abrir, 300 ms para fechar). Só `transform`, `opacity` e `clip-path` animam; a exceção é a altura da resposta do FAQ. Hover só onde há mouse (`@media (hover: hover) and (pointer: fine)`), porque no toque o hover gruda.
- **A abertura entra como uma onda, uma vez.** O título lidera e entra primeiro, junto com o ícone que se monta; texto, botões e a linha da versão vêm com intervalos que encurtam (100, 80 e 60 ms). Os anéis, as peças e a cor entram depois, como cenário. O cabeçalho não anima. Os anéis só giram com a abertura na tela.
- **Demonstrações tocam quando aparecem, e por pouco tempo.** Cada uma toca ao entrar na tela, fica viva alguns segundos e para; só toca de novo quando a pessoa sai e volta (`onEachEntry` e `burst` em `scripts/motion.ts`). Números que contam do zero reservam a largura do valor final (`reserveWidth`), para a unidade ao lado não andar.
- **Menos movimento é mais calmo, não vazio.** Com `prefers-reduced-motion`, nada se desloca: as entradas viram troca de opacidade, os anéis ficam parados e cada demonstração aparece no estado final.
- **Estado inicial legível.** O ponto de partida de uma animação não pode esconder texto com transparência: o Lighthouse mede o contraste no meio dela. Um passo pendente é um aro vazio, não uma linha apagada.
- **Cada seção na sua pasta.** O componente (`Apps.astro`) e o script que roda no navegador (`apps.client.ts`) ficam juntos. O sufixo `.client.ts` separa o que vai para o navegador dos dados em `src/data/`, que só existem no build.
- **Cabeçalho que diz onde você está.** Nas telas largas, o menu acende a seção que cruza o meio da tela: uma cópia acesa da lista, recortada só no item atual, anda até ele, e texto e fundo trocam juntos. Nas estreitas, o botão mostra o nome da seção atual e abre uma folha com todas as seções e os botões de baixar. As folhas (`ui/Sheet.astro`) são `<dialog>` nativos: sobem do pé da tela no celular e abrem no meio nas telas maiores.
- **Baixar baixa, no Windows.** Fora dele (celular, Mac, Linux), "Baixar para Windows" abre o aviso `download/WindowsNotice.astro` ("O CoreBi é para o PC"), que manda o link para o computador pelo compartilhar do sistema (ou copia o link) e ainda deixa baixar o instalador mesmo assim. Sem JavaScript, o botão baixa direto em qualquer lugar. Links antigos da versão do celular (`#m-drivers`) caem na seção de mesmo nome.

## A versão do app

O botão de download e o SHA256 da seção Instalar vêm da última release do CoreBi, lida da API do GitHub **no build** (`lib/release.ts`). Se o GitHub não responder, o site usa a versão de reserva escrita no arquivo, e o build não quebra.

Para o site acompanhar cada release nova sem ninguém mexer aqui, crie um Deploy Hook na Vercel e chame-o no fim do workflow de release do CoreBi (passo a passo abaixo).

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
2. Playwright em três telas (1920×1080, 1366×768 e celular), depois do build: página sem erros no console, links de download válidos, todas as seções visíveis e nenhuma rolagem lateral (de 320 a 1920 px), FAQ abrindo uma pergunta por vez, botão Copiar, abas da instalação, links antigos do celular, movimento reduzido e, no Windows, baixar sem aviso. Só no computador: o cabeçalho com vidro, a seção acesa e o menu parando a seção sob o cabeçalho. Só no celular: a folha de seções, o aviso de que o CoreBi é para o PC e o Enviar o link para o PC. As capturas de cada seção ficam no relatório do job.
3. Lighthouse no computador e no celular, com nota mínima de 90 em desempenho, 95 em boas práticas e 100 em acessibilidade e SEO (hoje tudo dá 100 nos dois).

Para rodar o Playwright com um Chromium que já está na máquina, aponte para ele: `PLAYWRIGHT_CHROMIUM_PATH=/caminho/do/chrome npm test`.

## Skills de design

`.claude/skills/` traz as skills de [emilkowalski/skills](https://github.com/emilkowalski/skills) (licença MIT, em `.claude/skills/LICENSE`), que o Claude Code carrega sozinho neste repositório: `emil-design-eng` (a base), `animate`, `choreograph`, `review-animations`, `apple-design`, `mobile-native`, `fix-layout-shift`, `break-ui` e as outras. Elas guiaram este desenho; para revisar uma mudança de movimento, rode `/review-animations`. Os arquivos ficam como vieram, então Prettier, ESLint e `astro check` deixam a pasta de fora.

## Licença

[MIT](LICENSE), como o app.
