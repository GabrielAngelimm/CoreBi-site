import { expect, test, type Page } from "@playwright/test";

/** Seções da página, na ordem em que aparecem. Valem no computador e no celular. */
const sections = [
  "abertura",
  "sobre",
  "monitoramento",
  "jogos",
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

/** Quanto o cabeçalho fixo ocupa: é onde as seções param quando o menu leva até elas. */
const headerSpace = (page: Page) =>
  page.evaluate(() => {
    const value = getComputedStyle(document.documentElement).getPropertyValue("--header-space");
    const probe = document.createElement("div");
    probe.style.height = value;
    document.body.append(probe);
    const px = probe.getBoundingClientRect().height;
    probe.remove();
    return px;
  });

test.describe("página inicial", () => {
  test("carrega sem erros e com o título certo", async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto("/");
    await expect(page).toHaveTitle(/CoreBi/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Monitore, teste");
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
    for (const width of [320, 375, 414, 768, 1024, 1280, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/");
      await page.evaluate(() => document.fonts.ready);
      expect(await horizontalOverflow(page), `${width}px`).toBeLessThanOrEqual(0);
    }
  });

  test("as perguntas abrem uma de cada vez", async ({ page }) => {
    await page.goto("/");
    const items = page.locator("#perguntas details");
    await items.first().scrollIntoViewIfNeeded();
    await expect(items.first()).toHaveAttribute("open", "");
    await items.nth(2).locator("summary").click();
    await expect(items.nth(2)).toHaveAttribute("open", "");
    await expect(items.first()).not.toHaveAttribute("open");
    await expect(page.locator("#perguntas details[open]")).toHaveCount(1);
  });

  test("o botão Copiar copia o hash", async ({ page, context, browserName }) => {
    test.skip(browserName !== "chromium", "permissão de área de transferência só no Chromium");
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/");
    const button = page.getByRole("button", { name: /SHA256 esperado$/ });
    await button.scrollIntoViewIfNeeded();
    await button.click();
    await expect(button).toHaveText("Copiado");
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toMatch(/^[0-9a-f]{64}$/);
  });

  test("os passos da instalação trocam ao clicar", async ({ page }) => {
    await page.goto("/");
    await page.locator("#instalar").evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
    const tab = page.getByRole("tab", { name: /Passe pelo aviso/ });
    await tab.click();
    await expect(tab).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("#panel-aviso")).toBeVisible();
    await expect(page.locator("#panel-conferir")).toBeHidden();
  });

  test("um link da antiga versão do celular cai na seção de mesmo nome", async ({ page }) => {
    await page.goto("/#m-drivers");
    await expect(page).toHaveURL(/#drivers$/);
    const space = await headerSpace(page);
    await expect.poll(async () => Math.abs((await topOf(page, "drivers")) - space)).toBeLessThan(2);
  });

  test("com movimento reduzido, nada espera animação", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.locator("#baixar").scrollIntoViewIfNeeded();
    // nenhuma demonstração fica zerada esperando entrar na tela
    await expect(page.locator(".armed")).toHaveCount(0);
    await expect(page.locator('[data-sensors-tile] [data-stat="temp"]')).not.toHaveText("0");
    await expect(page.locator("#monitoramento .grid > *").first()).toHaveCSS("opacity", "1");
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

  test("o cabeçalho ganha vidro depois da abertura e acende a seção atual", async ({ page }) => {
    await page.goto("/");
    const header = page.locator("[data-header]");
    await expect(header).not.toHaveClass(/is-stuck/);
    await page.locator("#perguntas").evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
    await expect(header).toHaveClass(/is-stuck/);
    await expect(page.locator('[data-nav-link="perguntas"]')).toHaveAttribute("aria-current");
    // as três ferramentas acendem o mesmo item
    await page.locator("#apps").evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
    await expect(page.locator('[data-nav-link~="apps"]')).toHaveAttribute("aria-current");
  });

  test("o menu leva até a seção, logo abaixo do cabeçalho", async ({ page }) => {
    await page.goto("/");
    await page
      .getByRole("navigation", { name: "Seções", exact: true })
      .getByRole("link", { name: "Instalar" })
      .click();
    const space = await headerSpace(page);
    await expect
      .poll(async () => Math.abs((await topOf(page, "instalar")) - space))
      .toBeLessThan(2);
  });
});

test.describe("celular", () => {
  test.skip(({ isMobile }) => !isMobile, "só no celular");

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
    const space = await headerSpace(page);
    await expect
      .poll(async () => Math.abs((await topOf(page, "instalar")) - space))
      .toBeLessThan(2);
    await expect(page.locator("[data-where]")).toHaveText("Instalar");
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
