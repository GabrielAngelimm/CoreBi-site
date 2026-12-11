# CoreBi · site

Site oficial do [CoreBi](https://github.com/GabrielAngelimm/CoreBi), o app para Windows que monitora, testa e cuida do PC num app só.

**No ar em [corebi.vercel.app](https://corebi.vercel.app).**

A página é estática, feita em [Astro](https://astro.build) e TypeScript. O mesmo HTML atende desktop e celular. A página não acessa o hardware do visitante. O painel, o OverlayBi, os testes e a lista de apps usam dados locais de demonstração.

![CoreBi, monitoramento e testes de hardware para Windows](public/corebi.jpg)

## Rodar no computador

Use a versão LTS atualizada do Node indicada em `.nvmrc`. O CI usa o mesmo arquivo.

```sh
npm ci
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

Depois do build, `npm run og` gera a imagem de compartilhamento. Para conferir versões longas e o caso sem SHA256, defina `RELEASE_FIXTURE` como `pior` ou `sem-hash` antes do build. Tire a variável para gerar a versão de produção.

## Onde fazer alterações

| Parte                                          | Arquivos                                                                        |
| ---------------------------------------------- | ------------------------------------------------------------------------------- |
| Identidade, links e navegação                  | `src/config/site.ts`, `src/components/layout/` e `src/styles/`                  |
| Abertura                                       | `src/components/sections/hero/`, `src/assets/hardware/` e `src/lib/geometry.ts` |
| Painel e histórico dos sensores                | `src/components/sections/monitoring/` e `src/data/monitoring.ts`                |
| Cena de jogo e OverlayBi                       | `src/components/sections/gaming/` e `src/assets/valley.webp`                    |
| Teste de carga, benchmark, drivers e apps      | `src/components/sections/tools/` e os dados em `src/data/`                      |
| Instalação e cópia do SHA256                   | `src/components/sections/install-steps/` e `src/scripts/copy.ts`                |
| Perguntas                                      | `src/data/faq.ts`                                                               |
| Menu em tela pequena e envio do link para o PC | `src/components/phone/`                                                         |
| Metadados e imagem de compartilhamento         | `src/layouts/BaseLayout.astro` e `public/corebi.jpg` (1200 × 630 px)            |

O tema inicial é claro. O botão no cabeçalho alterna para o tema grafite do CoreBi e guarda a preferência neste navegador. Se o armazenamento estiver bloqueado, a escolha vale só até a próxima visita.

As âncoras são iguais em todos os dispositivos. Para preservar links antigos, o cabeçalho traduz os endereços com prefixo `#m-`. Cada ferramenta aceita um link direto, como `#teste`, `#benchmark`, `#drivers` ou `#apps`.

Os arcos da abertura e as séries dos gráficos são calculados durante o build. O histórico usa o mesmo conjunto de 61 pontos para desenhar o gráfico e informar as leituras ao mover o mouse, arrastar com o dedo ou usar as setas. Não há temporizadores de atualização contínua.

Sem JavaScript, os links de download, o gráfico inicial, os textos das ferramentas, as instruções e as perguntas continuam disponíveis. Com JavaScript, fora do Windows o site oferece o compartilhamento do link ou a cópia para a área de transferência, além do download direto.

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

Rode `npm run verify`, instale o Chromium com `npx playwright install chromium` e execute `npm test`. Para usar um navegador já instalado, defina `PLAYWRIGHT_CHROMIUM_PATH` com o caminho do executável.

Os testes abrem o build de produção com a API de preview do Astro e encerram o servidor ao final. Cobrem larguras de 320 a 1920 px, teclado, movimento reduzido, navegação sem JavaScript, links, cópia, compartilhamento e interações das demonstrações. O CI também guarda capturas por seção e roda o Lighthouse no desktop e no celular.

## Licença

[MIT](LICENSE), como o app.
