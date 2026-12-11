const repo = "https://github.com/GabrielAngelimm/CoreBi";

export const site = {
  name: "CoreBi",
  title: "CoreBi · Monitoramento e testes de hardware para Windows",
  description:
    "Monitore temperaturas, veja o FPS nos jogos, teste a estabilidade do PC e instale apps e drivers. Grátis, sem conta e de código aberto para Windows 10 e 11.",
  locale: "pt-BR",
  themeColor: "#ffffff",
  repo: { owner: "GabrielAngelimm", name: "CoreBi", url: repo },
  links: {
    code: repo,
    releases: repo + "/releases",
    issues: repo + "/issues",
    privacy: repo + "/blob/main/docs/PRIVACY.md",
    features: repo + "/blob/main/docs/FEATURES.md",
    license: repo + "/blob/main/LICENSE",
    site: "https://github.com/GabrielAngelimm/CoreBi-site",
  },
} as const;
export const nav = [
  { label: "Monitoramento", id: "monitoramento" },
  { label: "Jogos", id: "jogos" },
  { label: "Ferramentas", id: "ferramentas" },
  { label: "Instalação", id: "instalar" },
  { label: "Dúvidas", id: "perguntas" },
] as const;
export const footerLinks = [
  { label: "GitHub", href: site.links.code },
  { label: "Versões", href: site.links.releases },
  { label: "Privacidade", href: site.links.privacy },
  { label: "Reportar um problema", href: site.links.issues },
  { label: "Licença MIT", href: site.links.license },
];
