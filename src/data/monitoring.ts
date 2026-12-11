// Uma mesma sessão de exemplo em todas as telas. Cada amostra representa um segundo.
const cpu = [
  42, 43, 42, 47, 46, 47, 44, 45, 44, 46, 53, 51, 56, 57, 54, 55, 51, 52, 49, 53, 52, 48, 49, 50,
  53, 54, 60, 59, 64, 66, 65, 69, 61, 64, 62, 68, 70, 67, 65, 62, 64, 57, 54, 57, 53, 54, 49, 52,
  57, 55, 57, 59, 58, 63, 60, 64, 63, 65, 62, 64, 62,
];
const gpu = [
  34, 36, 36, 37, 36, 36, 39, 38, 38, 37, 39, 42, 43, 41, 42, 44, 42, 43, 42, 41, 40, 43, 43, 40,
  42, 46, 47, 50, 48, 51, 50, 51, 50, 47, 49, 52, 51, 53, 56, 54, 55, 51, 50, 49, 47, 49, 46, 45,
  45, 41, 42, 45, 46, 45, 47, 49, 48, 52, 51, 50, 48,
];
export const metrics = [
  { title: "Temperatura", unit: "°C", max: 80, min: 20, cpu, gpu },
  {
    title: "Carga",
    unit: "%",
    max: 100,
    min: 0,
    cpu: cpu.map((t, i) => Math.round((t - 40) * 2.5 + 12 + Math.cos(i * 3) * 8)),
    gpu: gpu.map((t, i) => Math.round((t - 32) * 3.4 + 6 + Math.sin(i * 2) * 7)),
  },
  {
    title: "Consumo",
    unit: "W",
    max: 160,
    min: 0,
    cpu: cpu.map((t, i) => Math.round((t - 35) * 1.9 + 10 + Math.sin(i * 2) * 5)),
    gpu: gpu.map((t, i) => Math.round((t - 32) * 5 + 18 + Math.cos(i * 2) * 9)),
  },
];
export const readings = [
  {
    icon: "memory",
    label: "Memória",
    value: "12,8",
    unit: "/ 32 GB",
    color: "var(--ram)",
    line: [
      29, 29, 28, 27, 27, 28, 24, 23, 20, 22, 22, 24, 22, 24, 21, 19, 19, 19, 15, 12, 16, 15, 17,
      14, 14, 12, 12, 10, 12, 13,
    ],
  },
  {
    icon: "storage",
    label: "Saúde do SSD",
    value: "97",
    unit: "%",
    color: "var(--disk)",
    line: [
      10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10,
      10, 10, 10, 10, 10, 10, 10,
    ],
  },
  {
    icon: "net",
    label: "Latência",
    value: "12",
    unit: "ms",
    color: "var(--net)",
    line: [
      27, 23, 26, 20, 25, 19, 24, 25, 26, 24, 25, 22, 23, 22, 5, 18, 26, 25, 26, 22, 27, 24, 26, 22,
      20, 27, 24, 24, 22, 25,
    ],
  },
] as const;
