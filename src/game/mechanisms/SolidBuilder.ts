import { add, apply, type Mat3, scale, sub, unit, type Vec3 } from '../residents/poses/vectors.ts';
import { type Color, lit } from '../webgl/color.ts';
import { MeshBuilder, type MeshPart } from '../webgl/Mesh.ts';

// Peças sólidas feitas por código: bastões e caixas, com a luz já na cor. É a base do que se mexe no ateliê, na academia, no estande de tiro, na sala de cardio e na de circuito, nos dois modos de desenho.
//
// A régua de cada peça: x = direita, y = altura, z = para o vidro, a partir do eixo em que ela gira. Nas listas, o ponto já sai em profundidade.

/** Sem giro nenhum. */
export const STILL: Mat3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

/** Onde cada peça está agora: um giro em volta do eixo dela, o lugar na sala e a luz. */
export interface Placed { part: MeshPart; at: { x: number; y: number; depth: number }; turn: Mat3; light: number }

export class SolidBuilder extends MeshBuilder {
  constructor() {
    super(3);
  }

  /** Um ponto com a luz já na cor: vem de cima, do vidro e um pouco da direita. `plain`: tem luz própria. */
  protected put(point: Vec3, [nx, ny, nz]: Vec3, color: Color, plain = false): number {
    const light = 0.56 + 0.34 * Math.max(0, ny) + 0.3 * Math.max(0, nz) + 0.12 * Math.max(0, nx) - 0.14 * Math.max(0, -ny);
    return this.vertex([point[0], point[1], -point[2]], plain ? color : lit(color, light));
  }

  /** Um bastão de `a` a `b`, com esta grossura em cada ponta. */
  protected rod(a: Vec3, b: Vec3, ra: number, rb: number, color: Color, sides = 8, plain = false): void {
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

  protected box(middle: Vec3, half: Vec3, color: Color): void {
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
