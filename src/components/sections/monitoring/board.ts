/**
 * A placa-mãe em 3D, desenhada à mão em SVG. Cada peça é um sólido simples (caixa, prisma ou
 * cilindro) medido em milímetros na placa, e a câmera é uma vista axonométrica: sem
 * perspectiva, então as faces de mesma orientação ficam paralelas e cada detalhe de uma face
 * (pinos, aletas, chips) é desenhado em 2D nas medidas dela e levado para o lugar por uma matriz.
 *
 * A placa é a mesma ATX (244 × 305 mm) das rodadas de antes: o painel traseiro à esquerda, em
 * cima, x para a direita e y para baixo, como vista de frente num gabinete deitado. A altura z
 * sobe da placa. As medidas das peças estão em `pieces`.
 */

export type Point = readonly [number, number];

/** A câmera: o giro da placa (graus, em torno do eixo vertical) e a inclinação (90 é de cima). */
export interface View {
  turn: number;
  tilt: number;
  /** unidades do desenho por milímetro */
  scale: number;
  /** a folga em volta da placa, em unidades do desenho: em cima, à direita, embaixo, à esquerda */
  pad: readonly [number, number, number, number];
}

const round = (v: number) => {
  const r = Math.round(v * 100) / 100;
  return r === 0 ? 0 : r;
};
const pair = ([x, y]: Point) => `${round(x)},${round(y)}`;
const list = (pts: readonly Point[]) => pts.map(pair).join(" ");
const matrix = (a: number, b: number, c: number, d: number, e: number, f: number) =>
  `matrix(${[a, b, c, d, e, f].map((v) => round(v * 1000) / 1000).join(" ")})`;

function lens(view: View, ox: number, oy: number) {
  const rho = (view.turn * Math.PI) / 180;
  const el = (view.tilt * Math.PI) / 180;
  const cr = Math.cos(rho);
  const sr = Math.sin(rho);
  const c = Math.sin(el);
  const k = Math.cos(el);
  const S = view.scale;
  return {
    /** onde cai na tela o ponto (x, y, z) da placa */
    at: (x: number, y: number, z = 0): Point => [
      ox + S * (x * cr - y * sr),
      oy + S * ((x * sr + y * cr) * c - z * k),
    ],
    /** o plano horizontal na altura z: o desenho dentro usa (x, y) em mm */
    plane: (z: number) => matrix(S * cr, S * sr * c, -S * sr, S * cr * c, ox, oy - S * z * k),
    /** a parede x = `at`: o desenho dentro usa (y, z) em mm */
    wallX: (at: number) =>
      matrix(-S * sr, S * cr * c, 0, -S * k, ox + S * at * cr, oy + S * at * sr * c),
    /** a parede y = `at`: o desenho dentro usa (x, z) em mm */
    wallY: (at: number) =>
      matrix(S * cr, S * sr * c, 0, -S * k, ox - S * at * sr, oy + S * at * cr * c),
    /** quanto a tela sobe para cada milímetro de altura */
    rise: S * k,
    /** a direção, no plano da placa, que aponta para quem olha */
    toward: [sr, cr] as Point,
    /** o raio horizontal, na tela, de um círculo de raio 1 mm deitado na placa */
    across: S,
    /** e o vertical: o círculo deitado vira uma elipse achatada por este tanto */
    flat: S * c,
  };
}

type Lens = ReturnType<typeof lens>;

/** Detalhes de uma face, desenhados nas medidas dela (mm). */
interface Marks {
  top?: string;
  /** a parede de cada lado: n (y menor), s (y maior), e (x maior), w (x menor) */
  n?: string;
  s?: string;
  e?: string;
  w?: string;
}

interface Box {
  kind: "box";
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  z0: number;
  z1: number;
  cls?: string;
  marks?: Marks;
}

interface Prism {
  kind: "prism";
  /** o contorno, no sentido horário da tela de cima (x para a direita, y para baixo) */
  pts: readonly Point[];
  z0: number;
  z1: number;
  cls?: string;
  marks?: Pick<Marks, "top">;
}

interface Cylinder {
  kind: "cyl";
  cx: number;
  cy: number;
  r: number;
  z0: number;
  z1: number;
  cls?: string;
  marks?: Pick<Marks, "top">;
}

type Solid = Box | Prism | Cylinder;

/** Uma peça: um ou mais sólidos que se movem e se acendem juntos. */
interface Piece {
  name: string;
  /**
   * O conjunto a que a peça pertence na placa, quando encosta em outra de propósito: o slot com as
   * travas e o pente, o soquete com a alavanca e o processador, o encaixe com o SSD
   */
  unit?: string;
  /** a leitura do CoreBi a que a peça pertence, se for uma das peças lidas */
  hook?: "cpu" | "memory" | "storage" | "gpu";
  solids: Solid[];
}

interface Bounds {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  z0: number;
  z1: number;
}

const bounds = (s: Solid): Bounds => {
  if (s.kind === "box") return s;
  if (s.kind === "cyl")
    return { x0: s.cx - s.r, y0: s.cy - s.r, x1: s.cx + s.r, y1: s.cy + s.r, z0: s.z0, z1: s.z1 };
  const xs = s.pts.map((p) => p[0]);
  const ys = s.pts.map((p) => p[1]);
  return {
    x0: Math.min(...xs),
    y0: Math.min(...ys),
    x1: Math.max(...xs),
    y1: Math.max(...ys),
    z0: s.z0,
    z1: s.z1,
  };
};

const union = (all: Bounds[]): Bounds => ({
  x0: Math.min(...all.map((b) => b.x0)),
  y0: Math.min(...all.map((b) => b.y0)),
  x1: Math.max(...all.map((b) => b.x1)),
  y1: Math.max(...all.map((b) => b.y1)),
  z0: Math.min(...all.map((b) => b.z0)),
  z1: Math.max(...all.map((b) => b.z1)),
});

/**
 * Quem vai atrás de quem. Se um plano vertical separa as duas peças, a que fica do lado de quem
 * olha vai na frente; se uma está em cima da outra, a de baixo vai antes. Sem nenhum dos dois,
 * elas não se cobrem e tanto faz.
 */
function behind(a: Bounds, b: Bounds, t: Point): boolean | null {
  const eps = 1e-6;
  const sepX = a.x1 <= b.x0 + eps ? -1 : b.x1 <= a.x0 + eps ? 1 : 0;
  const sepY = a.y1 <= b.y0 + eps ? -1 : b.y1 <= a.y0 + eps ? 1 : 0;
  if (!sepX && !sepY) return a.z0 !== b.z0 ? a.z0 < b.z0 : a.z1 <= b.z1;
  const votes: boolean[] = [];
  if (sepX && Math.abs(t[0]) > eps) votes.push(sepX * t[0] < 0);
  if (sepY && Math.abs(t[1]) > eps) votes.push(sepY * t[1] < 0);
  if (!votes.length || (votes.length === 2 && votes[0] !== votes[1])) return null;
  return votes[0] ?? null;
}

/** Ordena do fundo para a frente: as restrições de `behind` e, no empate, a profundidade. */
function paint<T>(items: T[], box: (item: T) => Bounds, t: Point): T[] {
  interface Node {
    item: T;
    depth: number;
    next: Node[];
    need: number;
  }
  const nodes: Node[] = items.map((item) => {
    const b = box(item);
    const depth = ((b.x0 + b.x1) / 2) * t[0] + ((b.y0 + b.y1) / 2) * t[1];
    return { item, depth, next: [], need: 0 };
  });
  const boxes = items.map(box);
  nodes.forEach((a, i) => {
    nodes.forEach((b, j) => {
      const [ba, bb] = [boxes[i], boxes[j]];
      if (j <= i || !ba || !bb) return;
      const r = behind(ba, bb, t);
      if (r === true) {
        a.next.push(b);
        b.need++;
      } else if (r === false) {
        b.next.push(a);
        a.need++;
      }
    });
  });
  const byDepth = (a: Node, b: Node) => a.depth - b.depth;
  const ready = nodes.filter((n) => !n.need);
  const order: Node[] = [];
  for (let n = ready.sort(byDepth).shift(); n; n = ready.sort(byDepth).shift()) {
    order.push(n);
    for (const m of n.next) if (!--m.need) ready.push(m);
  }
  // um ciclo não deve acontecer com estas peças; se acontecer, o resto vai por profundidade
  order.push(...nodes.filter((n) => !order.includes(n)).sort(byDepth));
  return order.map((n) => n.item);
}

type Side = "n" | "s" | "e" | "w";
const normals: Record<Side, Point> = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };

/** A classe de sombra de uma parede pela direção para onde ela olha. */
const shade = ([nx, ny]: Point) => (Math.abs(nx) >= Math.abs(ny) ? "wx" : "wy");

function drawBox(b: Box, L: Lens): string {
  const { at } = L;
  const cls = b.cls ? ` ${b.cls}` : "";
  let out = "";
  const walls: [Side, Point, Point][] = [
    ["n", [b.x0, b.y0], [b.x1, b.y0]],
    ["e", [b.x1, b.y0], [b.x1, b.y1]],
    ["s", [b.x1, b.y1], [b.x0, b.y1]],
    ["w", [b.x0, b.y1], [b.x0, b.y0]],
  ];
  let rim = "";
  for (const [side, p, q] of walls) {
    const nrm = normals[side];
    if (nrm[0] * L.toward[0] + nrm[1] * L.toward[1] <= 1e-6) continue;
    const [top0, top1] = [at(p[0], p[1], b.z1), at(q[0], q[1], b.z1)];
    const pts = [at(p[0], p[1], b.z0), at(q[0], q[1], b.z0), top1, top0];
    out += `<polygon class="${shade(nrm)}${cls}" points="${list(pts)}"/>`;
    rim += `M${pair(top0)}L${pair(top1)}`;
    const mark = b.marks?.[side];
    if (mark) {
      const m =
        side === "n"
          ? L.wallY(b.y0)
          : side === "s"
            ? L.wallY(b.y1)
            : side === "e"
              ? L.wallX(b.x1)
              : L.wallX(b.x0);
      out += `<g transform="${m}">${mark}</g>`;
    }
  }
  const top = [
    at(b.x0, b.y0, b.z1),
    at(b.x1, b.y0, b.z1),
    at(b.x1, b.y1, b.z1),
    at(b.x0, b.y1, b.z1),
  ];
  out += `<polygon class="t${cls}" points="${list(top)}"/>`;
  if (b.marks?.top) out += `<g transform="${L.plane(b.z1)}">${b.marks.top}</g>`;
  // a quina de cima das laterais que aparecem pega a luz
  if (rim) out += `<path class="rim${cls}" d="${rim}"/>`;
  return out;
}

function drawPrism(p: Prism, L: Lens): string {
  const { at } = L;
  const cls = p.cls ? ` ${p.cls}` : "";
  let out = "";
  let rim = "";
  p.pts.forEach((a, i) => {
    const b = p.pts[(i + 1) % p.pts.length] ?? a;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    // contorno no sentido horário (y para baixo): a normal de fora é (dy, -dx)
    const nrm: Point = [(b[1] - a[1]) / len, -(b[0] - a[0]) / len];
    if (nrm[0] * L.toward[0] + nrm[1] * L.toward[1] <= 1e-6) return;
    const [top0, top1] = [at(a[0], a[1], p.z1), at(b[0], b[1], p.z1)];
    const pts = [at(a[0], a[1], p.z0), at(b[0], b[1], p.z0), top1, top0];
    out += `<polygon class="${shade(nrm)}${cls}" points="${list(pts)}"/>`;
    rim += `M${pair(top0)}L${pair(top1)}`;
  });
  out += `<polygon class="t${cls}" points="${list(p.pts.map(([x, y]) => at(x, y, p.z1)))}"/>`;
  if (p.marks?.top) out += `<g transform="${L.plane(p.z1)}">${p.marks.top}</g>`;
  if (rim) out += `<path class="rim${cls}" d="${rim}"/>`;
  return out;
}

function drawCylinder(c: Cylinder, L: Lens): string {
  const cls = c.cls ? ` ${c.cls}` : "";
  const [bx, by] = L.at(c.cx, c.cy, c.z0);
  const [tx, ty] = L.at(c.cx, c.cy, c.z1);
  const rx = c.r * L.across;
  const ry = c.r * L.flat;
  const body =
    `M${round(bx - rx)} ${round(ty)} V${round(by)} ` +
    `A${round(rx)} ${round(ry)} 0 0 0 ${round(bx + rx)} ${round(by)} V${round(ty)} Z`;
  let out = `<path class="wx${cls}" d="${body}"/>`;
  out += `<ellipse class="t${cls}" cx="${round(tx)}" cy="${round(ty)}" rx="${round(rx)}" ry="${round(ry)}"/>`;
  if (c.marks?.top) out += `<g transform="${L.plane(c.z1)}">${c.marks.top}</g>`;
  out += `<path class="rim${cls}" d="M${round(tx - rx)} ${round(ty)}A${round(rx)} ${round(ry)} 0 0 0 ${round(tx + rx)} ${round(ty)}"/>`;
  return out;
}

const drawSolid = (s: Solid, L: Lens) =>
  s.kind === "box" ? drawBox(s, L) : s.kind === "prism" ? drawPrism(s, L) : drawCylinder(s, L);

/* ---------------------------------------------------------------------------------------------
 * As peças. Medidas em mm, do canto de cima à esquerda da placa.
 * ------------------------------------------------------------------------------------------- */

const box = (
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  z0: number,
  z1: number,
  extra: Partial<Pick<Box, "cls" | "marks">> = {},
): Box => ({ kind: "box", x0, y0, x1, y1, z0, z1, ...extra });

const cyl = (
  cx: number,
  cy: number,
  r: number,
  z0: number,
  z1: number,
  extra: Partial<Pick<Cylinder, "cls" | "marks">> = {},
): Cylinder => ({
  kind: "cyl",
  cx,
  cy,
  r,
  z0,
  z1,
  ...extra,
});

const range = (from: number, to: number, step: number) =>
  Array.from({ length: Math.floor((to - from) / step + 1e-9) + 1 }, (_, i) =>
    round(from + i * step),
  );

/** Um retângulo (x0, y0)-(x1, y1) como trecho de caminho. */
const rect = (x0: number, y0: number, x1: number, y1: number) =>
  `M${round(x0)} ${round(y0)}H${round(x1)}V${round(y1)}H${round(x0)}Z`;
/** Furos quadrados de lado `s` em volta de cada ponto. */
const holes = (pts: readonly Point[], s: number) =>
  pts.map(([x, y]) => rect(x - s / 2, y - s / 2, x + s / 2, y + s / 2)).join("");
/** Pinos redondos: um círculo de raio `r` em cada ponto, num caminho só. */
const dots = (pts: readonly Point[], r: number) =>
  pts
    .map(
      ([x, y]) =>
        `M${round(x - r)} ${round(y)}a${r} ${r} 0 1 0 ${round(2 * r)} 0a${r} ${r} 0 1 0 ${round(-2 * r)} 0`,
    )
    .join("");
const grid = (xs: number[], ys: readonly number[]) =>
  xs.flatMap((x) => ys.map((y): Point => [x, y]));
const path = (d: string, cls: string) => `<path class="${cls}" d="${d}"/>`;

/** Pentes de memória em A2 e B2, nos slots de 9,5 em 9,5 mm. */
const SLOTS = [159, 168.5, 178, 187.5];
const STICKS = [168.5, 187.5];

/** Os chips do SSD: controlador, cache e as duas memórias flash. */
const SSD_CHIPS = [
  [56, 133, 68, 145],
  [71, 133.5, 80, 144.5],
  [84, 131.5, 100, 146.5],
  [104, 131.5, 120, 146.5],
] as const;

// Trilhas no plano da placa. Cada feixe sai de um componente e segue em ângulos de 45°.
function traces(): string {
  const lines = range(0, 4, 1).map((i) => {
    const d = i * 2.4;
    return [
      `M122 ${64 + d}h${16 - i}l12 12h12`,
      `M${95 + d} 93v${10 + i}l-17 17v15`,
      `M190 ${66 + d}h${10 - i}l24 24v${12 - i}l9 9`,
      `M${195 + d} 127v${16 - i}l-16 16v8`,
      `M${94 + d} 225v${33 - i}l-14 14v14`,
      `M${167 + d} 265v${10 - i}l20 20h20`,
    ].join("");
  });
  return path(lines.join(""), "tracks");
}

// A placa de vídeo é vista por trás. Na chapa, os parafusos da GPU, o recorte
// de ventilação e duas aberturas na borda superior para as aletas do dissipador.
const gpuCover: Marks = {
  top:
    path("M1 164.5H240M7 169H185L192 176H234V194H7Z", "inset") +
    path(rect(12, 173, 92, 190) + rect(108, 173, 183, 190), "vent") +
    path(
      range(14, 181, 3)
        .filter((x) => x < 92 || x > 108)
        .map((x) => `M${x} 174V189`)
        .join(""),
      "blade",
    ),
  n:
    path("M5 8H227L236 17V106H14L5 97Z", "plate") +
    path(
      "M6 96H54L76 74M6 91H51L70 72M123 32L146 9M130 32L153 9M152 105L171 86V31L193 9",
      "inset",
    ) +
    path(
      range(0, 6, 1)
        .map((i) => `M180 ${32 + i * 10}l7 -7h40l-7 7Z`)
        .join(""),
      "vent",
    ) +
    path("M73 33H122V82H73Z", "bracket") +
    path(rect(84, 44, 111, 71), "vent") +
    path(holes(grid(range(88, 107, 4.75), [48, 54, 60, 66]), 2.3), "pad") +
    path(
      dots([...grid([77, 118], [37, 78]), [14, 17], [226, 98], [159, 98], [59, 17]], 2),
      "fastener",
    ),
  e:
    path("M164.5 6V109", "inset") +
    path(
      range(19, 96, 8)
        .map((z) => rect(170, z, 193, z + 4))
        .join(""),
      "vent",
    ),
};

const pieces: Piece[] = [
  // o painel traseiro, coberto pela capa de plástico (com o canto chanfrado embaixo)
  {
    name: "painel",
    solids: [
      {
        kind: "prism",
        pts: [
          [2, 4],
          [28, 4],
          [28, 140],
          [22, 152],
          [2, 152],
        ],
        z0: 0,
        z1: 36,
        marks: { top: path("M23.5 10V138L19 147M6 106L19 93M6 114L19 101M6 122L19 109", "line") },
      },
    ],
  },
  // VRM: os dois dissipadores, com as aletas em cima e nas laterais
  {
    name: "dissipador",
    solids: [
      box(66, 9, 140, 29, 0, 26, {
        marks: {
          top: path(
            range(70, 136, 4)
              .map((x) => `M${x} 12.5V25.5`)
              .join(""),
            "groove",
          ),
          n: path(
            range(70, 136, 4)
              .map((x) => `M${x} 4V23`)
              .join(""),
            "groove",
          ),
        },
      }),
    ],
  },
  {
    name: "dissipador",
    solids: [
      box(33, 20, 53, 116, 0, 28, {
        marks: {
          top: path(
            range(24, 112, 4)
              .map((y) => `M36.5 ${y}H49.5`)
              .join(""),
            "groove",
          ),
          e: path(
            range(24, 112, 4)
              .map((y) => `M${y} 4V25`)
              .join(""),
            "groove",
          ),
        },
      }),
    ],
  },
  ...[
    ...range(69, 129, 10).map((x) => [x, 33] as const),
    ...range(46, 96, 10).map((y) => [57, y] as const),
  ].map(([x, y]): Piece => ({
    name: "bobina",
    solids: [
      box(x, y, x + 6.8, y + 6.8, 0, 6, {
        marks: { top: path(rect(x + 1.9, y + 1.9, x + 4.9, y + 4.9), "line") },
      }),
    ],
  })),
  // força: 8 pinos do processador e 24 da placa, com as entradas viradas para cima
  {
    name: "eps",
    solids: [
      box(42, 3, 61, 13, 0, 12, {
        marks: { top: path(holes(grid(range(44.7, 57.3, 4.2), [5.9, 10.1]), 2.6), "pin") },
      }),
    ],
  },
  {
    name: "atx",
    solids: [
      box(229, 92, 239, 143.5, 0, 12, {
        marks: {
          top: path(
            holes(
              range(94.6, 140.8, 4.2).flatMap((y) => [231.9, 236.1].map((x): Point => [x, y])),
              2.6,
            ),
            "pin",
          ),
        },
      }),
      box(239, 113.5, 240.5, 121.5, 3, 11),
    ],
  },
  // conectores pequenos: a ventoinha do processador, o USB 3 da frente, o painel frontal e o áudio
  {
    name: "ventoinha",
    solids: [
      box(200, 18, 212, 22, 0, 6, {
        marks: {
          top: path(
            dots(
              range(201.7, 209.32, 2.54).map((x) => [x, 20]),
              0.5,
            ),
            "pin",
          ),
        },
      }),
    ],
  },
  {
    name: "usb",
    solids: [
      box(214, 104, 223, 129, 0, 8, {
        marks: {
          top: path(
            holes(
              range(107, 125, 2).flatMap((y) => [217.5, 219.5].map((x): Point => [x, y])),
              0.9,
            ),
            "pin",
          ),
        },
      }),
    ],
  },
  ...[
    ["painel-frontal", 205],
    ["audio", 16],
  ].map(([name, x0]): Piece => ({
    name: String(name),
    solids: [
      box(Number(x0), 292.5, Number(x0) + 13, 298, 0, 6, {
        marks: {
          top: path(
            dots(grid(range(Number(x0) + 1.42, Number(x0) + 11.58, 2.54), [294.1, 296.4]), 0.5),
            "pin",
          ),
        },
      }),
    ],
  })),
  // áudio: o codec e os capacitores
  { name: "codec", solids: [box(14, 220, 21, 227, 0, 1.2)] },
  ...(
    [
      [11, 244],
      [22, 244],
      [11, 256],
      [22, 256],
    ] as const
  ).map(([x, y]): Piece => ({
    name: "capacitor",
    solids: [
      cyl(x, y, 2.8, 0, 9, {
        marks: { top: path(`M${x - 1.4} ${y}H${x + 1.4}M${x} ${y - 1.4}V${y + 1.4}`, "line") },
      }),
    ],
  })),
  // o M.2 de baixo, sob o dissipador dele
  {
    name: "m2",
    solids: [
      box(52, 208, 136, 232, 0, 7, {
        marks: {
          top:
            path([214, 220, 226].map((y) => `M60 ${y}H128`).join(""), "groove") +
            path(
              dots(
                [
                  [56, 220],
                  [132, 220],
                ],
                1.6,
              ),
              "screw",
            ),
        },
      }),
    ],
  },
  // os slots PCIe de baixo: x16 (com a trava) e x1
  {
    name: "pcie",
    solids: [
      box(46, 241.55, 135, 249.05, 0, 11, {
        marks: { top: path(rect(47.5, 244.6, 57, 246) + rect(58.3, 244.6, 133.5, 246), "pin") },
      }),
      box(136, 240.3, 141, 250.3, 0, 12),
    ],
  },
  {
    name: "pcie",
    solids: [
      box(46, 261.85, 71, 269.35, 0, 11, {
        marks: { top: path(rect(47.5, 264.9, 57, 266.3) + rect(58.3, 264.9, 69.5, 266.3), "pin") },
      }),
    ],
  },
  // o chipset, sob o dissipador
  {
    name: "chipset",
    solids: [
      box(158, 240, 198, 280, 0, 9, {
        marks: {
          top: path(
            range(250, 270, 5)
              .map((y) => `M166 ${y}H190`)
              .join(""),
            "groove",
          ),
        },
      }),
    ],
  },
  // SATA na borda da frente: a entrada fica de lado, virada para fora da placa
  ...[238, 249, 260, 271].map((y): Piece => ({
    name: "sata",
    solids: [
      box(229, y, 240, y + 7, 0, 7, {
        marks: {
          e:
            path(`M${y + 1.2} 1.6H${y + 5.8}V5.4H${y + 1.2}Z`, "pin") +
            path(`M${y + 2.4} 3.5H${y + 4.6}`, "line"),
        },
      }),
    ],
  })),
  // a bateria da BIOS
  {
    name: "bateria",
    solids: [cyl(100, 285, 10, 0, 3.2, { marks: { top: path(dots([[100, 285]], 8.2), "line") } })],
  },
  // o soquete AM4 e a alavanca dele
  { name: "soquete", unit: "soquete", solids: [box(81, 51, 127, 97, 0, 4)] },
  {
    name: "alavanca",
    unit: "soquete",
    solids: [box(129.8, 52.4, 131.2, 96, 0.6, 2.2), box(129.8, 51, 134, 52.4, 0.6, 2.2)],
  },
  // os quatro slots de memória com as travas nas pontas
  ...SLOTS.flatMap((c): Piece[] => [
    {
      name: "slot",
      unit: `memoria-${c}`,
      solids: [
        box(c - 3, 10, c + 3, 148, 0, 7, {
          marks: { top: path(rect(c - 0.8, 11.5, c + 0.8, 146.5), "pin") },
        }),
      ],
    },
    { name: "trava", unit: `memoria-${c}`, solids: [box(c - 3.2, 6, c + 3.2, 10, 0, 9)] },
    { name: "trava", unit: `memoria-${c}`, solids: [box(c - 3.2, 148, c + 3.2, 152, 0, 9)] },
  ]),
  // o encaixe do SSD
  { name: "encaixe-m2", unit: "ssd", solids: [box(45.5, 127, 51.5, 151, 0, 4.5)] },

  /* --- as quatro peças que o CoreBi lê --- */

  // o processador: a base verde e a tampa de metal por cima
  {
    name: "processador",
    unit: "soquete",
    hook: "cpu",
    solids: [
      box(84, 54, 124, 94, 4, 5.2),
      box(85.5, 55.5, 122.5, 92.5, 5.2, 8.6, {
        marks: {
          top:
            path("M88 58H94L88 64Z", "pad") +
            '<use href="#chip-mark" transform="translate(116 86) rotate(180)"/>',
        },
      }),
    ],
  },
  // a memória: os dois pentes, com o dissipador de metal
  ...STICKS.map((c): Piece => ({
    name: "pente",
    unit: `memoria-${c}`,
    hook: "memory",
    solids: [
      box(c - 2.2, 12.3, c + 2.2, 145.7, 7, 38, {
        marks: {
          top: path(`M${c} 18V140`, "inset"),
          e:
            path("M12.3 34H145.7M18 12H54L63 21H95L104 12H140", "inset") +
            path(
              range(24, 126, 14)
                .map((y) => `M${y} 23l6 8h5l-6 -8Z`)
                .join(""),
              "recess",
            ),
        },
      }),
    ],
  })),
  // o SSD: a placa, os chips e o parafuso na ponta
  {
    name: "ssd",
    unit: "ssd",
    hook: "storage",
    solids: [
      box(51.5, 128, 131.5, 150, 3, 3.8),
      ...SSD_CHIPS.map(([x0, y0, x1, y1]) => box(x0, y0, x1, y1, 3.8, 5, { cls: "chip" })),
      cyl(131.5, 139, 2.2, 3.8, 5.2),
    ],
  },
  // a placa de vídeo no slot x16 de cima: o suporte, a capa e o conector de força em cima
  {
    name: "placa-de-video",
    hook: "gpu",
    solids: [
      box(-4, 159, -1.5, 201, 0, 118),
      box(0, 160, 241, 200, 3, 112, { marks: gpuCover }),
      box(196, 165.5, 215, 173, 112, 115, {
        marks: { top: path(holes(grid(range(199.2, 211.8, 4.2), [167.6, 170.9]), 2.2), "pin") },
      }),
    ],
  },
];

/** Furos de fixação, nos lugares de sempre de uma ATX. */
const HOLES = [
  [35, 9],
  [148, 9],
  [236, 9],
  [148, 152],
  [236, 152],
  [8, 297],
  [148, 297],
  [236, 297],
] as const;

/** Um conjunto na placa e o espaço que ele ocupa: nome, x0, y0, x1, y1 (mm). */
type Foot = [string, number, number, number, number];

/**
 * O espaço que cada conjunto ocupa na placa, medido nas próprias peças (e nos furos). Os testes
 * conferem que entre dois conjuntos sobram pelo menos 3 mm, como numa placa de verdade.
 */
function feet(): Foot[] {
  const units = new Map<string, { name: string; all: Bounds[] }>();
  pieces.forEach((p, i) => {
    const key = p.unit ?? `${p.name}-${i}`;
    const unit = units.get(key) ?? { name: p.unit ?? p.name, all: [] };
    unit.all.push(...p.solids.map(bounds));
    units.set(key, unit);
  });
  const out: Foot[] = [...units.values()].map(({ name, all }) => {
    const b = union(all);
    return [name, b.x0, b.y0, b.x1, b.y1];
  });
  for (const [x, y] of HOLES) out.push(["furo", x - 3.2, y - 3.2, x + 3.2, y + 3.2]);
  return out;
}

export interface Board {
  width: number;
  height: number;
  svg: string;
  /** quantas unidades do desenho a tela sobe por milímetro de altura (para as peças descerem) */
  rise: number;
  /** o deslocamento na tela de 1 mm em x na placa (para o SSD deslizar até o encaixe) */
  alongX: Point;
  feet: Foot[];
}

/** Monta a cena inteira: a placa e as peças, do fundo para a frente. */
export function buildBoard(view: View): Board {
  // primeiro sem deslocamento, para medir; depois com a placa encostada nas folgas
  const probe = lens(view, 0, 0);
  const corners: Point[] = [];
  const all = [
    { x0: 0, y0: 0, x1: 244, y1: 305, z0: -2.4, z1: 0 },
    ...pieces.flatMap((p) => p.solids.map(bounds)),
  ];
  for (const b of all)
    for (const x of [b.x0, b.x1])
      for (const y of [b.y0, b.y1]) for (const z of [b.z0, b.z1]) corners.push(probe.at(x, y, z));
  const xs = corners.map((p) => p[0]);
  const ys = corners.map((p) => p[1]);
  const [top, right, bottom, left] = view.pad;
  const ox = left - Math.min(...xs);
  const oy = top - Math.min(...ys);
  const width = Math.ceil(Math.max(...xs) - Math.min(...xs) + left + right);
  const height = Math.ceil(Math.max(...ys) - Math.min(...ys) + top + bottom);
  const L = lens(view, ox, oy);

  // a placa: a espessura (2,4 mm, um pouco mais grossa que a real para a borda aparecer) e o tampo
  let svg = drawBox(box(0, 0, 244, 305, -2.4, 0, { cls: "pcb" }), L);
  const ring = HOLES.map(([x, y]): Point => [x, y]);
  svg +=
    `<g transform="${L.plane(0)}">` +
    traces() +
    path(dots(grid([74, 134], [45, 104]), 2.8), "screw") +
    path(dots(grid([74, 134], [45, 104]), 1.35), "pin") +
    path(dots(ring, 3.2), "ring") +
    path(dots(ring, 1.6), "hole") +
    path("M3 205H40V302", "iso") +
    `</g>`;

  for (const piece of paint(pieces, (p) => union(p.solids.map(bounds)), L.toward)) {
    const inner = paint(piece.solids, bounds, L.toward)
      .map((s) => drawSolid(s, L))
      .join("");
    const lit = piece.hook ? ` data-piece="${piece.hook}" style="--c:var(--${piece.hook})"` : "";
    svg += `<g class="${piece.hook ? "piece lit" : "piece"}" data-part="${piece.name}"${lit}>${inner}</g>`;
  }

  const rho = (view.turn * Math.PI) / 180;
  const c = Math.sin((view.tilt * Math.PI) / 180);
  return {
    width,
    height,
    svg,
    rise: L.rise,
    alongX: [view.scale * Math.cos(rho), view.scale * Math.sin(rho) * c],
    feet: feet(),
  };
}
