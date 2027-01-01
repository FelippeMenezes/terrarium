import type { WeaponId } from '../../sim/residents/weapons.ts';

// A forma de cada arma, como uma lista de peças simples, na régua de sim/residents/weapons.ts (centímetros, a partir da mão). É a única
// descrição: a ferramenta de arte a transforma em fórmulas para pintar as armas paradas da fábrica (tools/bake/weapon-glsl.mjs). Quando os Reds
// forem usá-las, o modelo na mão deles sai da mesma lista.

type Point = readonly [x: number, y: number, z?: number];
export type WeaponMaterial = 'wood' | 'gunmetal' | 'steel' | 'black' | 'red' | 'copper' | 'shell' | 'glow' | 'string';
export type WeaponPiece = { material: WeaponMaterial } & (
  /** Caixa de quinas macias. `half`: metade de cada lado; `tilt`: giro, em radianos, que ergue a ponta da frente. */
  | { kind: 'box'; at: Point; half: readonly [number, number, number]; tilt?: number }
  /** Bastão de pontas redondas. `end`: o raio na outra ponta, se for diferente. */
  | { kind: 'rod'; from: Point; to: Point; radius: number; end?: number }
  /** Disco, com furo ou não, de lado (eixo z) ou em volta do cano (eixo x). `half`: metade da grossura. */
  | { kind: 'disc'; at: Point; radius: number; half: number; axis: 'x' | 'z'; hole?: number }
);

/** Um fio dobrado, trecho por trecho. Mais fino que isto, a malha da sala o quebraria. */
const THIN = 0.17;
const bent = (material: WeaponMaterial, radius: number, ...points: Point[]): WeaponPiece[] =>
  points.slice(1).map((to, i) => ({ kind: 'rod', material, from: points[i]!, to, radius }));
/** O mesmo, em cima e embaixo. */
const limbs = (...points: [number, number][]): WeaponPiece[] => [1, -1].flatMap((side) => bent('wood', 0.2, ...points.map(([x, y]): Point => [x, y * side])));

export const WEAPON_SHAPES: Record<WeaponId | 'arrow', readonly WeaponPiece[]> = {
  /** Um mexedor de café de madeira curvado, com corda de fio dental e linha vermelha onde se segura. */
  bow: [
    ...limbs([0, 0.3], [-0.1, 1.3], [-0.45, 2.3], [-1.05, 3.2], [-0.9, 3.45]),
    { kind: 'rod', material: 'red', from: [0, -0.5], to: [0, 0.5], radius: 0.28 },
    { kind: 'rod', material: 'string', from: [-1.05, -3.2], to: [-1.05, 3.2], radius: THIN },
  ],
  /** Um palito de dente, com ponta de grampo e penas de fita. */
  arrow: [
    { kind: 'rod', material: 'wood', from: [0.1, 0], to: [4.3, 0], radius: THIN },
    { kind: 'rod', material: 'steel', from: [4.3, 0], to: [4.85, 0], radius: 0.3, end: 0.06 },
    { kind: 'box', material: 'red', at: [0.65, 0], half: [0.45, 0.36, 0.08] },
    { kind: 'box', material: 'red', at: [0.65, 0], half: [0.45, 0.08, 0.36] },
  ],
  /** As duas metades de um pregador, a mola, um fósforo como munição, um elástico e um gatilho de clipe. */
  pegRifle: [
    { kind: 'box', material: 'wood', at: [1.05, 0.66], half: [3.55, 0.28, 0.35] },
    { kind: 'box', material: 'wood', at: [-0.25, 0.02], half: [2.2, 0.27, 0.35], tilt: 0.2 },
    { kind: 'disc', material: 'steel', at: [1.4, 0.42], radius: 0.5, half: 0.5, axis: 'z', hole: 0.24 },
    { kind: 'rod', material: 'wood', from: [1.5, 1.09], to: [4.5, 1.09], radius: THIN },
    { kind: 'rod', material: 'red', from: [4.55, 1.09], to: [4.75, 1.09], radius: 0.25 },
    { kind: 'box', material: 'red', at: [3.6, 0.77], half: [0.2, 0.53, 0.48] },
    ...bent('steel', THIN, [0.5, 0], [0.8, -0.5], [1.4, -0.3]),
  ],
  /** Espingarda de repetição, como uma de verdade: coronha de madeira e cano duplo de aço escuro. */
  shotgun: [
    { kind: 'rod', material: 'gunmetal', from: [0.9, 0.6], to: [4.4, 0.6], radius: 0.18 },
    { kind: 'rod', material: 'gunmetal', from: [0.9, 0.22], to: [3.7, 0.22], radius: 0.18 },
    { kind: 'box', material: 'wood', at: [1.85, 0.2], half: [0.7, 0.26, 0.28] },
    { kind: 'box', material: 'gunmetal', at: [0.45, 0.42], half: [0.85, 0.36, 0.25] },
    { kind: 'box', material: 'wood', at: [-1.25, 0], half: [1.1, 0.3, 0.23], tilt: 0.24 },
    { kind: 'box', material: 'black', at: [-2.2, -0.25], half: [0.13, 0.42, 0.25], tilt: 0.24 },
    ...bent('steel', THIN, [0.2, 0], [0.4, -0.3], [0.85, 0]),
  ],
  /** Pistola semiautomática: ferrolho de aço escuro e cabo de madeira. */
  pistol: [
    { kind: 'box', material: 'gunmetal', at: [0.58, 0.62], half: [1, 0.25, 0.21] },
    { kind: 'rod', material: 'steel', from: [1.3, 0.62], to: [1.45, 0.62], radius: 0.15 },
    { kind: 'box', material: 'black', at: [0.45, 0.32], half: [0.8, 0.13, 0.18] },
    { kind: 'box', material: 'wood', at: [-0.12, -0.12], half: [0.27, 0.5, 0.22], tilt: -0.2 },
    ...bent('black', THIN, [0.3, 0.1], [0.55, -0.18], [0.95, 0.2]),
  ],
  /** Pistola de laser: corpo branco, anéis vermelhos e um LED na ponta. */
  laserPistol: [
    { kind: 'rod', material: 'shell', from: [-0.4, 0.55], to: [1, 0.55], radius: 0.35, end: 0.27 },
    { kind: 'disc', material: 'red', at: [0.95, 0.55], radius: 0.42, half: 0.09, axis: 'x' },
    { kind: 'disc', material: 'red', at: [1.3, 0.55], radius: 0.34, half: 0.08, axis: 'x' },
    { kind: 'rod', material: 'glow', from: [1.1, 0.55], to: [1.65, 0.55], radius: 0.2 },
    { kind: 'box', material: 'red', at: [-0.1, 0.98], half: [0.45, 0.16, 0.08], tilt: -0.2 },
    { kind: 'box', material: 'black', at: [-0.12, -0.1], half: [0.26, 0.5, 0.21], tilt: -0.2 },
    ...bent('black', THIN, [0.25, 0.15], [0.45, -0.15], [0.8, 0.25]),
  ],
  /** Rifle de plasma: bobinas de fio de cobre em volta do cano, uma pilha de relógio em cima e um LED na boca. */
  plasmaRifle: [
    { kind: 'box', material: 'shell', at: [0.5, 0.5], half: [1.6, 0.38, 0.32] },
    { kind: 'box', material: 'glow', at: [0.75, 0.52], half: [0.95, 0.09, 0.35] },
    { kind: 'disc', material: 'steel', at: [0, 0.95], radius: 0.4, half: 0.18, axis: 'z' },
    { kind: 'rod', material: 'gunmetal', from: [2, 0.5], to: [4.1, 0.5], radius: 0.2 },
    ...[2.5, 2.95, 3.4, 3.85].map((x): WeaponPiece => ({ kind: 'disc', material: 'copper', at: [x, 0.5], radius: 0.4, half: 0.12, axis: 'x' })),
    { kind: 'rod', material: 'glow', from: [4.1, 0.5], to: [4.35, 0.5], radius: 0.25 },
    { kind: 'box', material: 'black', at: [-0.1, -0.1], half: [0.26, 0.5, 0.22], tilt: -0.2 },
    { kind: 'box', material: 'black', at: [1.55, -0.05], half: [0.2, 0.42, 0.22] },
    { kind: 'box', material: 'black', at: [-1.7, 0.45], half: [0.75, 0.17, 0.18] },
    { kind: 'box', material: 'shell', at: [-2.4, 0.2], half: [0.17, 0.55, 0.26] },
  ],
};

/** A caixa em que a forma cabe. */
export function boundsOf(pieces: readonly WeaponPiece[]): { min: [number, number, number]; max: [number, number, number] } {
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  const cover = ([x, y, z = 0]: Point, [rx, ry, rz]: readonly [number, number, number]) => {
    [x - rx, y - ry, z - rz].forEach((v, i) => { min[i] = Math.min(min[i]!, v); });
    [x + rx, y + ry, z + rz].forEach((v, i) => { max[i] = Math.max(max[i]!, v); });
  };
  for (const piece of pieces) {
    if (piece.kind === 'box') {
      const [c, s] = [Math.cos(piece.tilt ?? 0), Math.abs(Math.sin(piece.tilt ?? 0))];
      const [x, y, z] = piece.half;
      cover(piece.at, [x * c + y * s, x * s + y * c, z]);
    } else if (piece.kind === 'rod') {
      const { from, to, radius, end = radius } = piece;
      cover(from, [radius, radius, radius]);
      cover(to, [end, end, end]);
    } else {
      const { at, radius: r, half, axis } = piece;
      cover(at, axis === 'x' ? [half, r, r] : [r, r, half]);
    }
  }
  return { min, max };
}
