export const tools = [
  {
    id: "teste",
    icon: "activity",
    title: "Teste de carga",
    text: "Coloque CPU, GPU e memória sob carga e defina uma temperatura de corte. Veja como a refrigeração muda o resultado na simulação.",
  },
  {
    id: "benchmark",
    icon: "gauge",
    title: "Benchmark",
    text: "Compare o desempenho antes e depois de um upgrade. O histórico guarda os resultados de CPU, GPU, ray tracing, memória e disco.",
  },
  {
    id: "drivers",
    icon: "board",
    title: "Drivers e inicialização",
    text: "Confira versões, faça backup e restaure drivers. Escolha também quais programas abrem junto com o Windows.",
  },
  {
    id: "apps",
    icon: "bag",
    title: "Instalação de apps",
    text: "Formatou o PC? Escolha entre 73 apps e instale o pacote pelo winget. Experimente montar uma seleção aqui.",
  },
] as const;
export const benchmarks = [
  { title: "Antes", points: 3240 },
  { title: "Depois", points: 3650 },
] as const;
