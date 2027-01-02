import { ATELIER } from '../../sim/furniture/index.ts';
import { add, apply, type Mat3, rotX, rotZ, scale, sub, unit, type Vec3 } from '../residents/poses/vectors.ts';
import { type Color, hex, lit } from '../webgl/color.ts';
import { MeshBuilder, type MeshPart } from '../webgl/Mesh.ts';
import { GLOW_PARTS, needleDrop, partGlow } from './atelierMachines.ts';

// A forma do que se mexe no ateliê, para os dois modos de desenho. O resto da máquina, da tesoura (o carretel) e do traje é gravado na arte.
//
// A régua de cada peça: x = direita, y = altura, z = para o vidro, a partir do eixo em que ela gira. Nas listas, o ponto já sai em profundidade.

const COLORS = {
  steel: hex('#c9ced3'), gold: hex('#e0b352'), cream: hex('#efe6d2'), red: hex('#c4161f'), dark: hex('#2a2b30'), glow: hex('#ff2a2a'),
};
/** A cor das luzes apagadas, em relação à acesa. */
const OFF = 0.16;

const STILL: Mat3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

/** As luzes do traje, a partir do chão embaixo do meio dele: de que parte são e por onde passam. Ficam rentes ao pano de `costume`, em rooms.glsl. */
export const LIGHT_LINES: readonly { part: number; points: readonly Vec3[] }[] = [
  ...[-1, 1].flatMap((side) => [
    { part: 0, points: [[side * 3, 8.4, 10], [side * 7, 9.2, 11], [side * 10.6, 8.4, 9]] as Vec3[] },
    { part: 1, points: [[side * 6.8, 14, 5.4], [side * 6, 27, 5.8], [side * 5.4, 40, 6]] as Vec3[] },
    { part: 2, points: [[side * 1.5, 45, 7.6], [side * 7.5, 49, 7], [side * 7.5, 57, 6.7], [side * 3.6, 61, 7.4]] as Vec3[] },
    { part: 3, points: [[side * 11.6, 61, 5], [side * 14.4, 52, 4.6], [side * 16.8, 43, 4.4]] as Vec3[] },
  ]),
  { part: 4, points: [[-7.4, 80, 8.6], [-3.6, 79.4, 11.2], [0, 79.2, 11.9], [3.6, 79.4, 11.2], [7.4, 80, 8.6]] },
];

/** Onde cada peça está agora: um giro em volta do eixo dela, o lugar na sala e a luz. */
export interface Placed { part: MeshPart; at: { x: number; y: number; depth: number }; turn: Mat3; light: number }

export class AtelierShapes extends MeshBuilder {
  readonly halves: [MeshPart, MeshPart];
  readonly needle: MeshPart;
  readonly lever: MeshPart;
  readonly wheel: MeshPart;
  readonly lights: MeshPart[];

  constructor() {
    super(3);
    this.halves = [1, -1].map((side) => this.part(() => this.addHalf(side))) as [MeshPart, MeshPart];
    this.needle = this.part(() => {
      this.rod([0, 0, 0], [0, 9, 0], 0.5, 0.95, COLORS.steel);
      this.rod([0, 9, 0], [0, 52, 0], 2, 2, COLORS.steel);
      this.box([0, 11, 1], [3, 3, 2.6], COLORS.steel);
    });
    // A alavanca que puxa o fio: sobe quando a agulha desce
    this.lever = this.part(() => {
      this.box([0, 0, 1.6], [1.5, 4.5, 1.6], COLORS.steel);
      this.rod([0, 4, 1.5], [0, 4, 5], 1.6, 1.6, COLORS.steel);
    });
    this.wheel = this.part(() => this.addWheel());
    this.lights = Array.from({ length: GLOW_PARTS }, (_, index) => this.part(() => {
      for (const { part, points } of LIGHT_LINES) if (part === index) {
        points.slice(1).forEach((to, i) => this.rod(points[i]!, to, 0.95, 0.95, COLORS.glow, 5, true));
      }
    }));
  }

  /** O lugar de cada peça neste instante, a partir do meio da sala. É a mesma conta nos dois modos de desenho. */
  placed({ gape, stitches, glow }: { gape: number; stitches: number; glow: number }): { scissors: Placed[]; machine: Placed[]; lights: Placed[] } {
    const { scissors, needle, wheel, machine, costumes: { tech } } = ATELIER;
    const drop = needleDrop(stitches);
    const top = machine.plate + 2 + needle.travel;
    return {
      scissors: this.halves.map((part, i) => ({ part, at: scissors, turn: rotZ((i ? -1 : 1) * gape * scissors.gape), light: 1 })),
      machine: [
        { part: this.needle, at: { x: needle.x, y: top - drop, depth: needle.depth }, turn: STILL, light: 1 },
        { part: this.lever, at: { x: needle.x - 12, y: 112 + drop * 0.9, depth: machine.depth - 37 }, turn: STILL, light: 1 },
        { part: this.wheel, at: wheel, turn: rotX(stitches * Math.PI * 2), light: 1 },
      ],
      lights: this.lights.map((part, i) => ({ part, at: { ...tech, y: 0 }, turn: STILL, light: OFF + (1 - OFF) * partGlow(glow, i) })),
    };
  }

  /** Um ponto com a luz já na cor: vem de cima, do vidro e um pouco da direita. `plain`: tem luz própria. */
  private put(point: Vec3, [nx, ny, nz]: Vec3, color: Color, plain = false): number {
    const light = 0.56 + 0.34 * Math.max(0, ny) + 0.3 * Math.max(0, nz) + 0.12 * Math.max(0, nx) - 0.14 * Math.max(0, -ny);
    return this.vertex([point[0], point[1], -point[2]], plain ? color : lit(color, light));
  }

  /** Um bastão de `a` a `b`, com esta grossura em cada ponta. */
  private rod(a: Vec3, b: Vec3, ra: number, rb: number, color: Color, sides = 8, plain = false): void {
    const way = unit(sub(b, a));
    const pole: Vec3 = Math.abs(way[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0];
    const u = unit(cross(way, pole));
    const v = cross(way, u);
    const first = this.vertexCount;
    for (let i = 0; i <= sides; i++) {
      const angle = (i / sides) * Math.PI * 2;
      const normal = add(scale(u, Math.cos(angle)), scale(v, Math.sin(angle)));
      this.put(add(a, scale(normal, ra)), normal, color, plain);
      this.put(add(b, scale(normal, rb)), normal, color, plain);
    }
    for (let i = 0; i < sides; i++) this.quad(first + i * 2, first + i * 2 + 1, first + i * 2 + 3, first + i * 2 + 2);
    for (const [at, radius, out] of [[a, ra, -1], [b, rb, 1]] as const) {
      const middle = this.put(at, scale(way, out), color, plain);
      const ring = Array.from({ length: sides + 1 }, (_, i) => {
        const angle = (i / sides) * Math.PI * 2;
        return this.put(add(at, scale(add(scale(u, Math.cos(angle)), scale(v, Math.sin(angle))), radius)), scale(way, out), color, plain);
      });
      for (let i = 0; i < sides; i++) this.triangle(middle, ring[i]!, ring[i + 1]!);
    }
  }

  private box(middle: Vec3, half: Vec3, color: Color): void {
    for (const axis of [0, 1, 2]) for (const side of [-1, 1]) {
      const [p, q] = [(axis + 1) % 3, (axis + 2) % 3] as [number, number];
      const normal: Vec3 = [0, 0, 0];
      normal[axis] = side;
      const corners = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([a, b]) => {
        const point: Vec3 = [...middle];
        point[axis]! += side * half[axis]!;
        point[p]! += a * half[p]!;
        point[q]! += b * half[q]!;
        return this.put(point, normal, color);
      }) as [number, number, number, number];
      this.quad(...corners);
    }
  }

  /** Metade da tesoura, fechada: a lâmina à esquerda e, do outro lado do parafuso, a haste e a argola. `side`: 1 = a argola é a de cima. */
  private addHalf(side: number): void {
    const { blade, handle, ring } = ATELIER.scissors;
    const { steel, gold } = COLORS;
    const z = side * 1.1;
    // A argola de cima é a da lâmina de baixo: as duas metades se cruzam no parafuso
    const outline = ([[7, 0], [7, -side * 4.6], [-blade * 0.5, -side * 4.2], [-blade, -side * 0.4], [-blade, 0]] as const);
    const faces = [1, -1].map((front) => outline.map(([x, y]) => this.put([x, y, z + front * 0.9], [0, 0, front], steel)));
    for (const face of faces) for (let i = 1; i < outline.length - 1; i++) this.triangle(face[0]!, face[i]!, face[i + 1]!);
    outline.forEach(([x, y], i) => {
      const [nx, ny] = outline[(i + 1) % outline.length]!;
      const normal = unit([y - ny, nx - x, 0]);
      const up: Vec3 = normal[1] * -side < 0 ? scale(normal, -1) : normal;
      const edge = ([[x, y, 0.9], [nx, ny, 0.9], [nx, ny, -0.9], [x, y, -0.9]] as const).map(([a, b, c]) => this.put([a, b, z + c], up, steel));
      this.quad(...(edge as [number, number, number, number]));
    });
    const middle: Vec3 = [Math.sqrt(handle ** 2 - ring ** 2), side * ring, 0];
    this.rod([2, side * 0.5, z], [middle[0] - ring * 0.85, middle[1] * 0.8, 0], 2.4, 1.9, gold);
    for (let i = 0; i < 14; i++) {
      const on = (k: number): Vec3 => add(middle, [Math.cos((k / 14) * Math.PI * 2) * ring, Math.sin((k / 14) * Math.PI * 2) * ring, 0]);
      this.rod(on(i), on(i + 1), 1.7, 1.7, gold, 6);
    }
    // O parafuso
    if (side > 0) this.rod([0, 0, 0], [0, 0, 4.4], 3.2, 2.6, gold, 10);
  }

  /** O volante, com o eixo ao longo de x. As ranhuras da beirada é que mostram o giro a quem olha de frente. */
  private addWheel(): void {
    const { radius, halfThick } = ATELIER.wheel;
    const { cream, dark, red } = COLORS;
    const teeth = 14;
    for (let i = 0; i < teeth; i++) {
      const [from, to] = [(i / teeth) * Math.PI * 2, ((i + 1) / teeth) * Math.PI * 2];
      const color = i === 0 ? red : i % 2 ? dark : cream;
      const at = (angle: number, x: number, r = radius): Vec3 => [x, Math.sin(angle) * r, Math.cos(angle) * r];
      const normal = at((from + to) / 2, 0, 1);
      this.quad(...([at(from, -halfThick), at(from, halfThick), at(to, halfThick), at(to, -halfThick)]
        .map((point) => this.put(point, normal, color)) as [number, number, number, number]));
      for (const side of [-1, 1]) {
        this.triangle(...([[side * halfThick * 1.3, 0, 0], at(from, side * halfThick), at(to, side * halfThick)] as Vec3[])
          .map((point) => this.put(point, [side, 0, 0], cream)) as [number, number, number]);
      }
    }
  }
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

/** Um ponto da malha (x, altura e profundidade), já no lugar. */
export function onPlace({ at, turn }: Pick<Placed, 'at' | 'turn'>, x: number, y: number, depth: number): { x: number; y: number; depth: number } {
  const [px, py, pz] = apply(turn, [x, y, -depth]);
  return { x: at.x + px, y: at.y + py, depth: at.depth - pz };
}
/** O giro em nove números, coluna por coluna, como o shader o recebe. */
export const columns = (turn: Mat3): number[] => [0, 1, 2].flatMap((column) => turn.map((row) => row[column]!));
