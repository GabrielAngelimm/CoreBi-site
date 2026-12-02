/**
 * Gera public/og.png, a imagem das prévias de link (WhatsApp, Discord, X), a partir da própria
 * abertura do site: o mostrador, o ícone e o título, parados, numa tela de 1200 × 630.
 * Rode depois do build: `npm run og`. Usa o Chromium do Playwright (PLAYWRIGHT_CHROMIUM_PATH
 * aponta para outro, se precisar).
 */
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { chromium } from "@playwright/test";

const dist = join(process.cwd(), "dist");
const types = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
};

const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined,
});
const page = await browser.newPage({
  viewport: { width: 1200, height: 630 },
  deviceScaleFactor: 1,
});
await page.emulateMedia({ reducedMotion: "reduce" });

// o site sai direto do dist/, sem servidor: cada pedido vira a leitura do arquivo
await page.route("http://og.local/**", async (route) => {
  const path = new URL(route.request().url()).pathname;
  const file = normalize(join(dist, path === "/" ? "index.html" : path));
  if (!file.startsWith(dist)) return route.abort();
  try {
    const body = await readFile(file);
    await route.fulfill({ body, contentType: types[extname(file)] ?? "application/octet-stream" });
  } catch {
    await route.fulfill({ status: 404, body: "" });
  }
});

await page.goto("http://og.local/", { waitUntil: "networkidle" });
// só a abertura: sem cabeçalho e sem botões, o título no meio do mostrador
await page.addStyleTag({
  content: `
    .header, .skip, main > section:not(#abertura), footer { display: none !important; }
    .hero { min-height: 630px !important; padding: 0 0 8px !important; }
    .hero::after { display: none; }
    .hero .actions, .hero [data-meta] { display: none !important; }
    .hero .lead { max-width: 30em; }
  `,
});
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(600);
await page.screenshot({ path: join(process.cwd(), "public", "og.png") });
await browser.close();
console.log("public/og.png pronto");
