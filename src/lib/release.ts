import { site } from "@/config/site";

/** A versão publicada do app, como o site precisa dela. */
export interface Release {
  readonly version: string;
  readonly pageUrl: string;
  readonly publishedAt: string;
  readonly installer: {
    readonly name: string;
    readonly url: string;
    readonly sizeBytes: number;
    readonly sha256: string | null;
  };
}

/** Usada quando o GitHub não responde no build. Atualize junto com cada release. */
const fallback: Release = {
  version: "1.0.0",
  pageUrl: `${site.links.releases}/tag/v1.0.0`,
  publishedAt: "2026-11-23T21:38:51Z",
  installer: {
    name: "CoreBi-1.0.0-win-x64-setup.exe",
    url: `${site.links.releases}/download/v1.0.0/CoreBi-1.0.0-win-x64-setup.exe`,
    sizeBytes: 57_966_303,
    sha256: "226ea7e8d04b7491afab46c69453e4e2d5019d367d6172a9a1c7d2d928136228",
  },
};

/**
 * Releases de pior caso, para testar o layout com dados ruins mas plausíveis. Só no build e só
 * quando pedido: `RELEASE_FIXTURE=pior npm run build` (versão e nome longos, instalador grande)
 * ou `RELEASE_FIXTURE=sem-hash npm run build` (o GitHub sem o SHA256 do arquivo).
 */
const fixtures: Readonly<Record<string, Release>> = {
  pior: {
    version: "10.12.3-beta.2",
    pageUrl: `${site.links.releases}/tag/v10.12.3-beta.2`,
    publishedAt: "2026-11-23T21:38:51Z",
    installer: {
      name: "CoreBi-10.12.3-beta.2-win-x64-setup.exe",
      url: `${site.links.releases}/download/v10.12.3-beta.2/CoreBi-10.12.3-beta.2-win-x64-setup.exe`,
      sizeBytes: 1_288_490_189,
      sha256: "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08",
    },
  },
  "sem-hash": { ...fallback, installer: { ...fallback.installer, sha256: null } },
};

interface GitHubAsset {
  name: string;
  size: number;
  browser_download_url: string;
  digest?: string | null;
}

interface GitHubRelease {
  tag_name: string;
  html_url: string;
  published_at: string;
  assets: GitHubAsset[];
}

const installerPattern = /-win-x64-setup\.exe$/i;

function parse(data: GitHubRelease): Release | null {
  const asset = data.assets.find((a) => installerPattern.test(a.name));
  if (!asset) return null;
  const sha256 = asset.digest?.startsWith("sha256:") ? asset.digest.slice(7) : null;
  return {
    version: data.tag_name.replace(/^v/, ""),
    pageUrl: data.html_url,
    publishedAt: data.published_at,
    installer: {
      name: asset.name,
      url: asset.browser_download_url,
      sizeBytes: asset.size,
      sha256,
    },
  };
}

let cached: Promise<Release> | undefined;

/**
 * Lê a última release do CoreBi no momento do build.
 * Uma release nova do app dispara um novo deploy (deploy hook da Vercel), então o site nunca fica para trás.
 */
export function getLatestRelease(): Promise<Release> {
  const fixture = fixtures[process.env["RELEASE_FIXTURE"] ?? ""];
  if (fixture) return Promise.resolve(fixture);
  cached ??= (async () => {
    const { owner, name } = site.repo;
    const url = `https://api.github.com/repos/${owner}/${name}/releases/latest`;
    const ask = (token?: string) =>
      fetch(url, {
        headers: {
          Accept: "application/vnd.github+json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        signal: AbortSignal.timeout(8000),
      });
    try {
      const token = process.env["GITHUB_TOKEN"];
      let res = await ask(token);
      // o token é opcional: vencido ou revogado, a release é pública e dá para ler sem ele
      if (token && res.status === 401) {
        console.warn("[release] o GitHub recusou o GITHUB_TOKEN; lendo a release sem ele");
        res = await ask();
      }
      if (!res.ok) throw new Error(`GitHub respondeu ${res.status}`);
      return parse((await res.json()) as GitHubRelease) ?? fallback;
    } catch (error) {
      // a reserva é um caminho previsto, não uma falha do build: basta o motivo, sem a pilha
      const reason = error instanceof Error ? error.message : String(error);
      console.warn(`[release] usando a versão de reserva ${fallback.version}: ${reason}`);
      return fallback;
    }
  })();
  return cached;
}
