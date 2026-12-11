import { chromium } from "@playwright/test";
import { preview } from "astro";

// Após o build, renderiza a abertura com as mesmas imagens, fontes e cores do site.
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined,
});
try {
  const server = await preview({ server: { host: "127.0.0.1", port: 4340 } });
  try {
    const page = await browser.newPage({
      viewport: { width: 1200, height: 630 },
      reducedMotion: "reduce",
    });
    await page.goto("http://127.0.0.1:" + server.port);
    await page.addStyleTag({
      content: `
    section:not(.hero),footer,header,.actions,.meta,.hero p{display:none!important}
    .hero .copy{height:630px;width:100%;justify-content:center;padding-block:0;gap:36px}
    .hero h1{font-size:74px;line-height:1.03}
    .copy .brand{font-size:36px;gap:10px}
    .copy .brand .logo{width:54px}
    .caption-og{font-size:24px;letter-spacing:-.025em;color:var(--muted)}
    .hero .cpu{top:28%}
    .hero .ram{top:75%;left:85%}
    .hero .fan{top:76%;left:14%}
 `,
    });
    await page.evaluate(async () => {
      const copy = document.querySelector(".hero .copy");
      copy.prepend(document.querySelector(".bar .brand").cloneNode(true));
      const text = document.createElement("div");
      text.className = "caption-og";
      text.textContent = document.title.split(" · ").at(-1);
      copy.append(text);
      await document.fonts.ready;
    });
    await page.screenshot({ path: "public/corebi.jpg", type: "jpeg", quality: 94 });
  } finally {
    await server.stop();
  }
} finally {
  await browser.close();
}
