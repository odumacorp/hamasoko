/** Draws simple product pictures so the demo needs no downloaded photos. */
type Shape = string;
const r = (x: number, y: number, w: number, h: number, fill: string, rx = 6): Shape => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"/>`;
const c = (cx: number, cy: number, radius: number, fill: string): Shape => `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="${fill}"/>`;
const l = (d: string, stroke: string, width = 8): Shape => `<path d="${d}" stroke="${stroke}" stroke-width="${width}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
const p = (d: string, fill: string): Shape => `<path d="${d}" fill="${fill}"/>`;

const WOOD = "#9C6B3F", DARK = "#3A3F45", STEEL = "#C9D1D6", WHITE = "#F4F6F7", LEAF = "#3E8E5A", CLAY = "#C0704A";

const KINDS: Record<string, (m: string, a: string) => Shape[]> = {
  sofa: (m, a) => [r(70, 160, 260, 90, m, 24), r(50, 210, 300, 70, m, 20), r(40, 190, 46, 100, a, 18), r(314, 190, 46, 100, a, 18), r(95, 215, 100, 36, a, 10), r(205, 215, 100, 36, a, 10), r(70, 288, 18, 22, DARK, 3), r(312, 288, 18, 22, DARK, 3)],
  armchair: (m, a) => [r(120, 130, 160, 130, m, 30), r(100, 220, 200, 60, m, 18), r(86, 195, 44, 95, a, 18), r(270, 195, 44, 95, a, 18), r(135, 225, 130, 34, a, 10), r(115, 290, 16, 28, WOOD, 3), r(269, 290, 16, 28, WOOD, 3)],
  bed: (m, a) => [r(55, 120, 30, 180, WOOD), r(70, 220, 280, 55, a, 10), r(70, 200, 280, 32, WHITE, 10), r(90, 178, 80, 30, WHITE, 14), r(180, 198, 170, 40, m, 8), r(70, 272, 280, 20, WOOD), r(80, 290, 16, 30, WOOD), r(325, 290, 16, 30, WOOD)],
  mattress: (m, a) => [r(60, 170, 280, 100, m, 24), r(60, 215, 280, 12, a, 4), c(110, 195, 5, a), c(170, 195, 5, a), c(230, 195, 5, a), c(290, 195, 5, a), c(140, 248, 5, a), c(200, 248, 5, a), c(260, 248, 5, a)],
  fridge: (m) => [r(130, 60, 140, 270, m, 14), r(130, 150, 140, 5, "#8d99a0", 0), r(145, 100, 10, 36, DARK), r(145, 172, 10, 60, DARK), r(140, 328, 20, 12, DARK), r(240, 328, 20, 12, DARK)],
  table: (m, a) => [r(50, 180, 300, 28, m, 10), r(75, 208, 20, 110, a), r(305, 208, 20, 110, a), r(120, 208, 14, 80, a), r(266, 208, 14, 80, a), c(160, 165, 15, "#D9534F"), r(215, 140, 26, 40, "#6FA8C9")],
  chair: (m, a) => [r(140, 90, 20, 230, a), r(140, 100, 100, 18, m), r(140, 135, 100, 18, m), r(140, 205, 130, 22, m), r(250, 225, 18, 95, a), r(175, 225, 14, 70, a)],
  desk: (m, a) => [r(55, 165, 290, 22, m), r(70, 187, 16, 130, a), r(240, 187, 95, 110, m), r(255, 200, 65, 26, a), r(255, 236, 65, 26, a), r(110, 105, 90, 60, DARK), r(145, 160, 20, 8, DARK)],
  wardrobe: (m, a) => [r(100, 50, 200, 280, m, 8), r(197, 55, 6, 270, a, 0), r(180, 170, 8, 40, DARK), r(212, 170, 8, 40, DARK), r(110, 328, 22, 16, a), r(268, 328, 22, 16, a)],
  shelf: (m, a) => [r(100, 60, 14, 270, a), r(286, 60, 14, 270, a), ...[60, 140, 220, 300].map((y) => r(100, y, 200, 14, m)), r(125, 90, 18, 50, "#D9534F", 2), r(146, 98, 18, 42, "#4A7FB5", 2), r(167, 86, 18, 54, "#E5A23B", 2), r(200, 180, 60, 40, CLAY), c(150, 200, 20, LEAF)],
  cooker: (m) => [r(80, 200, 240, 80, m, 14), c(145, 200, 38, DARK), c(255, 200, 38, DARK), c(145, 196, 16, "#6b737a"), c(255, 196, 16, "#6b737a"), c(150, 250, 12, WHITE), c(250, 250, 12, WHITE), r(95, 280, 20, 18, DARK), r(285, 280, 20, 18, DARK)],
  gas: (m) => [r(150, 120, 100, 190, m, 40), r(172, 92, 56, 34, DARK, 6), r(188, 76, 24, 20, STEEL), r(150, 190, 100, 26, WHITE, 0), r(160, 305, 80, 16, DARK)],
  microwave: (m, a) => [r(60, 140, 280, 170, m, 16), r(80, 160, 180, 130, DARK, 10), r(278, 165, 45, 28, a), c(300, 225, 12, DARK), c(300, 265, 12, DARK), r(250, 175, 6, 100, STEEL)],
  pots: (m, a) => [r(70, 200, 130, 90, m, 14), r(65, 190, 140, 18, a), c(135, 182, 12, DARK), r(220, 230, 110, 60, STEEL, 12), r(215, 220, 120, 16, a), r(328, 240, 40, 10, DARK)],
  kettle: (m) => [p("M140 150 h110 l15 150 h-140z", m), p("M250 170 q55 0 35 70 l-25 8", DARK), r(160, 128, 70, 24, DARK), p("M142 170 l-38 -22 l12 50z", m), r(120, 300, 155, 18, DARK)],
  washer: (m, a) => [r(100, 80, 200, 240, m, 16), r(100, 80, 200, 45, a, 14), c(200, 215, 66, DARK), c(200, 215, 48, "#8FB9CF"), c(135, 102, 10, WHITE), r(220, 94, 62, 16, WHITE)],
  fan: (m) => [c(200, 140, 80, STEEL), c(200, 140, 68, WHITE), p("M200 140 q-20 -80 30 -55 q10 30 -30 55 q80 -10 50 40 q-30 15 -50 -40 q-45 70 -65 20 q5 -35 65 -20z", m), c(200, 140, 14, DARK), r(194, 215, 12, 90, DARK), r(145, 300, 110, 20, m, 10)],
  tv: (m) => [r(50, 90, 300, 180, DARK, 12), r(62, 102, 276, 156, m, 6), p("M62 258 l90 -80 l55 45 l45 -35 l86 70z", "#ffffff55"), c(290, 140, 22, "#F6C667"), r(185, 270, 30, 30, DARK), r(130, 298, 140, 14, DARK)],
  speaker: (m) => [r(130, 70, 140, 260, m, 16), c(200, 135, 34, DARK), c(200, 135, 14, STEEL), c(200, 245, 56, DARK), c(200, 245, 24, STEEL)],
  laptop: (m) => [r(100, 120, 200, 140, DARK, 10), r(112, 132, 176, 116, m, 4), p("M70 262 h260 l22 36 h-304z", STEEL), r(170, 268, 60, 10, "#9aa4ab")],
  lamp: (m, a) => [p("M150 80 h100 l35 100 h-170z", m), r(195, 178, 10, 130, a), r(140, 305, 120, 18, a, 9), c(200, 190, 12, "#F6C667")],
  mirror: (m) => [r(120, 55, 160, 280, m, 80), r(136, 71, 128, 248, "#CFE6EF", 64), l("M160 150 l60 -50 M160 200 l90 -75", "#ffffff", 10)],
  carpet: (m, a) => [p("M80 180 h240 l50 140 h-340z", m), p("M115 200 h170 l30 95 h-230z", a), p("M160 220 h80 l15 52 h-110z", m)],
  curtain: (m, a) => [r(60, 60, 280, 12, DARK), p("M75 70 h100 q-30 130 -5 260 h-95z", m), p("M225 70 h100 v260 h-95 q25 -130 -5 -260z", m), l("M105 80 v240 M295 80 v240", a, 10)],
  plant: (m) => [p("M160 240 h80 l-12 85 h-56z", m), r(150, 228, 100, 20, m), p("M200 232 q-90 -30 -70 -110 q70 10 70 110z", LEAF), p("M200 232 q90 -45 65 -120 q-70 20 -65 120z", "#5BAA73"), p("M200 232 q-35 -100 0 -170 q40 75 0 170z", "#2F7548")],
  cot: (m, a) => [r(80, 130, 20, 190, m), r(300, 130, 20, 190, m), r(80, 160, 240, 14, m), r(80, 260, 240, 20, m), ...[125, 155, 185, 215, 245, 275].map((x) => r(x, 170, 8, 95, a, 2)), r(100, 232, 200, 30, WHITE)],
  stroller: (m) => [p("M120 190 q0 -90 100 -90 v90z", m), p("M120 190 h170 q-10 60 -85 60 t-85 -60z", m), l("M220 190 l75 -85 h30 M150 245 l95 60 M250 245 l-95 60", DARK), c(150, 310, 24, DARK), c(260, 310, 24, DARK)],
  toys: (m, a) => [r(80, 230, 80, 80, m), r(165, 230, 80, 80, a), r(122, 148, 80, 80, "#E5A23B"), c(290, 275, 40, "#4A7FB5"), p("M295 120 l35 70 h-70z", "#D9534F")],
  books: (m, a) => [r(90, 270, 220, 40, m), r(105, 232, 200, 36, a), r(85, 196, 210, 34, "#E5A23B"), r(110, 160, 180, 34, "#4A7FB5"), r(120, 168, 8, 18, WHITE, 1), r(100, 282, 10, 18, WHITE, 1)],
  bicycle: (m) => [l("M120 265 l55 -95 h85 l30 95 M175 170 l35 95 l50 -95 M210 265 h-90", m, 10), c(120, 265, 52, "none"), l("M120 213 a52 52 0 1 0 0.1 0", DARK, 10), l("M290 213 a52 52 0 1 0 0.1 0", DARK, 10), l("M165 150 h30 M260 170 l-8 -35 h28", DARK, 9)],
  grill: (m) => [p("M100 150 h200 q-10 80 -100 80 t-100 -80z", m), r(95, 140, 210, 14, DARK), l("M150 215 l-30 105 M250 215 l30 105 M135 280 h130", DARK), l("M165 118 q-15 -25 5 -50 M215 118 q-15 -25 5 -50", "#a8b3b8", 6)],
  ladder: (m) => [l("M150 70 l-45 260 M250 70 l45 260", m, 16), ...[115, 165, 215, 265].map((y, i) => l(`M${142 - i * 8} ${y} h${116 + i * 16}`, m, 12))],
  tent: (m, a) => [p("M200 100 l150 200 h-300z", m), p("M200 100 l45 200 h-90z", a), l("M200 100 v-22", DARK, 6), r(40, 298, 320, 10, WOOD)],
};

const PALETTE: [string, string][] = [["#2F8F86", "#1F6B64"], ["#D9694C", "#B04E34"], ["#5C6FB1", "#41518A"], ["#B98A4E", "#8C6433"], ["#7A8B6F", "#586750"], ["#8E6C9E", "#6C4F7C"], ["#546A7B", "#3B4D5B"]];
const WALLS = ["#F1EBE1", "#E7EEF0", "#F4E9E4", "#E9EFE4", "#EEEAF3", "#F6F1DE"];
const FLOORS = ["#CBB79B", "#B9C3C4", "#C9AFA2", "#B7BFA9"];

export const KIND_NAMES = Object.keys(KINDS);

/** One picture of a thing. `shot` changes the room, the zoom and the side. */
export function itemSvg(kind: string, seed: number, shot: number): string {
  const [main, accent] = PALETTE[seed % PALETTE.length];
  const light = ["fridge", "washer", "microwave", "cooker"].includes(kind) && seed % 3 !== 0;
  const draw = (KINDS[kind] ?? KINDS.shelf)(light ? STEEL : main, light ? "#9AA9B1" : accent).join("");
  const wall = WALLS[(seed + shot) % WALLS.length];
  const floor = FLOORS[(seed + shot * 2) % FLOORS.length];
  const zoom = [1, 1, 1.5, 0.82, 1.25, 0.95, 1.8, 0.75, 1.1, 1.35][shot % 10];
  const flip = shot % 4 === 1 || shot % 4 === 3 ? -1 : 1;
  const dx = [0, 12, -30, 20, 25, -18, 10, 0, -24, 30][shot % 10];
  const window = shot % 3 === 0 ? r(40 + ((seed * 13) % 200), 35, 90, 80, "#ffffffaa", 6) : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="900" viewBox="0 0 400 400">
<rect width="400" height="400" fill="${wall}"/>${window}<rect y="285" width="400" height="115" fill="${floor}"/>
<ellipse cx="200" cy="318" rx="150" ry="18" fill="#00000018"/>
<g transform="translate(${200 + dx} 215) scale(${zoom * flip} ${zoom}) translate(-200 -215)">${draw}</g></svg>`;
}
