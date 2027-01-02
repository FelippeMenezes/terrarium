import { GYM } from '../../sim/furniture/index.ts';
import { type Mat3, rotY, type Vec3 } from '../residents/poses/vectors.ts';
import { WORK_YAW } from '../residents/poses/workYaw.ts';
import { type Color, hex } from '../webgl/color.ts';
import type { MeshPart } from '../webgl/Mesh.ts';
import { weightsLift } from './gymMachines.ts';
import { type Placed, SolidBuilder, STILL } from './SolidBuilder.ts';

// A forma do que se mexe na academia, para os dois modos de desenho: a barra com as tampinhas, os elásticos, o pegador, o barbante e as
// borrachas. Os lápis, a torre e o resto são gravados na arte (`gym`, em rooms.glsl).

const COLORS = {
  steel: hex('#b4bac0'), red: hex('#d3202a'), gold: hex('#e3b23c'), white: hex('#eceae4'), band: hex('#c98a4a'), match: hex('#e5c890'), string: hex('#efe6d0'),
  rubber: hex('#d2544a'), blue: hex('#3c5f9c'),
};
/** Esta peça, feita com 1 de altura, esticada até ficar com `tall`. */
const stretched = (tall: number): Mat3 => [[1, 0, 0], [0, tall, 0], [0, 0, 1]];
/** O pegador fica atravessado na frente de quem puxa. */
const FACING = rotY(WORK_YAW.pull);

export class GymShapes extends SolidBuilder {
  readonly bar: MeshPart;
  readonly elastic: MeshPart;
  readonly handle: MeshPart;
  readonly string: MeshPart;
  readonly eraser: MeshPart;
  readonly pin: MeshPart;

  constructor() {
    super();
    const { bar, handle, weights } = GYM;
    this.bar = this.part(() => {
      const { steel, red, gold, white } = COLORS;
      // O prego: a cabeça em uma ponta e, na outra, a ponta
      this.rod([-bar.half, 0, 0], [bar.half - 7, 0, 0], bar.radius, bar.radius, steel);
      this.rod([bar.half - 7, 0, 0], [bar.half + 1, 0, 0], bar.radius, 0.3, steel);
      this.rod([-bar.half - 1.6, 0, 0], [-bar.half, 0, 0], 4.4, 4.4, steel, 10);
      for (const side of [-1, 1]) {
        bar.cap.at.forEach((at, i) => this.addCap(side * at, side, [red, gold, white][i]!));
        // As argolas de elástico, que seguram as tampinhas
        this.rod([side * 54.4, 0, 0], [side * 56, 0, 0], 3.6, 3.6, red, 8);
      }
    });
    this.elastic = this.part(() => this.rod([0, 0, 0], [0, 1, 0], 0.9, 0.9, COLORS.band, 5));
    this.handle = this.part(() => {
      this.rod([-handle.half, 0, 0], [handle.half - 5, 0, 0], 1.5, 1.5, COLORS.match, 4);
      this.rod([handle.half - 6, 0, 0], [handle.half, 0, 0], 2.3, 1.7, COLORS.red, 7);
      this.rod([-1.4, 0, 0], [1.4, 0, 0], 2.2, 2.2, COLORS.string, 7);
    });
    this.string = this.part(() => this.rod([0, 0, 0], [0, 1, 0], 0.75, 0.75, COLORS.string, 5));
    // A borracha de duas cores: dois terços vermelha, para lápis, e o resto azul, para caneta
    this.eraser = this.part(() => {
      const [w, h, d] = [weights.halfWidth, weights.height / 2 - 0.35, weights.halfDepth];
      this.box([-w / 3, h, 0], [(w * 2) / 3, h, d], COLORS.rubber);
      this.box([(w * 2) / 3, h, 0], [w / 3, h, d], COLORS.blue);
    });
    this.pin = this.part(() => this.rod([0, 0, 0], [0, 5, 0], 2.6, 1.6, COLORS.steel, 8));
  }

  /** Uma tampinha de garrafa, com o eixo ao longo de x e a beirada de serrinha. `side`: para onde o lado de cima dela olha. */
  private addCap(x: number, side: number, color: Color): void {
    const { radius, thick } = GYM.bar.cap;
    const teeth = 42;
    const ring = (at: number, r: number, wavy: number): Vec3[] => Array.from({ length: teeth }, (_, i) => {
      const angle = (i / teeth) * Math.PI * 2;
      const out = r + (i % 2 ? -wavy : wavy);
      return [x + side * at, Math.cos(angle) * out, Math.sin(angle) * out];
    });
    const [skirt, edge, face] = [ring(-thick / 2, radius, 0.6), ring(thick * 0.25, radius - 1, 0.2), ring(thick / 2, radius - 3, 0)];
    const radial = ([, y, z]: Vec3): Vec3 => [0, y / radius, z / radius];
    for (const [a, b, tilt] of [[skirt, edge, 0.1], [edge, face, 0.8]] as const) for (let i = 0; i < teeth; i++) {
      const next = (i + 1) % teeth;
      // Os gomos alternam claro e escuro: de lado, é o que se vê da serrinha
      const shade = color.map((v) => v * (i % 2 ? 0.72 : 1)) as Color;
      this.quad(...([a[i]!, b[i]!, b[next]!, a[next]!].map((p) => this.put(p, [side * tilt, ...(radial(p).slice(1) as [number, number])], shade)) as [number, number, number, number]));
    }
    for (const [points, out] of [[face, side], [skirt, -side]] as const) {
      const middle = this.put([points[0]![0], 0, 0], [out, 0, 0], color);
      const rim = points.map((p) => this.put(p, [out, 0, 0], color));
      rim.forEach((at, i) => this.triangle(middle, at, rim[(i + 1) % teeth]!));
    }
  }

  /** O lugar de cada peça neste instante, a partir do meio do módulo. É a mesma conta nos dois modos de desenho. */
  placed({ bar: height, handle: grip }: { bar: number; handle: number }): { bar: Placed[]; puller: Placed[] } {
    const { bar, rack, tower, handle, weights } = GYM;
    const one = (part: MeshPart, x: number, y: number, depth: number, turn: Mat3 = STILL): Placed => ({ part, at: { x, y, depth }, turn, light: 1 });
    const lift = weightsLift(grip);
    const resting = weights.count - weights.lifted;
    const pile = weights.floor + weights.count * weights.height + lift;
    return {
      bar: [
        one(this.bar, bar.x, height, bar.depth),
        ...[-1, 1].map((side) => one(this.elastic, bar.x + side * bar.elastic, height, bar.depth, stretched(rack.sign.y - height))),
      ],
      puller: [
        one(this.handle, handle.x, grip, handle.depth, FACING),
        one(this.string, handle.x, grip, handle.depth, stretched(tower.pulley - grip)),
        ...Array.from({ length: weights.count }, (_, i) => one(
          this.eraser, tower.x, weights.floor + i * weights.height + (i < resting ? 0 : lift), tower.depth)),
        one(this.pin, tower.x, pile, tower.depth),
        one(this.string, tower.x, pile, tower.depth, stretched(tower.pulley - pile)),
      ],
    };
  }
}
