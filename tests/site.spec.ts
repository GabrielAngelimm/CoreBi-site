import { expect, test, type Page } from "@playwright/test";

const sections = ["monitoramento", "jogos", "ferramentas", "instalar", "perguntas"];
const installer =
  /^https:\/\/github\.com\/GabrielAngelimm\/CoreBi\/releases\/download\/v[\d.]+\/CoreBi-[\d.]+-win-x64-setup\.exe$/;

async function checkWidth(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(
    0,
  );
}

test("uma página responsiva, sem erros ou imagens quebradas", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (e) => {
    if (e.type() === "error") errors.push(e.text());
  });
  await page.goto("/");
  await expect(page).toHaveTitle(/CoreBi/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Seu PC por inteiro.");
  await expect(page.locator("main")).toHaveCount(1);
  for (const id of sections) {
    const section = page.locator("#" + id);
    await section.scrollIntoViewIfNeeded();
    await expect(section).toBeVisible();
    await checkWidth(page);
  }
  await page
    .locator("#jogos img, #abertura img")
    .evaluateAll((images) => Promise.all(images.map((img) => (img as HTMLImageElement).decode())));
  expect(errors).toEqual([]);
});

test("download da release, GitHub e versão portátil", async ({ page }) => {
  await page.goto("/");
  const links = page.getByRole("link", { name: "Baixar para Windows" });
  await expect(links).toHaveCount(2);
  for (const link of await links.all()) await expect(link).toHaveAttribute("href", installer);
  await expect(page.getByRole("link", { name: "Ver no GitHub" })).toHaveAttribute(
    "href",
    "https://github.com/GabrielAngelimm/CoreBi",
  );
  await expect(page.getByRole("link", { name: /Versão portátil/ })).toHaveAttribute(
    "href",
    /\/releases\/tag\/v/,
  );
  await page.locator("header .btn").click();
  await expect(page.locator("#baixar .btn")).toBeInViewport();
});

test("histórico dos sensores pelo teclado", async ({ page }) => {
  await page.goto("/");
  for (const label of ["Consumo", "Carga", "Temperatura"]) {
    const button = page.getByRole("button", { name: label, exact: true });
    await button.click();
    await expect(button).toHaveAttribute("aria-pressed", "true");
    const range = page.getByRole("slider");
    await range.press("Home");
    await expect(range).toHaveAttribute("aria-valuetext", /60 s, CPU/);
    await range.press("End");
    await expect(range).toHaveAttribute("aria-valuetext", /Agora, CPU/);
  }
  await expect(page.locator(".graph:visible .cpu b")).toHaveText("62");
});

test("OverlayBi liga e desliga", async ({ page }) => {
  await page.goto("/#jogos");
  const toggle = page.getByRole("switch", { name: "Mostrar OverlayBi" });
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await expect(page.locator("#overlay")).toBeHidden();
  await toggle.press("Space");
  await expect(page.locator("#overlay")).toBeVisible();
});

test("simula corte térmico, benchmark, backup e seleção de apps", async ({ page }) => {
  await page.goto("/#teste");
  await page.getByLabel("Cooler fraco").check();
  await expect(page.getByText(/Teste interrompido/)).toBeVisible();
  await page.getByLabel("Cooler bom").check();
  await expect(page.getByText(/Teste concluído/)).toBeVisible();
  await page.locator("#button-benchmark").click();
  await expect(page.locator(".result")).toHaveText("+12,7%");
  await page.locator("#button-drivers").click();
  await expect(page.getByText("Backup dos drivers atuais")).toBeVisible();
  await page.locator("#button-apps").click();
  await page.getByLabel("Steam", { exact: true }).uncheck();
  await expect(page.locator("[data-count]")).toHaveText("2 selecionados");
  await expect(page.locator(".scene:visible")).toHaveCount(1);
  await checkWidth(page);
});

test("comando e SHA256 correspondem ao instalador", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/#instalar");
  await page.locator("#instalar summary").click();
  const filename = (await page.locator("#abertura [data-download]").getAttribute("href"))
    ?.split("/")
    .at(-1);
  expect(await page.locator("code").first().textContent()).toContain(filename);
  await page.getByRole("button", { name: "Copiar SHA256 esperado" }).click();
  await expect(page.getByText("Copiado", { exact: true })).toBeVisible();
  const hash = await page.evaluate(() => navigator.clipboard.readText());
  expect(hash).toMatch(/^[0-9a-f]{64}$/);
  await expect(page.locator("code").last()).toHaveText(hash);
  await checkWidth(page);
});

test("as respostas abrem uma de cada vez", async ({ page }) => {
  await page.goto("/#perguntas");
  const items = page.locator("#perguntas details");
  await items.first().locator("summary").click();
  await expect(items.first()).toHaveAttribute("open", "");
  await items.nth(2).locator("summary").click();
  await expect(items.nth(2)).toHaveAttribute("open", "");
  await expect(page.locator("#perguntas details[open]")).toHaveCount(1);
});

test("âncoras antigas do celular e do desktop abrem a ferramenta certa", async ({ page }) => {
  await page.goto("/#m-drivers");
  await expect(page.locator("#info-drivers")).toBeVisible();
  await expect(page.locator("#button-drivers")).toBeInViewport();
  await page.goto("/#apps");
  await expect(page.locator("#info-apps")).toBeVisible();
});

test("menu e indicação da seção atual", async ({ page, isMobile }) => {
  await page.goto("/");
  if (isMobile) {
    const opener = page.getByRole("button", { name: "Abrir as seções" });
    const sheet = page.getByRole("dialog", { name: "Seções" });
    await opener.click();
    await expect(sheet).toBeVisible();
    await expect(sheet.locator("[data-download]")).toHaveAttribute("href", installer);
    await sheet.getByRole("link", { name: "Instalação" }).click();
    await expect(sheet).toBeHidden();
  } else {
    await page.locator('[data-nav="instalar"]').click();
    await expect(page.locator('[data-nav="instalar"]')).toHaveAttribute("aria-current", "location");
  }
  await expect(page.getByRole("heading", { name: "Baixe o CoreBi." })).toBeInViewport();
});

test("o celular oferece envio ao PC, cópia do link e download direto", async ({
  page,
  isMobile,
  context,
}) => {
  test.skip(!isMobile);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.addInitScript(() => Object.defineProperty(navigator, "share", { value: undefined }));
  await page.goto("/");
  const dialog = page.getByRole("dialog", { name: "O CoreBi é para o PC" });
  await page.locator("#abertura [data-download]").click();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("link", { name: /Baixar o instalador/ })).toHaveAttribute(
    "href",
    installer,
  );
  await dialog.getByRole("button", { name: /Enviar o link/ }).click();
  await expect(dialog.getByText("Link copiado")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/^https:\/\//);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("conteúdo acessível com movimento reduzido, de 320 a 1920 px", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  for (const width of [320, 360, 390, 440, 600, 720, 768, 840, 911, 1024, 1366, 1920]) {
    await page.setViewportSize({ width, height: width < 500 ? 640 : 920 });
    await checkWidth(page);
    await expect(page.locator("#abertura .cpu")).toHaveCSS("animation-name", "none");
    await expect(page.locator("#monitoramento .plot:visible")).toBeVisible();
    await expect(page.locator("#abertura .btn").first()).toBeInViewport();
  }
});

test.describe("sem JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("links, gráfico, ferramentas e perguntas disponíveis", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#abertura [data-download]")).toHaveAttribute("href", installer);
    await expect(page.locator("#monitoramento .plot:visible")).toHaveCount(1);
    await expect(page.locator(".scene:visible")).toHaveCount(4);
    await page.locator("#perguntas summary").first().click();
    await expect(page.locator("#perguntas details[open]")).toHaveCount(1);
  });
});

test("a primeira parada do teclado pula a navegação", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Pular para o conteúdo" })).toBeFocused();
});

test("o tema grafite persiste ao recarregar e pode ser revertido", async ({ page }) => {
  await page.goto("/");
  const theme = page.getByRole("button", { name: "Tema escuro" });
  await theme.click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(theme).toHaveAttribute("aria-pressed", "true");
  await theme.click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("o download considera o sistema, inclusive em janelas estreitas", async ({
  browser,
  baseURL,
}) => {
  for (const [platform, expectsNotice] of [
    ["Win32", false],
    ["MacIntel", true],
  ] as const) {
    const page = await browser.newPage({
      baseURL: baseURL ?? "http://127.0.0.1:4321",
      viewport: { width: 400, height: 800 },
      userAgent: platform,
    });
    await page.addInitScript((p) => {
      Object.defineProperty(navigator, "platform", { value: p });
      Object.defineProperty(navigator, "userAgentData", { value: undefined });
    }, platform);
    await page.goto("/");
    const cancelled = await page.locator("#abertura [data-download]").evaluate((link) => {
      let prevented = false;
      link.addEventListener(
        "click",
        (event) => {
          prevented = event.defaultPrevented;
          event.preventDefault();
        },
        { once: true },
      );
      (link as HTMLAnchorElement).click();
      return prevented;
    });
    expect(cancelled).toBe(expectsNotice);
    await expect(page.locator("#m-windows")).toBeVisible({ visible: expectsNotice });
    await page.close();
  }
});

test("página 404", async ({ page }) => {
  const response = await page.goto("/nao-existe");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Essa página não existe.");
});

test("capturas de tela para revisão", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  for (const id of ["abertura", ...sections]) {
    await page.locator("#" + id).evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
    if (id === "jogos")
      await page.locator("#jogos img").evaluate((img) => (img as HTMLImageElement).decode());
    await info.attach(id, { body: await page.screenshot(), contentType: "image/png" });
  }
});
