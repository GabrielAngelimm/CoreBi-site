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

| Comando                      | O que faz                                                    |
| ---------------------------- | ------------------------------------------------------------ |
| `npm run dev`                | Servidor de desenvolvimento                                  |
| `npm run build`              | Gera o site em `dist/`                                       |
| `npm run preview`            | Serve o `dist/` como em produção                             |
| `npm run verify`             | Formato, lint, tipos e build: o mesmo que o CI roda          |
| `npm test`                   | Testes no navegador com Playwright (rode o build antes)      |
| `npm run lighthouse`         | Lighthouse no `dist/` com as notas mínimas do projeto        |
| `npm run lighthouse:celular` | O mesmo, emulando um celular                                 |
| `npm run og`                 | Refaz `public/corebi.jpg`, a prévia dos links (após o build) |
| `npm run format`             | Formata tudo com Prettier                                    |

## Como o código está organizado

A página em `src/pages/index.astro` segue a ordem das nove cenas e termina com a instalação, as dúvidas e o download. Os dados das demonstrações são locais. Esta página não mede o computador de quem a visita.

- `src/components/sections/hero/Relief.astro` monta o símbolo do CoreBi em relevo usando os contornos de `Logo.astro`. Um cursor em forma de anel delimita a área sensível e acompanha o movimento do mouse. Cliques e toques não disparam efeitos. Com movimento reduzido, o relevo fica parado. O SVG só aparece quando o JavaScript está desativado ou o canvas não está disponível.
- `src/config/site.ts` define os nomes e a ordem usados na navegação.
- `src/components/sections/` reúne a placa-mãe, a leitura de vida útil do SSD, a medição de rede, o OverlayBi, o benchmark, a comparação de refrigeração, a restauração de drivers e a instalação de aplicativos. Cada seção tem seus próprios dados e tempos. A imagem do jogo vem de `src/assets/valley.webp`.
- `Hero.astro` coordena a entrada das duas linhas, do subtítulo e das ações. `Section.astro` introduz os títulos e textos seguintes uma só vez, sem esconder conteúdo quando o JavaScript está desligado.
- `src/scripts/motion.ts` inicia cada cena ao entrar na tela. Quem volta encontra o resultado. Com movimento reduzido, o resultado aparece diretamente.
- `src/styles/` contém o tema grafite inicial e a variante clara. A preferência é salva no navegador quando disponível.
- `src/layouts/BaseLayout.astro` reúne os metadados e o carregamento das fontes. Para atualizar a imagem de compartilhamento, rode `npm run build` e `npm run og` e inclua o novo JPEG no próximo build.

No desktop, a rolagem se alinha às seções. Em telas menores o conteúdo determina a altura. No celular, o menu abre uma lista de destinos e o download oferece compartilhar o link com um PC.

## A versão do app

A seção Instalar mostra um guia ao lado da caixa do CoreBi. O link para conferir o arquivo abre o comando do PowerShell e o código completo. Sem JavaScript, leva à página da versão no GitHub.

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
   - **em todas:** página sem erros no console, links de download válidos, todas as seções visíveis, nenhuma rolagem lateral de 320 a 1920 px, abrir uma pergunta do FAQ fechando a que estava aberta, o teste de carga parando o cooler fraco sozinho, nenhuma peça da placa dos sensores encostando na outra e as quatro lidas assentando no lugar, a fila de apps acabando com os dez instalados, cada cena tocando uma vez (quem volta encontra a seção como ela terminou), os três passos da instalação, diálogo de conferência e cópia do SHA256, links antigos do celular, movimento reduzido, todo número com algarismos de largura fixa, nada pulando ao carregar em 4G lento, o fundo da folha fechando só com um toque que começa nele e, no Windows, baixar sem aviso;
   - **só no computador:** o Tab pulando para o conteúdo, o cabeçalho com vidro, a seção acesa e o menu parando a seção sob o cabeçalho, cada seção do tamanho da tela e, nas perguntas, o título parado com qualquer resposta aberta;
   - **só no celular:** download e GitHub na primeira tela, símbolo do CoreBi, o Sobre como lista, a conferência do arquivo por toque, a folha de seções, o botão de seções do tamanho do nome, o arraste da folha (curto e lento volta, peteleco fecha, pegar no meio da descida traz de volta), o aviso de que o CoreBi é para o PC e o Enviar o link para o PC.

   As capturas de cada seção ficam no relatório do job.

3. Lighthouse no computador e no celular, com nota mínima de 90 em desempenho, 95 em boas práticas e 100 em acessibilidade e SEO (hoje tudo dá 100 nos dois).

Para rodar o Playwright com um Chromium que já está na máquina, aponte para ele: `PLAYWRIGHT_CHROMIUM_PATH=/caminho/do/chrome npm test`.

## Armadilhas

Coisas que já custaram tempo aqui e que não dão erro, só um resultado errado:

- **O atalho `font:` zera `font-variant-numeric`.** Um `font: 600 20px/1 var(--font-display)` num componente desliga os algarismos de largura fixa sem aviso. Por isso `.num` usa `!important` (`styles/global.css`), e um teste confere todos os números da página.
- **No Astro, o seletor do componente pesa mais.** Os estilos ganham um atributo de escopo, então `div + div` dentro do componente vence um `div:nth-child(…)` ou uma classe vinda de fora. Uma regra que precisa ganhar repete a forma do seletor e acrescenta uma classe.
- **`1fr` não encolhe abaixo do conteúdo.** Uma palavra longa estoura a coluna; colunas únicas usam `minmax(0, 1fr)`.
- **Largura reservada por JavaScript chega tarde.** Numa rede lenta, o script roda depois da primeira pintura e o elemento já pulou. Quando der, reserve no CSS (como os nomes do botão de seções, empilhados na mesma célula).
- **`document.fonts.ready` pode terminar antes de a fonte começar a carregar.** Quem mede texto escuta também o evento `loadingdone` (`reserveWidth` em `scripts/motion.ts`).
- **Para testar a folha pega no meio da descida, deixe a descida lenta pelo CSS**, como o teste faz. Pausar a transição com `getAnimations()` fez o Chromium cancelar o ponteiro (`pointercancel`), um caso que não aconteceu com a transição de verdade.

## Skills de design

`.claude/skills/` traz as skills de [emilkowalski/skills](https://github.com/emilkowalski/skills) (licença MIT, em `.claude/skills/LICENSE`), que o Claude Code carrega sozinho neste repositório: `emil-design-eng` (a base), `animate`, `choreograph`, `gestures`, `apple-design`, `mobile-native`, `fix-layout-shift`, `break-ui` e as outras. Duas só rodam quando você pede: `/review-animations`, para revisar uma mudança de movimento, e `/learn-taste`, que transforma as correções de design de uma sessão em regras escritas. Os arquivos ficam como vieram, então Prettier, ESLint e `astro check` deixam a pasta de fora.

## Licença

[MIT](LICENSE), como o app.
