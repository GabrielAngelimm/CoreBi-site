/** Dados fixos do site. Tudo que aparece em mais de um lugar mora aqui. */
const repo = "https://github.com/GabrielAngelimm/CoreBi";

export const site = {
  name: "CoreBi",
  title: "CoreBi · Monitore, teste e cuide do PC",
  description:
    "Sensores ao vivo, saúde dos discos, ficha técnica, overlay de FPS, teste de carga e instalação de apps e drivers. Para Windows, grátis e de código aberto.",
  locale: "pt-BR",
  themeColor: "#0E1214",
  /** Para quem manda o link do celular para o PC (o aviso de quem não está no Windows). */
  shareText: "CoreBi: monitore, teste e cuide do PC num app só. Para Windows, grátis.",
  systems: "Windows 10 e 11",
  repo: { owner: "GabrielAngelimm", name: "CoreBi", url: repo },
  links: {
    code: repo,
    releases: `${repo}/releases`,
    issues: `${repo}/issues`,
    privacy: `${repo}/blob/main/docs/PRIVACY.md`,
    license: `${repo}/blob/main/LICENSE`,
    site: "https://github.com/GabrielAngelimm/CoreBi-site",
  },
} as const;

/**
 * As seções da página, na ordem em que aparecem. A folha de seções do celular mostra todas;
 * o menu do computador junta as que têm o mesmo `group` num item só.
 */
export interface SiteSection {
  readonly id: string;
  readonly label: string;
  readonly hint: string;
  readonly group?: string;
}

export const sections: readonly SiteSection[] = [
  { id: "sobre", label: "Sobre", hint: "Um app no lugar de seis" },
  { id: "monitoramento", label: "Sensores", hint: "Cada peça ao vivo", group: "Monitoramento" },
  { id: "discos", label: "Saúde do SSD", hint: "Antes que ele falhe", group: "Monitoramento" },
  { id: "rede", label: "Rede", hint: "O culpado do lag", group: "Monitoramento" },
  { id: "jogos", label: "Overlay de FPS", hint: "Por cima do jogo", group: "Jogos" },
  { id: "benchmark", label: "Benchmark", hint: "Quanto o upgrade rendeu", group: "Jogos" },
  { id: "teste", label: "Teste de carga", hint: "Leve o PC até o limite", group: "Ferramentas" },
  { id: "drivers", label: "Drivers", hint: "Backup de todos os drivers", group: "Ferramentas" },
  { id: "apps", label: "Apps", hint: "Tudo de uma vez, depois de formatar", group: "Ferramentas" },
  { id: "instalar", label: "Instalar", hint: "Do download ao app aberto" },
  { id: "perguntas", label: "Perguntas", hint: "As dúvidas mais comuns" },
];

/** Um item do menu do topo. `sections` são as seções que acendem este item ao rolar. */
export interface NavItem {
  readonly label: string;
  readonly href: `#${string}`;
  readonly sections: readonly string[];
}

export const nav: readonly NavItem[] = sections.reduce<NavItem[]>((items, s) => {
  const last = items.at(-1);
  if (s.group && last?.label === s.group) {
    items[items.length - 1] = { ...last, sections: [...last.sections, s.id] };
  } else {
    items.push({ label: s.group ?? s.label, href: `#${s.id}`, sections: [s.id] });
  }
  return items;
}, []);

export interface LinkItem {
  readonly label: string;
  readonly href: string;
  readonly external?: boolean;
}

/** As colunas do rodapé. */
export const footerColumns: readonly { title: string; links: readonly LinkItem[] }[] = [
  {
    title: "O app",
    links: [
      { label: "Monitoramento", href: "#monitoramento" },
      { label: "Jogos", href: "#jogos" },
      { label: "Ferramentas", href: "#teste" },
      { label: "Instalar", href: "#instalar" },
    ],
  },
  {
    title: "Projeto",
    links: [
      { label: "Código", href: site.links.code, external: true },
      { label: "Versões", href: site.links.releases, external: true },
      { label: "Reportar um problema", href: site.links.issues, external: true },
    ],
  },
  {
    title: "Termos",
    links: [
      { label: "Privacidade", href: site.links.privacy, external: true },
      { label: "Licença MIT", href: site.links.license, external: true },
    ],
  },
];
