import { expect, test, type Page } from "@playwright/test";

/** Seções da página, na ordem em que aparecem. Valem no computador e no celular. */
const sections = [
  "abertura",
  "sobre",
  "monitoramento",
  "discos",
  "rede",
  "jogos",
  "benchmark",
  "teste",
  "drivers",
  "apps",
  "instalar",
  "perguntas",
  "baixar",
];

/** O user agent de um Windows de verdade, para o botão de baixar não abrir o aviso. */
const windowsUA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

/** Junta os erros do console e da página para checar no fim de cada teste. */
function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

const horizontalOverflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** Distância entre o topo da seção e o topo da janela. */
const topOf = (page: Page, id: string) =>
  page.locator(`#${id}`).evaluate((el) => el.getBoundingClientRect().top);

/**
 * Onde a seção para quando o menu leva até ela: logo abaixo do cabeçalho no celular, e no topo
 * da janela no computador, onde cada seção ocupa a tela e a rolagem assenta nela.
 */
const stopOf = (page: Page, id: string) =>
  page
    .locator(`#${id}`)
    .evaluate((el) => Number.parseFloat(getComputedStyle(el).scrollMarginTop) || 0);

/** Espera as respostas das perguntas frequentes pararem de abrir e fechar. */
const faqSettled = (page: Page) =>
  expect
    .poll(() =>
      page.locator("#perguntas").evaluate((el) => el.getAnimations({ subtree: true }).length),
    )
    .toBe(0);

test.describe("página inicial", () => {
  test("carrega sem erros e com o título certo", async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto("/");
    await expect(page).toHaveTitle(/CoreBi/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Seu PC em\s*tempo real\./);
    await page.waitForLoadState("networkidle");
    expect(errors).toEqual([]);
  });

  test("os botões de download apontam para o instalador da release", async ({ page }) => {
    await page.goto("/");
    const links = page.getByRole("link", { name: /^Baixar para Windows/ });
    // abertura e fim sempre; o do cabeçalho some no celular
    expect(await links.count()).toBeGreaterThanOrEqual(2);
    for (const href of await links.evaluateAll((els) => els.map((a) => a.getAttribute("href")))) {
      expect(href).toMatch(
        /^https:\/\/github\.com\/GabrielAngelimm\/CoreBi\/releases\/download\/v[\d.]+\/CoreBi-[\d.]+-win-x64-setup\.exe$/,
      );
    }
  });

  test("todas as seções aparecem e nenhuma rola para o lado", async ({ page }) => {
    await page.goto("/");
    for (const id of sections) {
      const section = page.locator(`#${id}`);
      await section.scrollIntoViewIfNeeded();
      await expect(section).toBeVisible();
      expect(await horizontalOverflow(page), `seção #${id}`).toBeLessThanOrEqual(0);
    }
  });

  test("nenhuma largura de tela rola para o lado", async ({ page }) => {
    for (const width of [320, 375, 414, 768, 960, 1024, 1280, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/");
      await page.evaluate(() => document.fonts.ready);
      expect(await horizontalOverflow(page), `${width}px`).toBeLessThanOrEqual(0);
      const cut = await page
        .locator("#sobre .win-bar span, #monitoramento .read")
        .evaluateAll((labels) =>
          labels
            .filter((el) => el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1)
            .map((el) => el.textContent),
        );
      expect(cut, `Legendas cortadas em ${width}px`).toEqual([]);
    }
  });

  test("a frase da licença ocupa a terceira linha e as ferramentas ficam centralizadas", async ({
    page,
  }) => {
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    const copy = page.locator("#abertura .copy p");
    const license = copy.locator("span").last();
    await expect(license).toHaveText("O CoreBi é grátis e de código aberto.");
    const lines = await copy.evaluate((el) => {
      const line = parseFloat(getComputedStyle(el).lineHeight);
      const box = el.getBoundingClientRect();
      const last = el.lastElementChild?.getBoundingClientRect();
      return [Math.round(box.height / line), Math.round(((last?.top ?? 0) - box.top) / line) + 1];
    });
    expect(lines).toEqual([3, 3]);
    const facts = page.locator("#sobre .facts dt");
    await expect(facts).toHaveText([
      "Ficha técnica",
      "Energia",
      "Gargalo nos jogos",
      "Inicialização",
    ]);
    const centers = await facts.evaluateAll((nodes) =>
      nodes.map((el) => {
        const rect = el.getBoundingClientRect();
        return {
          x: rect.left + rect.width / 2,
          y: rect.top,
          color: getComputedStyle(el).color,
          align: getComputedStyle(el).textAlign,
        };
      }),
    );
    expect(new Set(centers.map((c) => c.color)).size).toBe(1);
    expect(centers).toHaveLength(4);
    expect(centers.every((c) => c.align === "center")).toBe(true);
    const columns = (page.viewportSize()?.width ?? 0) < 640 ? 2 : 4;
    const groups = new Map<number, number[]>();
    for (const c of centers) groups.set(c.y, [...(groups.get(c.y) ?? []), c.x]);
    const track = await page.locator("#sobre .facts").boundingBox();
    if (!track) throw new Error("Ferramentas ausentes");
    expect(groups.size).toBe(4 / columns);
    for (const row of groups.values()) {
      expect(row).toHaveLength(columns);
      row.forEach((x, i) =>
        expect(Math.abs(x - (track.x + ((i + 0.5) * track.width) / columns))).toBeLessThan(1),
      );
    }
  });

  test("abrir uma pergunta fecha a que estava aberta", async ({ page }) => {
    await page.goto("/");
    const items = page.locator("#perguntas details");
    const open = page.locator("#perguntas details[open]");
    await items.first().scrollIntoViewIfNeeded();
    await expect(items.first()).toHaveAttribute("open", "");
    // uma resposta aberta por vez: abrir a terceira fecha a primeira
    await items.nth(2).locator("summary").click();
    await expect(items.nth(2)).toHaveAttribute("open", "");
    await expect(items.first()).not.toHaveAttribute("open");
    await expect(open).toHaveCount(1);
    // clicar de novo fecha
    await items.nth(2).locator("summary").click();
    await expect(open).toHaveCount(0);
  });

  test("a primeira parada do Tab pula para o conteúdo", async ({ page, isMobile }) => {
    test.skip(isMobile, "teclado é coisa de computador");
    await page.goto("/");
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Pular para o conteúdo" });
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport();
  });

  test("o botão Copiar copia o hash", async ({ page, context, browserName }) => {
    test.skip(browserName !== "chromium", "permissão de área de transferência só no Chromium");
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/");
    await page.locator("#instalar [data-verify]").click();
    const button = page.getByRole("button", { name: /SHA256 esperado$/ });
    await button.scrollIntoViewIfNeeded();
    await button.click();
    await expect(button).toHaveText("Copiado");
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toMatch(/^[0-9a-f]{64}$/);
  });

  test("o guia mantém os três passos à vista e abre a conferência sob demanda", async ({
    page,
  }) => {
    await page.goto("/#instalar");
    const guide = page.locator("#instalar");
    await expect(guide.getByRole("listitem")).toHaveCount(3);
    const verify = guide.getByRole("link", { name: "Como conferir o arquivo?" });
    const dialog = page.getByRole("dialog", { name: "Confira o arquivo" });
    await expect(dialog).toBeHidden();
    await verify.focus();
    await page.keyboard.press("Enter");
    await expect(dialog).toBeVisible();
    const filename = (await guide.locator("[data-download]").getAttribute("href"))
      ?.split("/")
      .pop();
    const command = "Get-FileHash .\\" + filename + " -Algorithm SHA256";
    await expect(dialog.locator("code").first()).toHaveText(command);
    await expect(dialog.getByRole("button", { name: /PowerShell/ })).toHaveAttribute(
      "data-copy",
      command,
    );
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(verify).toBeFocused();
  });

  test("o molde plano não aparece enquanto o script do relevo carrega", async ({ page }) => {
    let release!: () => void;
    const waitForScript = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route("**/*.js", async (route) => {
      await waitForScript;
      await route.continue();
    });
    await page.goto("/", { waitUntil: "commit" });
    const relief = page.locator("[data-relief]");
    try {
      await expect(relief).toBeAttached();
      await page.waitForTimeout(700);
      await expect(relief).not.toHaveClass(/ready/);
      await expect(relief.locator(".mold")).toBeHidden();
    } finally {
      release();
    }
    await expect(relief).toHaveClass(/ready/);
    await expect(relief.locator(".mold")).toBeHidden();
  });

  test("um link da antiga versão do celular cai na seção de mesmo nome", async ({ page }) => {
    await page.goto("/#m-drivers");
    await expect(page).toHaveURL(/#drivers$/);
    const stop = await stopOf(page, "drivers");
    await expect.poll(async () => Math.abs((await topOf(page, "drivers")) - stop)).toBeLessThan(2);
  });

  test("a abertura usa pílulas e a entrada do texto toca uma só vez", async ({ page }) => {
    await page.goto("/");
    const buttons = page.locator("#abertura .btn");
    await expect(buttons).toHaveCount(2);
    for (const button of await buttons.all()) {
      expect(
        await button.evaluate(
          (el) => parseFloat(getComputedStyle(el).borderTopLeftRadius) >= el.clientHeight / 2,
        ),
      ).toBe(true);
    }
    const title = page.locator("#sobre-title");
    await expect(page.locator("#abertura .line").first()).toHaveCSS("animation-name", "rise");
    await page.evaluate(() => document.fonts.ready);
    await page.locator("#sobre").evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
    await expect(title).toHaveCSS("animation-name", "rise");
    await title.evaluate((el) => Promise.all(el.getAnimations().map((anim) => anim.finished)));
    await page.locator("#abertura").evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
    await page.locator("#sobre").evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
    await expect(title).toHaveCSS("opacity", "1");
    expect(await title.evaluate((el) => el.getAnimations().length)).toBe(0);
  });

  test("com movimento reduzido, nada espera animação", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.locator("#baixar").scrollIntoViewIfNeeded();
    await expect(page.locator("#hero-title .line").first()).toHaveCSS("animation-name", "none");
    await expect(page.locator("#final-title")).toHaveCSS("animation-name", "none");
    // nenhuma cena fica no começo esperando entrar na tela: todas mostram o estado final
    await expect(page.locator('[data-state="start"], [data-state="pile"]')).toHaveCount(0);
    await expect(page.locator('#monitoramento [data-read="cpu"] [data-value]')).not.toHaveText("0");
    await expect(page.locator("#discos [data-life]")).toHaveText("94");
    await expect(page.locator("#jogos .screen img")).toHaveCSS("opacity", "1");
    await expect(page.locator("#jogos #overlay")).toHaveCSS("opacity", "1");
    await expect(page.locator("#apps .installed").last()).toHaveCSS("opacity", "1");
    await expect(page.locator("#apps .track")).toHaveCSS("opacity", "0");
    await expect(page.locator("#drivers [data-restore]")).toHaveText("Drivers restaurados");
    await expect(page.locator("#abertura [data-relief]")).toHaveClass(/ready/);
  });

  test("no teste de carga, o primeiro cenário atinge o limite e o segundo vai até o fim", async ({
    page,
  }) => {
    await page.goto("/");
    const figure = page.locator("#teste [data-stress]");
    const weak = figure.locator('[data-run="fraco"]');
    const good = figure.locator('[data-run="bom"]');
    await figure.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    // As duas curvas partem juntas. A primeira fica no ponto de corte.
    await expect(good).toHaveAttribute("data-state", "run");
    await expect(weak).toHaveAttribute("data-state", "stop", { timeout: 10_000 });
    await expect(weak.locator("[data-temp]")).toHaveText("90,0");
    await expect(weak.locator(".outcome")).toHaveText("Interrompido");
    await expect(weak.locator(".outcome")).toHaveCSS("opacity", "1");
    const stopped = figure.locator('[data-trace="fraco"] i');
    const position = await stopped.boundingBox();
    expect(position).not.toBeNull();
    await expect(figure.locator(".annotation")).toHaveCSS("opacity", "1");
    await expect(good).toHaveAttribute("data-state", "run");
    await expect(good).toHaveAttribute("data-state", "done", { timeout: 10_000 });
    await expect(figure.locator("[data-clock]")).toHaveText("10:00");
    await expect(good.locator("[data-temp]")).toHaveText("76,5");
    await expect(good.locator(".outcome")).toHaveText("Concluído");
    await expect(good.locator(".outcome")).toHaveCSS("opacity", "1");
    expect(await stopped.boundingBox()).toEqual(position);
  });

  test("o mostrador do SSD e a restauração terminam na leitura esperada", async ({ page }) => {
    await page.goto("/");
    const dial = page.locator("[data-storage]");
    await dial.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await expect(dial.locator(".remaining")).toHaveCSS("stroke-dashoffset", "6px");
    await expect(dial.locator("[data-life]")).toHaveText("94");
    await expect(dial.locator("figcaption")).toContainText("Vida útil estimada");
    const laptop = page.locator("[data-backup]");
    await laptop.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await expect(laptop.locator('[data-status="active"]')).toContainText("Restaurando driver");
    await expect(laptop.locator('[data-status="active"]')).toHaveCount(1);
    await expect(laptop.locator(".complete")).toHaveCSS("opacity", "1", { timeout: 8000 });
    await expect(laptop.locator("[data-restore]")).toHaveText("Drivers restaurados");
    await expect(laptop.locator("[data-device] text")).toHaveCount(3);
    for (const label of await laptop.locator("[data-device] text").all()) {
      await expect(label).toHaveCSS("opacity", "0");
    }
    await expect(laptop.locator("[data-device]:not([data-status])")).toHaveCount(3);
    await expect(laptop.locator("[data-progress]")).toHaveCSS("stroke-dashoffset", "0px");
  });

  test("na placa dos sensores, nenhuma peça encosta na outra", async ({ page }) => {
    await page.goto("/");
    const gap = await page.locator("#monitoramento [data-feet]").evaluate((svg) => {
      // a placa é em escala: o espaço de cada conjunto (x0, y0, x1, y1) e a folga entre dois, em mm
      const feet = JSON.parse((svg as SVGSVGElement).dataset["feet"] ?? "[]") as [
        string,
        number,
        number,
        number,
        number,
      ][];
      let smallest = Infinity;
      feet.forEach(([, ax0, ay0, ax1, ay1], i) => {
        for (const [, bx0, by0, bx1, by1] of feet.slice(i + 1)) {
          const dx = Math.max(0, bx0 - ax1, ax0 - bx1);
          const dy = Math.max(0, by0 - ay1, ay0 - by1);
          smallest = Math.min(smallest, Math.hypot(dx, dy));
        }
      });
      return { parts: feet.length, smallest };
    });
    expect(gap.parts).toBeGreaterThan(40);
    // 3 mm entre quaisquer dois conjuntos, com a sobra do arredondamento das medidas
    expect(gap.smallest).toBeGreaterThan(2.95);
  });

  test("na placa dos sensores, as quatro peças lidas descem e assentam no lugar", async ({
    page,
  }) => {
    await page.goto("/");
    const section = page.locator("#monitoramento");
    await section.evaluate((el) => el.scrollIntoView({ block: "start", behavior: "instant" }));
    // a cena termina no mesmo estado que o HTML traz: sem começo pendurado e cada leitura à vista
    await expect(section).toHaveAttribute("data-live", "", { timeout: 8_000 });
    for (const hook of ["cpu", "memory", "storage", "gpu"]) {
      const pieces = section.locator(`[data-piece="${hook}"]`);
      expect(await pieces.count()).toBeGreaterThan(0);
      for (const piece of await pieces.all())
        await expect
          .poll(() => piece.evaluate((el) => getComputedStyle(el).transform))
          .toMatch(/^(none|matrix\(1, 0, 0, 1, 0, 0\))$/);
      await expect(section.locator(`[data-read="${hook}"]`)).toHaveCSS("opacity", "1");
    }
  });

  test("em modo paisagem a montagem começa assim que a placa entra no campo de visão", async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "celular deitado");
    await page.setViewportSize({ width: 667, height: 320 });
    await page.goto("/");
    const model = page.locator("#monitoramento .model");
    await model.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await expect(page.locator("#monitoramento")).toHaveAttribute("data-live", "");
    await expect(model).toHaveCSS("opacity", "1");
  });

  test("a leitura destaca a peça correspondente e vice-versa", async ({ page, isMobile }) => {
    test.skip(isMobile, "o destaque usa ponteiro fino");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/#monitoramento");
    const read = page.locator('[data-read="cpu"]');
    const cpu = page.locator('[data-piece="cpu"]');
    const gpu = page.locator('[data-piece="gpu"]');
    const highlighted = (el: typeof cpu) =>
      el.evaluate((node) => getComputedStyle(node).getPropertyValue("--emphasis").trim());
    await read.hover();
    expect(await highlighted(cpu)).toBe("1.32");
    expect(await highlighted(gpu)).toBe("");
    await gpu.hover();
    expect(await highlighted(page.locator('[data-read="gpu"]'))).toBe("1.32");
    expect(await highlighted(read)).toBe("");
  });

  test("o benchmark conclui a comparação de exemplo na mesma escala", async ({ page }) => {
    await page.goto("/");
    const race = page.locator("[data-bench]");
    await race.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await expect(race.locator("[data-score]")).toHaveText(["3.420", "3.850"]);
    await expect(race.locator("[data-gain]")).toHaveText(/\+12,6\s*%/);
    await expect(race.locator("[data-result]")).toHaveCSS("opacity", "1");
    const widths = await race
      .locator("[data-bar]")
      .evaluateAll((bars) => bars.map((el) => el.getBoundingClientRect().width));
    const [before, after] = widths;
    if (!before || !after) throw new Error("Barras sem largura");
    expect(before / after).toBeCloseTo(3420 / 3850, 3);
  });

  test("o monitor liga antes do OverlayBi e permanece ligado na volta", async ({ page }) => {
    await page.goto("/");
    const monitor = page.locator("#jogos .monitor");
    const game = monitor.locator(".screen img");
    const overlay = monitor.locator("#overlay");
    await expect(monitor).toHaveAttribute("data-off", "");
    await expect(game).toHaveCSS("opacity", "0");
    await monitor.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await expect(overlay).toHaveCSS("opacity", "1");
    await expect(game).toHaveCSS("opacity", "1");
    await expect(monitor.locator(".shortcut")).toHaveCSS("opacity", "1");
    await page.locator("#rede").evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
    await expect(monitor).not.toBeInViewport();
    await monitor.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await expect(monitor).not.toHaveAttribute("data-off", "");
    await expect(overlay).toHaveCSS("opacity", "1");
  });

  test("na pasta, a fila termina com os dez apps instalados", async ({ page }) => {
    await page.goto("/");
    const pack = page.locator("#apps [data-apps]");
    await page
      .locator("#apps")
      .evaluate((el) => el.scrollIntoView({ block: "start", behavior: "instant" }));
    await expect(pack).toHaveAttribute("data-state", "run");
    await expect(pack.locator(".track")).toHaveCSS("opacity", "1");
    const ghosts = pack.locator(".ghost");
    await expect(ghosts.first()).toHaveCSS("opacity", "0");
    await expect(ghosts.last()).toHaveCSS("opacity", "0.32");
    await expect(pack).not.toHaveAttribute("data-state", /./, { timeout: 8_000 });
    await expect(pack.locator(".track")).toHaveCSS("opacity", "0");
    await expect(pack.locator(".installed")).toHaveCount(10);
    await expect(pack.locator("figcaption")).toHaveText("Meus apps");
    await expect(ghosts.last()).toHaveCSS("opacity", "0");
  });

  test("cada cena toca uma vez: quem volta encontra a seção como ela terminou", async ({
    page,
  }) => {
    await page.goto("/");
    const apps = page.locator("#apps");
    const pack = apps.locator("[data-apps]");
    const board = page.locator("#monitoramento");
    const visit = (id: string) =>
      page
        .locator(`#${id}`)
        .evaluate((el) => el.scrollIntoView({ block: "start", behavior: "instant" }));
    const leave = async () => {
      await page.evaluate(() => window.scrollTo(0, 0));
      await expect(apps).not.toBeInViewport();
    };
    // a primeira visita toca a cena até o fim
    await visit("monitoramento");
    await expect(board).toHaveAttribute("data-live", "", { timeout: 8_000 });
    await visit("apps");
    await expect(pack).toHaveAttribute("data-state", "run", { timeout: 5_000 });
    await expect(pack).not.toHaveAttribute("data-state", /./, { timeout: 8_000 });
    // na volta, nada recomeça: a fila segue instalada e as peças da placa ficam paradas no lugar
    await leave();
    await visit("apps");
    await expect(pack.locator("ol")).toHaveCSS("transform", "none");
    await expect(pack).not.toHaveAttribute("data-state", /./);
    await expect(pack.locator(".track")).toHaveCSS("opacity", "0");
    expect(await apps.evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0);
    await visit("monitoramento");
    await page.waitForTimeout(600);
    const moving = await board
      .locator("[data-piece]")
      .evaluateAll((els) => els.filter((el) => el.getAnimations().length > 0).length);
    expect(moving).toBe(0);
  });

  test("todo número usa algarismos de largura fixa", async ({ page }) => {
    await page.goto("/");
    // o atalho `font:` de um componente zera o font-variant-numeric; `.num` tem de vencer sempre
    const proportional = await page.locator(".num, .num *").evaluateAll((els) =>
      els
        .filter((el) => el.isConnected)
        .filter((el) => !getComputedStyle(el).fontVariantNumeric.includes("tabular-nums"))
        .map((el) => el.outerHTML.slice(0, 100)),
    );
    expect(proportional).toEqual([]);
  });

  test("numa rede lenta, nada pula enquanto a página carrega", async ({ page }) => {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
    // 4G lento: 150 ms de latência e 1,6 Mbit/s, com o cache desligado
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 150,
      downloadThroughput: (1.6 * 1024 * 1024) / 8,
      uploadThroughput: (750 * 1024) / 8,
    });
    await page.addInitScript(() => {
      const w = window as Window & { shifted?: number };
      w.shifted = 0;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          const shift = entry as PerformanceEntry & { value: number; hadRecentInput: boolean };
          if (!shift.hadRecentInput) w.shifted = (w.shifted ?? 0) + shift.value;
        }
      }).observe({ type: "layout-shift", buffered: true });
    });
    await page.goto("/", { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1500);
    const shifted = await page.evaluate(() => (window as Window & { shifted?: number }).shifted);
    // o limite do Google para "bom" é 0,1; aqui a meta é praticamente zero
    expect(shifted).toBeLessThan(0.01);
  });

  test("a folha fecha tocando no fundo, mas não ao soltar fora um toque que começou nela", async ({
    page,
  }) => {
    // Simula o caso fora do Windows também quando a suíte roda num PC Windows.
    await page.addInitScript(() => {
      Object.defineProperties(navigator, {
        userAgentData: { value: { platform: "Linux" } },
        platform: { value: "Linux x86_64" },
        userAgent: { value: "Mozilla/5.0 (X11; Linux x86_64)" },
      });
    });
    await page.goto("/");
    const notice = page.getByRole("dialog", { name: "O CoreBi é para o PC" });
    await page.locator("#abertura [data-download]").click();
    await expect(notice).toBeVisible();
    await page.waitForTimeout(600);
    // começa no texto do aviso (como quem seleciona um trecho) e solta no fundo escurecido
    const text = await notice.locator("p").first().boundingBox();
    if (!text) throw new Error("sem texto");
    await page.mouse.move(text.x + 8, text.y + text.height / 2);
    await page.mouse.down();
    await page.mouse.move(text.x + 8, 12, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(400);
    await expect(notice).toBeVisible();
    // um toque de verdade no fundo fecha
    await page.mouse.click(12, 12);
    await expect(notice).toBeHidden();
  });

  test("no Windows, Baixar para Windows baixa direto, sem aviso", async ({ browser }) => {
    const context = await browser.newContext({ userAgent: windowsUA });
    const page = await context.newPage();
    // o instalador não precisa descer de verdade: basta ver que o clique foi para ele
    const asked = page.waitForRequest(/-win-x64-setup\.exe$/);
    await page.route(/-win-x64-setup\.exe$/, (route) => route.abort());
    await page.goto("/");
    await page.locator("#abertura [data-download]").click();
    await asked;
    await expect(page.getByRole("dialog", { name: "O CoreBi é para o PC" })).toBeHidden();
    await context.close();
  });
});

test.describe("computador", () => {
  test.skip(({ isMobile }) => isMobile, "no celular o menu é a folha de seções");

  test("o download da instalação mantém o contraste ao passar o mouse", async ({ page }) => {
    await page.goto("/#instalar");
    const button = page.locator("#instalar [data-download]");
    await button.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    const color = await button.evaluate((el) => getComputedStyle(el).color);
    await button.hover();
    await button.evaluate((el) =>
      Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)),
    );
    await expect(button).toHaveCSS("color", color);
    await expect(button.locator("svg")).toHaveCSS("transform", "none");
  });

  test("o relevo acompanha o cursor, se recompõe e respeita movimento reduzido", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const canvas = page.locator("[data-relief].ready canvas");
    // A região inclui o i e os pinos ao redor. A leitura do canvas pode variar
    // um nível de cor entre quadros mesmo com a imagem estática.
    const changes = () =>
      canvas.evaluate((el: HTMLCanvasElement & { reference?: Uint8ClampedArray }) => {
        const context = el.getContext("2d");
        if (!context) throw new Error("Canvas indisponível");
        const data = context.getImageData(360, 270, 360, 400).data;
        const reference = (el.reference ??= data);
        let count = 0;
        for (let i = 1; i < data.length; i += 16) {
          if (Math.abs((data[i] ?? 0) - (reference[i] ?? 0)) > 2) count++;
        }
        return count;
      });
    await changes();
    await canvas.hover();
    await page.waitForTimeout(150);
    await expect(canvas).toHaveCSS("cursor", "auto");
    expect(await changes()).toBe(0);
    await page.mouse.move(0, 0);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await canvas.hover();
    await expect(canvas).toHaveCSS("cursor", /url\(.+16 16, auto/);
    await expect.poll(changes).toBeGreaterThan(500);
    await page.mouse.move(0, 0);
    await expect.poll(changes).toBe(0);
    await expect(canvas).toHaveCSS("cursor", "auto");
    // Sem movimento do mouse, um clique ou toque não deve iniciar outra onda.
    for (const pointerType of ["mouse", "touch"]) {
      await canvas.evaluate((el, type) => {
        const r = el.getBoundingClientRect();
        const pos = {
          pointerType: type,
          clientX: r.left + r.width / 2,
          clientY: r.top + r.height / 2,
        };
        for (const event of ["pointerdown", "pointerup", "click"])
          el.dispatchEvent(new PointerEvent(event, pos));
      }, pointerType);
      await page.waitForTimeout(180);
      expect(await changes()).toBe(0);
    }
  });

  test("o cabeçalho ganha vidro depois da abertura e acende a seção atual", async ({ page }) => {
    await page.goto("/");
    const header = page.locator("[data-header]");
    await expect(header).not.toHaveClass(/is-stuck/);
    await page.locator("#perguntas").evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
    await expect(header).toHaveClass(/is-stuck/);
    await expect(page.locator('[data-nav-link="perguntas"]')).toHaveAttribute("aria-current");
    const marker = page.locator("[data-marker]");
    await expect(marker).toHaveCSS("opacity", "1");
    // as três ferramentas acendem o mesmo item
    await page.locator("#apps").evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
    const active = page.locator('[data-nav-link~="apps"]');
    await expect(active).toHaveAttribute("aria-current", "location");
    await expect
      .poll(async () => {
        const a = await active.boundingBox(),
          b = await marker.boundingBox();
        if (!a || !b) return Infinity;
        return Math.abs(a.x + a.width / 2 - b.x - b.width / 2);
      })
      .toBeLessThan(1.5);
  });

  test("o menu leva até a seção, logo abaixo do cabeçalho", async ({ page }) => {
    await page.goto("/");
    await page
      .getByRole("navigation", { name: "Seções", exact: true })
      .getByRole("link", { name: "Instalar" })
      .click();
    await expect.poll(async () => Math.abs(await topOf(page, "instalar"))).toBeLessThan(2);
  });

  test("cada seção ocupa uma tela e a rolagem assenta nela", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator("html")).toHaveCSS("scroll-snap-type", "y mandatory");
    // nenhuma seção passa da altura da janela: parar nela mostra a seção inteira
    const tall = await page
      .locator("main > section")
      .evaluateAll((els) =>
        els
          .filter((el) => el.getBoundingClientRect().height > window.innerHeight + 1)
          .map((el) => el.id),
      );
    expect(tall).toEqual([]);
  });

  test("nas perguntas, o título fica parado e a seção cabe com qualquer resposta aberta", async ({
    page,
  }) => {
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    await page.locator("#perguntas").evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
    const titleTop = () =>
      page.locator("#faq-title").evaluate((el) => el.getBoundingClientRect().top);
    const start = await titleTop();
    const summaries = page.locator("#perguntas summary");
    // da última para a primeira: cada clique abre uma e fecha a de antes
    for (let i = (await summaries.count()) - 1; i >= 0; i--) {
      await summaries.nth(i).click();
      await faqSettled(page);
      await expect(page.locator("#perguntas details[open]")).toHaveCount(1);
      expect(Math.abs((await titleTop()) - start), `pergunta ${i + 1}`).toBeLessThan(1);
      const overflow = await page
        .locator("#perguntas")
        .evaluate((el) => el.getBoundingClientRect().height - window.innerHeight);
      expect(overflow, `pergunta ${i + 1}`).toBeLessThanOrEqual(1);
    }
  });
});

test.describe("celular", () => {
  test.skip(({ isMobile }) => !isMobile, "só no celular");

  test("as ações principais cabem na primeira tela e o símbolo fica visível", async ({ page }) => {
    await page.goto("/");
    const hero = page.locator("#abertura");
    await expect(hero.locator("[data-relief] canvas")).toBeInViewport();
    const height = page.viewportSize()?.height ?? 0;
    for (const button of await hero.locator(".actions > *").all()) {
      await expect(button).toBeVisible();
      await expect
        .poll(() => button.evaluate((el) => el.getBoundingClientRect().bottom))
        .toBeLessThanOrEqual(height);
    }
  });

  test("o Sobre mostra o CoreBi como uma lista que chega item por item", async ({ page }) => {
    await page.goto("/");
    const about = page.locator("#sobre");
    const app = about.locator("[data-about-phone]");
    await expect(about.locator("[data-about]")).toBeHidden();
    await about.evaluate((el) => el.scrollIntoView({ block: "start", behavior: "instant" }));
    await expect(app).toBeVisible();
    await expect(app).not.toHaveAttribute("data-state", "start", { timeout: 5_000 });
    const items = app.locator("[data-item]");
    expect(await items.count()).toBeGreaterThan(4);
    for (const item of await items.all()) await expect(item).toHaveCSS("opacity", "1");
  });

  test("no celular, a conferência cabe na tela e fecha pelo botão", async ({ page }) => {
    await page.goto("/#instalar");
    const section = page.locator("#instalar");
    await section.locator("[data-verify]").tap();
    const dialog = page.locator("#verify-download");
    await expect(dialog).toBeVisible();
    expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    await dialog.getByRole("button", { name: "Fechar" }).tap();
    await expect(dialog).toBeHidden();
    await expect(section.locator("[data-download]")).toBeVisible();
  });

  test("o cabeçalho abre as seções e leva até a escolhida", async ({ page }) => {
    await page.goto("/");
    const sheet = page.getByRole("dialog", { name: "Seções" });
    await expect(sheet).toBeHidden();
    await page.getByRole("button", { name: "Abrir as seções" }).click();
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole("link", { name: /^Baixar para Windows/ })).toHaveAttribute(
      "href",
      /-win-x64-setup\.exe$/,
    );
    await sheet.getByRole("link", { name: /^Instalar/ }).click();
    await expect(sheet).toBeHidden();
    const stop = await stopOf(page, "instalar");
    await expect.poll(async () => Math.abs((await topOf(page, "instalar")) - stop)).toBeLessThan(2);
    await expect(page.locator("[data-where]")).toHaveText("Instalar");
  });

  test("o botão de seções fica do tamanho do nome da seção atual", async ({ page }) => {
    await page.goto("/");
    const button = page.getByRole("button", { name: "Abrir as seções" });
    // a largura do botão e quanto sobra em volta do nome (os respiros e o ícone)
    const measure = () =>
      button.evaluate((b) => {
        const name = b.querySelector("[data-where]")?.getBoundingClientRect().width ?? 0;
        const width = b.getBoundingClientRect().width;
        return { width, around: width - name };
      });
    const visit = async (id: string, name: string) => {
      await page
        .locator(`#${id}`)
        .evaluate((s) => s.scrollIntoView({ block: "center", behavior: "instant" }));
      await expect(page.locator("[data-where]")).toHaveText(name);
      // a troca termina e a caixa volta a seguir o nome sozinha
      await expect(page.locator("[data-where-box]")).not.toHaveAttribute("data-resizing");
      return measure();
    };
    const short = await visit("rede", "Rede");
    const long = await visit("jogos", "Overlay de FPS");
    expect(long.width - short.width).toBeGreaterThan(40);
    expect(Math.abs(long.around - short.around)).toBeLessThan(1);
  });

  /** Arrasta a alça da folha das seções: `distance` positiva desce, negativa sobe. */
  const dragHandle = async (page: Page, distance: number, steps: number, pause: number) => {
    const box = await page.locator("#menu [data-sheet-handle]").boundingBox();
    if (!box) throw new Error("sem alça");
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    for (let i = 1; i <= steps; i++) {
      await page.mouse.move(x, y + (distance * i) / steps);
      await page.waitForTimeout(pause);
    }
    await page.mouse.up();
  };

  /** Quanto a folha está deslocada para baixo agora, mesmo no meio de uma transição. */
  const sheetOffset = (page: Page) =>
    page
      .locator("#menu")
      .evaluate((el) => new DOMMatrixReadOnly(getComputedStyle(el).transform).m42);

  test("arrastar a folha para baixo fecha; um arraste curto e lento volta", async ({ page }) => {
    await page.goto("/");
    const sheet = page.getByRole("dialog", { name: "Seções" });
    await page.getByRole("button", { name: "Abrir as seções" }).click();
    await expect(sheet).toBeVisible();
    await dragHandle(page, 60, 12, 40);
    await page.waitForTimeout(500);
    await expect(sheet).toBeVisible();
    await dragHandle(page, 110, 6, 16);
    await expect(sheet).toBeHidden();
  });

  test("dá para pegar a folha no meio da descida e trazê-la de volta", async ({ page }) => {
    await page.goto("/");
    // a descida fica lenta e constante, para o teste pegar a folha no meio, como um dedo pegaria
    await page.addStyleTag({
      content: ".sheet[open][data-closing] { transition: transform 4s linear !important; }",
    });
    const sheet = page.getByRole("dialog", { name: "Seções" });
    await page.getByRole("button", { name: "Abrir as seções" }).click();
    await expect(sheet).toBeVisible();
    await page.waitForTimeout(600);
    await dragHandle(page, 110, 6, 16);
    await page.waitForTimeout(800);
    const falling = await sheetOffset(page);
    expect(falling).toBeGreaterThan(150);
    // pega: a folha para onde está, não pula para cima nem continua descendo
    const box = await page.locator("#menu [data-sheet-handle]").boundingBox();
    if (!box) throw new Error("sem alça");
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    const caught = await sheetOffset(page);
    expect(Math.abs(caught - falling)).toBeLessThan(24);
    await page.waitForTimeout(300);
    expect(Math.abs((await sheetOffset(page)) - caught)).toBeLessThan(1);
    // e segue o dedo de volta até o topo, devagar; ao soltar, fica aberta
    for (let i = 1; i <= 12; i++) {
      await page.mouse.move(x, y - ((caught - 4) * i) / 12);
      await page.waitForTimeout(30);
    }
    expect(Math.abs((await sheetOffset(page)) - 4)).toBeLessThan(2);
    await page.mouse.up();
    await page.waitForTimeout(600);
    await expect(sheet).toBeVisible();
    expect(Math.abs(await sheetOffset(page))).toBeLessThan(1);
  });

  test("nas perguntas, a tocada fica debaixo do dedo enquanto a de cima fecha", async ({
    page,
  }) => {
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    const tapped = page.locator("#perguntas summary").nth(2);
    await tapped.evaluate((el) =>
      window.scrollTo({
        top: el.getBoundingClientRect().top + window.scrollY - window.innerHeight / 2,
        behavior: "instant",
      }),
    );
    const before = await tapped.evaluate((el) => el.getBoundingClientRect().top);
    await tapped.tap();
    await expect(page.locator("#perguntas details").first()).not.toHaveAttribute("open");
    await faqSettled(page);
    const after = await tapped.evaluate((el) => el.getBoundingClientRect().top);
    expect(Math.abs(after - before)).toBeLessThan(2);
  });

  test("Baixar para Windows avisa que o CoreBi é para o PC", async ({ page }) => {
    await page.goto("/");
    const notice = page.getByRole("dialog", { name: "O CoreBi é para o PC" });
    await expect(notice).toBeHidden();
    await page.locator("#abertura [data-download]").click();
    await expect(notice).toBeVisible();
    await expect(
      notice.getByRole("link", { name: /^Baixar o instalador mesmo assim/ }),
    ).toHaveAttribute("href", /-win-x64-setup\.exe$/);
    await notice.getByRole("button", { name: "Fechar" }).click();
    await expect(notice).toBeHidden();
  });

  test("Enviar o link para o PC copia o link quando não há compartilhar", async ({
    page,
    context,
    browserName,
  }) => {
    test.skip(browserName !== "chromium", "permissão de área de transferência só no Chromium");
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    // o compartilhar do sistema abriria uma janela fora da página; aqui testamos a cópia
    await page.addInitScript(() => Object.defineProperty(navigator, "share", { value: undefined }));
    await page.goto("/");
    await page.locator("#baixar [data-download]").click();
    // o nome do botão muda depois do toque, então o localizador não pode depender dele
    const button = page.locator("#windows-notice [data-share]");
    await expect(button).toHaveText("Enviar o link para o PC");
    await button.click();
    await expect(button).toHaveText("Link copiado");
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toMatch(/^https:\/\//);
  });
});

test("relevo da marca, modo escuro e OverlayBi", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#abertura [data-relief]")).toHaveClass(/ready/);
  const mark = page.locator("#abertura canvas");
  await expect(mark).toBeVisible();
  await expect
    .poll(() =>
      mark.evaluate((el: HTMLCanvasElement) => {
        const pixels = el.getContext("2d")?.getImageData(0, 0, el.width, el.height).data;
        if (!pixels) return false;
        for (let i = 0; i < pixels.length; i += 64) {
          if ((pixels[i + 1] ?? 0) - (pixels[i] ?? 0) > 60) return true;
        }
        return false;
      }),
    )
    .toBe(true);
  await page.evaluate(() => localStorage.setItem("corebi-theme", "light"));
  await page.reload();
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
  await expect(page.getByRole("button", { name: "Tema claro" })).toHaveCount(0);
  await expect(page.locator("#abertura .meta")).toHaveCount(0);
  await page.locator("#jogos").evaluate((e) => e.scrollIntoView({ behavior: "instant" }));
  const screen = await page.locator("#jogos .screen").boundingBox();
  const overlay = await page.locator("#overlay").boundingBox();
  expect(overlay && screen && overlay.width / screen.width).toBeLessThan(0.42);
  await expect(page.locator("#jogos [role=switch]")).toHaveCount(0);
  await expect(page.locator("#overlay")).toBeVisible();
  await expect(page.locator("#jogos .monitor kbd")).toHaveText(["Ctrl", "Shift", "O"]);
});
test("resultado de rede ao voltar", async ({ page }) => {
  await page.goto("/#rede");
  const scene = page.locator("[data-network]");
  await expect(scene.locator("[data-speed=down]")).toHaveText("486", { timeout: 12000 });
  await page.locator("#benchmark").evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
  await expect(scene).not.toBeInViewport();
  await page.locator("#rede").evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
  await expect(scene).toBeInViewport();
  await expect(scene.locator("[data-speed=down]")).toHaveText("486");
});
test("página 404", async ({ page }) => {
  const response = await page.goto("/nao-existe");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Essa página não existe.");
});

test("capturas de tela para revisão", async ({ page }, info) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  for (const id of sections) {
    await page.locator(`#${id}`).evaluate((el) => el.scrollIntoView({ block: "start" }));
    await page.waitForTimeout(800);
    await info.attach(id, { body: await page.screenshot(), contentType: "image/png" });
  }
});
