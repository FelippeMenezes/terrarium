import { RANGE, RANGE_POSTS, type RangeTask } from '../../sim/furniture/index.ts';
import { add, apply, mul, rotX, rotY, type Vec3 } from '../residents/poses/vectors.ts';
import { ROOM_INNER } from '../scenery/rooms.ts';
import { type Color, hex } from '../webgl/color.ts';
import type { MeshPart } from '../webgl/Mesh.ts';
import { aimOf, inLane, type LaneView, muzzleOf } from './rangeMachines.ts';
import { type Placed, SolidBuilder, STILL } from './SolidBuilder.ts';

// A forma do que se mexe no estande de tiro, para os dois modos de desenho: o cartão com a silhueta, o prendedor, o fio, os furos
// e o clarão. Os balcões, as esponjas e o resto são gravados na arte (`range`, em rooms.glsl).

const COLORS = {
  card: hex('#f3ead2'), ink: hex('#25272c'), line: hex('#f3ead2'), bull: hex('#d3202a'), clip: hex('#2b2d33'), wire: hex('#b9bec4'), thread: hex('#e9e4d6'),
  torn: hex('#8a7a5c'), hole: hex('#17130f'), flash: hex('#ffd45a'), core: hex('#fff6d8'),
};
/** Entre uma camada de tinta e a outra: menos que isto, de longe, as duas piscariam. */
const LAYER = 0.55;
/** Os círculos do alvo, de fora para dentro: o raio de cada um. */
const RINGS = [13, 9.2, 5.6];
const { target } = RANGE;
/** Do gancho, em volta do qual o alvo balança, até o meio do cartão. */
const DROP = target.hook - target.y;

export class RangeShapes extends SolidBuilder {
  readonly card: MeshPart;
  readonly hole: MeshPart;
  readonly thread: MeshPart;
  readonly flash: MeshPart;

  constructor() {
    super();
    this.card = this.part(() => this.addCard());
    // Atravessa o cartão: aparece dos dois lados
    this.hole = this.part(() => {
      this.rod([0, 0, -3.5], [0, 0, 3.5], 2.3, 2.3, COLORS.torn, 7, true);
      this.rod([0, 0, -3.9], [0, 0, 3.9], 1.6, 1.6, COLORS.hole, 7, true);
    });
    this.thread = this.part(() => this.rod([0, target.hook - 1, 0], [0, ROOM_INNER.height, 0], 0.7, 0.7, COLORS.thread, 5));
    this.flash = this.part(() => {
      this.rod([0, 0, 0], [0, 0, 11], 2.6, 0.2, COLORS.core, 6, true);
      for (let i = 0; i < 5; i++) {
        const angle = (i / 5) * Math.PI * 2;
        this.rod([0, 0, 0.5], [Math.cos(angle) * 7, Math.sin(angle) * 7, 5], 1.8, 0.2, COLORS.flash, 5, true);
      }
    });
  }

  /** Um polígono pintado em uma face do cartão. `face`: 1 = a da frente; `layer`: a camada de tinta. */
  private paint(points: readonly (readonly [number, number])[], face: 1 | -1, layer: number, color: Color): void {
    const z = face * (0.5 + layer * LAYER);
    const at = points.map(([x, y]) => this.put([x, y - DROP, z], [0, 0, 1], color));
    for (let i = 2; i < at.length; i++) this.triangle(at[0]!, at[i - 1]!, at[i]!);
  }

  /** O cartão dos dois lados, e o prendedor de papel que o segura. A origem é o gancho. */
  private addCard(): void {
    const { halfWidth, halfTall, bull } = target;
    this.box([0, -DROP, 0], [halfWidth, halfTall, 0.5], COLORS.card);
    const disc = (x: number, y: number, rx: number, ry = rx): [number, number][] => Array.from({ length: 22 }, (_, i) => {
      const angle = (i / 22) * Math.PI * 2;
      return [x + Math.cos(angle) * rx, y + Math.sin(angle) * ry];
    });
    for (const face of [1, -1] as const) {
      // A silhueta: ombros, pescoço e cabeça
      this.paint([[-16, -32], [16, -32], [17.5, 4], [16, 9], [11, 12.5], [4.5, 14], [-4.5, 14], [-11, 12.5], [-16, 9], [-17.5, 4]], face, 1, COLORS.ink);
      this.paint([[-4, 13], [4, 13], [4, 19], [-4, 19]], face, 1, COLORS.ink);
      this.paint(disc(0, 22.4, 6.8, 8), face, 1, COLORS.ink);
      // Cada círculo é um disco claro com um escuro em cima
      RINGS.forEach((radius, i) => {
        this.paint(disc(0, bull, radius), face, 2 + i, COLORS.line);
        this.paint(disc(0, bull, radius - 0.9), face, 2.5 + i, COLORS.ink);
      });
      this.paint(disc(0, bull, 2.6), face, 5, COLORS.bull);
    }
    // O prendedor: o corpo, de chapa dobrada, e as duas alças de arame
    const top = halfTall - DROP;
    this.box([0, top - 2, 0], [11, 4.6, 2.6], COLORS.clip);
    this.box([0, top + 2.6, 0], [11, 1.4, 3.6], COLORS.clip);
    for (const side of [-1, 1]) {
      this.rod([side * 6, top + 3, 0], [side * 2.4, 0, 0], 0.8, 0.8, COLORS.wire, 5);
      this.rod([side * 2.4, 0, 0], [0, 0.6, 0], 0.8, 0.8, COLORS.wire, 5);
    }
  }

  /** O lugar de cada peça neste instante, a partir do meio do módulo. É a mesma conta nos dois modos de desenho. */
  placed(task: RangeTask, view: LaneView): { target: Placed[]; thread: Placed[]; flash: Placed[] } {
    const post = RANGE_POSTS[task];
    const at = (x: number, y: number, depth: number) => ({ x: post.x + x, y, depth: post.depth + depth });
    const turn = mul(rotY(view.spin - target.turn), rotX(view.sway));
    /** Um ponto do cartão, a partir do meio dele, já com o giro. */
    const onCard = ({ x, y }: { x: number; y: number }) => {
      const [dx, dy, dz] = add([target.x, target.hook, -target.depth], apply(turn, [x, y - DROP, 0]) as Vec3);
      return at(dx, dy, -dz);
    };
    const muzzle = inLane(muzzleOf(task, view.kick));
    return {
      target: [
        { part: this.card, at: at(target.x, target.hook, target.depth), turn, light: 1 },
        ...view.holes.map((hole): Placed => ({ part: this.hole, at: onCard(hole), turn, light: 1 })),
      ],
      // À parte, porque nunca se mexe
      thread: [{ part: this.thread, at: at(target.x, 0, target.depth), turn: STILL, light: 1 }],
      flash: view.flash ? [{ part: this.flash, at: at(muzzle.x, muzzle.y, muzzle.depth), turn: mul(rotY(Math.atan2(target.x, -target.depth)), aimOf(task, view.kick)), light: 1 }] : [],
    };
  }
}
