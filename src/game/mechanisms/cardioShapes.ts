import { CARDIO } from '../../sim/furniture/index.ts';
import { TAU } from '../residents/poses/curves.ts';
import { rotZ } from '../residents/poses/vectors.ts';
import { hex } from '../webgl/color.ts';
import type { MeshPart } from '../webgl/Mesh.ts';
import { beltAt, LOOP, PEDAL_HALF, pedalAt, pedalPitch } from './cardioMachines.ts';
import { type Placed, SolidBuilder, STILL } from './SolidBuilder.ts';

// A forma do que se mexe na sala de cardio, para os dois modos de desenho: os riscos da tira da esteira, os pedais e a roda da bicicleta. O resto é
// gravado na arte (`cardio`, em rooms.glsl).

const COLORS = {
  chalk: hex('#e9e6dc'), red: hex('#d3202a'), dark: hex('#3a3c42'), steel: hex('#b9bfc5'), shine: hex('#e4e8ec'), button: hex('#ece7da'), hole: hex('#4a443c'),
  pedal: hex('#e8b030'),
};
/** Quantos riscos de corretivo há na tira, e a distância entre eles: é por eles que se vê que ela anda. */
export const MARKS = 8;
export const MARK_GAP = LOOP / MARKS;

export class CardioShapes extends SolidBuilder {
  readonly mark: MeshPart;
  readonly crank: MeshPart;
  readonly pedal: MeshPart;
  readonly wheel: MeshPart;

  constructor() {
    super();
    const { treadmill, bike: { arm, pedal, hub, wheel } } = CARDIO;
    // Passa um pouco da tira: assim ele aparece também na beirada, vista de frente
    this.mark = this.part(() => this.box([0, -0.7, 0], [1.7, 1.1, treadmill.belt + 0.4], COLORS.chalk));
    this.crank = this.part(() => {
      const near = 4.6;
      this.rod([0, 0, near - 1.1], [0, 0, near + 1.1], hub, hub, COLORS.button, 16);
      // Os quatro furos do botão de camisa
      for (const x of [-1, 1]) for (const y of [-1, 1]) this.rod([x * 1.7, y * 1.7, near], [x * 1.7, y * 1.7, near + 1.3], 0.8, 0.8, COLORS.hole, 6);
      this.rod([0, 0, -pedal + 2.5], [0, 0, pedal - 2.5], 1.3, 1.3, COLORS.steel, 6);
      for (const side of [-1, 1]) {
        // Um pedaço de clipe de papel: o pé esquerdo, mais longe do vidro, é o que começa no alto
        this.rod([0, 0, side * (pedal - 2.5)], [0, -side * arm, side * (pedal - 2.5)], 1.1, 1.1, COLORS.steel, 6);
        this.rod([0, -side * arm, side * (pedal - 2.5)], [0, -side * arm, side * (pedal + 3.5)], 0.9, 0.9, COLORS.steel, 6);
      }
    });
    this.pedal = this.part(() => this.rod([0, -PEDAL_HALF, 0], [0, PEDAL_HALF, 0], 4.3, 4.3, COLORS.pedal, 12));
    this.wheel = this.part(() => {
      const { radius, lobe, half } = wheel;
      const bearing = (x: number, y: number, size: number) => {
        this.rod([x, y, -half], [x, y, half], size, size, COLORS.red, 16);
        this.rod([x, y, -half - 0.4], [x, y, half + 0.4], size * 0.68, size * 0.68, COLORS.steel, 14);
        this.rod([x, y, -half - 0.7], [x, y, half + 0.7], size * 0.4, size * 0.4, COLORS.dark, 10);
        this.rod([x, y, -half - 0.9], [x, y, half + 0.9], size * 0.2, size * 0.2, COLORS.shine, 8);
      };
      for (let i = 0; i < 3; i++) {
        const [x, y] = [Math.sin((i / 3) * TAU), Math.cos((i / 3) * TAU)];
        const far = radius - lobe;
        this.rod([0, 0, 0], [x * far, y * far, 0], half, half, COLORS.red, 8);
        bearing(x * far, y * far, lobe);
      }
      bearing(0, 0, 6.6);
    });
  }

  /** O lugar de cada peça neste instante, a partir do meio do módulo. É a mesma conta nos dois modos de desenho. */
  placed({ belt, crank }: { belt: number; crank: number }): { belt: Placed[]; bike: Placed[] } {
    const { treadmill, bike } = CARDIO;
    const marks = Array.from({ length: MARKS }, (_, i) => beltAt(belt + i * MARK_GAP)).filter((at) => at !== null);
    // No sentido do relógio, visto do vidro: a bicicleta aponta para a direita. A roda gira junto, porque o botão e o miolo dela têm o mesmo tamanho
    const spin = rotZ(-crank * TAU);
    const pedal = (side: -1 | 1): Placed => {
      const turns = crank + (side > 0 ? 0 : 0.5);
      const { x, y } = pedalAt(turns);
      return { part: this.pedal, at: { x: bike.x + x, y: bike.axle + y, depth: bike.depth + side * bike.pedal }, turn: rotZ(pedalPitch(turns)), light: 1 };
    };
    return {
      belt: marks.map(({ x, y, turn }) => ({ part: this.mark, at: { x: treadmill.x + x, y, depth: treadmill.depth }, turn: turn ? rotZ(turn) : STILL, light: 1 })),
      bike: [
        { part: this.wheel, at: { x: bike.x + bike.wheel.x, y: bike.wheel.y, depth: bike.depth }, turn: spin, light: 1 },
        { part: this.crank, at: { x: bike.x, y: bike.axle, depth: bike.depth }, turn: spin, light: 1 },
        pedal(1), pedal(-1),
      ],
    };
  }
}
