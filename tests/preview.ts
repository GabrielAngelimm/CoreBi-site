import { preview } from "astro";

/** O próprio processo dos testes controla o servidor e o encerra mesmo em caso de falha. */
export default async function startPreview() {
  const server = await preview({ server: { host: "127.0.0.1", port: 4321 } });
  process.env["COREBI_PREVIEW_URL"] = "http://127.0.0.1:" + server.port;
  return async () => {
    await server.stop();
  };
}
