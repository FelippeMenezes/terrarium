import { CIRCUIT } from '../../sim/furniture/index.ts';
import { add, type Mat3, mul, rotZ, scale, sub, unit, type Vec3 } from '../residents/poses/vectors.ts';
import { type Color, hex } from '../webgl/color.ts';
import type { MeshPart } from '../webgl/Mesh.ts';
import { type CircuitUnit, PIECES, ropeAt, SIDES, tirePlace } from './circuitMachines.ts';
import { type Placed, SolidBuilder } from './SolidBuilder.ts';

// A forma do que se mexe na sala de circuito, para os dois modos de desenho: a corda, em pedaços retos emendados, e o pneu. O resto é gravado na arte
// (`circuit`, em rooms.glsl).

const COLORS = { lace: hex('#f0b31c'), dark: hex('#c98a10'), tip: hex('#d3202a'), rubber: hex('#3a3b40'), lug: hex('#2c2d31'), stripe: hex('#d3202a') };
/** Lados do pneu, e quantos gomos tem a banda de rodagem. */
const [ROUND, LUGS] = [26, 18];

/** O giro que leva um bastão em pé, de 1 de altura, até ir de `a` a `b`. */
function along(a: Vec3, b: Vec3): Mat3 {
  const way = sub(b, a);
  const y = unit(way);
  // z continua o mais perto possível do vidro, para a luz da peça não girar com ela
  const z = unit(add([0, 0, 1], scale(y, -y[2])));
  const x: Vec3 = [y[1] * z[2] - y[2] * z[1], y[2] * z[0] - y[0] * z[2], y[0] * z[1] - y[1] * z[0]];
  return [0, 1, 2].map((row): Vec3 => [x[row]!, way[row]!, z[row]!]) as Mat3;
}

export class CircuitShapes extends SolidBuilder {
  readonly pieces: [MeshPart, MeshPart];
  readonly tip: MeshPart;
  readonly tire: MeshPart;

  constructor() {
    super();
    const { rope, tire } = CIRCUIT;
    // Um pedaço claro e um escuro, alternados: é a trama do cadarço
    this.pieces = [COLORS.lace, COLORS.dark].map((color) =>
      this.part(() => this.rod([0, -0.06, 0], [0, 1.06, 0], rope.radius, rope.radius, color, 7))) as [MeshPart, MeshPart];
    this.tip = this.part(() => this.rod([0, 0, 0], [0, 1, 0], rope.radius + 0.5, rope.radius + 0.5, COLORS.tip, 8));
    this.tire = this.part(() => this.addTire(tire.radius, tire.wide / 2, tire.hole));
  }

  /** O pneu, com o eixo em pé: o perfil dele, girado em volta do eixo, e os gomos da banda de rodagem. */
  private addTire(radius: number, half: number, hole: number): void {
    const inner = radius - 2.2;
    // Do vão da roda, por fora, até o vão de novo. Cada trecho tem a sua cor
    const profile: [r: number, y: number, color: Color][] = [
      [hole, -half + 3, COLORS.rubber], [hole + 1.6, -half + 0.6, COLORS.rubber], [radius - 8, -half, COLORS.stripe], [radius - 6.2, -half, COLORS.rubber],
      [inner, -half + 2.4, COLORS.rubber], [inner, half - 2.4, COLORS.rubber], [radius - 6.2, half, COLORS.stripe], [radius - 8, half, COLORS.rubber],
      [hole + 1.6, half - 0.6, COLORS.rubber], [hole, half - 3, COLORS.rubber], [radius - 9, half - 4, COLORS.lug], [radius - 9, -half + 4, COLORS.lug], [hole, -half + 3, COLORS.lug],
    ];
    const at = (r: number, y: number, i: number): Vec3 => [Math.cos((i / ROUND) * Math.PI * 2) * r, y, Math.sin((i / ROUND) * Math.PI * 2) * r];
    for (let k = 0; k + 1 < profile.length; k++) {
      const [[r0, y0, color], [r1, y1]] = [profile[k]!, profile[k + 1]!];
      const long = Math.hypot(r1 - r0, y1 - y0);
      const [out, up] = [(y1 - y0) / long, -(r1 - r0) / long];
      for (let i = 0; i < ROUND; i++) {
        const corner = (r: number, y: number, step: number) => {
          const [cx, , cz] = at(1, 0, step);
          return this.put(at(r, y, step), [cx * out, up, cz * out], color);
        };
        this.quad(corner(r0, y0, i), corner(r1, y1, i), corner(r1, y1, i + 1), corner(r0, y0, i + 1));
      }
    }
    for (let i = 0; i < LUGS; i++) for (const side of [-1, 1]) {
      // Os de um lado ficam no meio dos vãos do outro, como no pneu de trator
      const angle = ((i + (side > 0 ? 0.5 : 0)) / LUGS) * Math.PI * 2;
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      const middle: Vec3 = [cos * (radius - 1.6), side * half * 0.46, sin * (radius - 1.6)];
      this.rod(add(middle, [0, -side * half * 0.5, 0]), add(middle, [0, side * half * 0.42, 0]), 1.9, 2.3, COLORS.lug, 5);
    }
  }

  /** O lugar de cada peça neste instante, a partir do meio do módulo. É a mesma conta nos dois modos de desenho. */
  placed({ tire: part, held, cycle }: Pick<CircuitUnit, 'tire' | 'held' | 'cycle'>): { ropes: Placed[]; tire: Placed[] } {
    const { tire, rope } = CIRCUIT;
    const ropes = SIDES.flatMap((side): Placed[] => {
      const points = Array.from({ length: PIECES + 1 }, (_, i) => ropeAt(i / PIECES, side, cycle, held));
      const spaced = points.map(({ x, y, depth }): Vec3 => [x, y, -depth]);
      const piece = (mesh: MeshPart, a: Vec3, b: Vec3): Placed => ({ part: mesh, at: { x: a[0], y: a[1], depth: -a[2] }, turn: along(a, b), light: 1 });
      const start = spaced[0]!;
      const first = unit(sub(spaced[1]!, start));
      // A ponteira passa um pouco de cada lado da mão
      const tip = [-0.45, 0.55].map((part) => add(start, scale(first, rope.tip * part))) as [Vec3, Vec3];
      tip[0][1] = Math.max(rope.radius, tip[0][1]);
      return [...spaced.slice(1).map((point, i) => piece(this.pieces[i % 2]!, spaced[i]!, point)), piece(this.tip, ...tip)];
    });
    const { x, y, angle } = tirePlace(part);
    return { ropes, tire: [{ part: this.tire, at: { x: tire.x + x, y, depth: tire.depth }, turn: mul(rotZ(-angle), STILL_TIRE), light: 1 }] };
  }
}
/** Um tiquinho virado, para um gomo não ficar bem de frente. */
const STILL_TIRE: Mat3 = [[Math.cos(0.2), 0, Math.sin(0.2)], [0, 1, 0], [-Math.sin(0.2), 0, Math.cos(0.2)]];
