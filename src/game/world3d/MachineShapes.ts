import { FOUNTAIN, GEARS, STATION, WHEEL } from '../../sim/furniture/index.ts';
import { JET_COLORS, JET_PATH, JET_RADIUS } from '../mechanisms/fountains.ts';
import { DOOR_INSIDE, DOOR_NAME, DOOR_OUTSIDE, FRIDGE_DOOR, plateOutline } from '../mechanisms/fridgeDoor.ts';
import { VALVE_COLORS, VALVE_SHAPE, VALVE_SPOKES, VALVE_TRACK, valveLobe } from '../mechanisms/valves.ts';
import { GEAR_COLORS, GEAR_HOLES, gearOutline, SHAFT_RADIUS, WHEEL_SIDES } from '../mechanisms/wheels.ts';
import { type Color, hex, lit } from '../webgl/color.ts';
import { MeshBuilder } from '../webgl/Mesh.ts';

type Vector = [x: number, y: number, z: number];

const STEEL = hex('#c3c8cc');
/** Lados do arame dos aros, e pontos em volta de cada aro. */
const [ROUND, AROUND] = [6, 48];

/** De frente para o vidro, a luz destas peças é pouca, e as engrenagens ficariam apagadas. */
const polished = (color: string) => lit(hex(color), 1.25);
/** O ponto de um círculo que fica neste ângulo. */
const around = (radius: number, angle: number): [number, number] => [Math.cos(angle) * radius, Math.sin(angle) * radius];
/** Produto vetorial: a direção que faz ângulo reto com as outras duas. */
const cross = ([a, b, c]: Vector, [x, y, z]: Vector): Vector => [b * z - c * y, c * x - a * z, a * y - b * x];

/**
 * A forma das peças que se mexem nas salas de trabalho, em volta do eixo de cada uma. Cada ponto leva o lugar dele e a
 * normal, que é a direção para onde aquele pedaço da superfície está virado: é com ela que o shader calcula a luz.
 */
export class MachineShapes extends MeshBuilder {
  constructor() {
    super(6);
  }

  /** Um ponto da malha. `normal`: para que lado a superfície está virada, que é o que decide a luz. */
  private point(at: Vector, normal: Vector, color: Color = STEEL): number {
    return this.vertex([...at, ...normal], color);
  }

  /** A roda de hamster e a engrenagem creme, que é presa ao eixo dela: uma peça só. */
  wheel(): void {
    this.cage();
    const { front } = GEARS.gear;
    this.gear(GEARS.gear, polished(GEAR_COLORS.gear));
    for (let i = 0; i < GEAR_HOLES.count; i++) {
      const at = around(GEAR_HOLES.at, ((i + 0.5) / GEAR_HOLES.count) * Math.PI * 2);
      this.disc(at, GEAR_HOLES.radius, front - 0.15, hex(GEAR_COLORS.hole));
    }
    this.hub(SHAFT_RADIUS.gear, front - 4, hex(GEAR_COLORS.shaft));
  }

  /** O pinhão de latão, encaixado em cima da engrenagem creme. */
  pinion(): void {
    this.gear(GEARS.pinion, polished(GEAR_COLORS.pinion));
    this.disc([0, 0], SHAFT_RADIUS.pinion, GEARS.pinion.front - 0.15, hex(GEAR_COLORS.shaft));
  }

  /** O arame da roda: os dois aros, as travessas em que se corre e os raios de trás. */
  private cage(): void {
    const { front, back } = WHEEL_SIDES;
    const { radius, bar, rim, bars, spokes } = WHEEL;
    const track = radius + bar;
    for (const depth of [front, back]) this.ring(track, rim, depth);
    for (let i = 0; i < bars; i++) {
      const at = around(track, (i / bars) * Math.PI * 2);
      this.bar([...at, front], [...at, back], bar);
    }
    for (let i = 0; i < spokes; i++) {
      const at = (i / spokes) * Math.PI * 2;
      this.bar([...around(4, at), back], [...around(track, at), back], bar * 1.15);
    }
  }

  /** O volante do registro de água: aro em gomos, raios, miolo e porca. */
  valve(): void {
    const { front } = STATION.valve;
    const paint = hex(VALVE_COLORS.rim);
    const { rim, thick, spoke, hub, nut } = VALVE_SHAPE;
    // O aro: largo e achatado, com a beirada de fora em gomos
    const [turns, sides] = [120, 10];
    for (let i = 0; i <= turns; i++) {
      const angle = (i / turns) * Math.PI * 2;
      const [x, y] = around(1, angle);
      const lobe = valveLobe(angle);
      for (let j = 0; j <= sides; j++) {
        const [out, deep] = around(1, (j / sides) * Math.PI * 2);
        const edge = Math.max(0, out);
        const r = VALVE_TRACK + out * rim + edge * lobe.out;
        const tilt = -edge * lobe.slope;
        const at = this.point([x * r, y * r, front + deep * thick], [x * out - y * tilt, y * out + x * tilt, deep], paint);
        if (i < turns && j < sides) {
          const next = at + sides + 1;
          this.quad(at, next, next + 1, at + 1);
        }
      }
    }
    // Raios grossos: os vãos entre eles viram os furos arredondados do metal fundido
    for (let i = 0; i < VALVE_SPOKES; i++) {
      const at = (i / VALVE_SPOKES) * Math.PI * 2;
      this.bar([...around(2, at), front], [...around(VALVE_TRACK, at), front], spoke, paint);
    }
    this.hub(hub, front - 2.5, paint);
    this.hub(nut, front - 5, hex(VALVE_COLORS.nut));
  }

  /** O jato do bebedouro, a partir do chão, e um risco claro na frente dele. */
  jet(): void {
    const { depth } = FOUNTAIN;
    const line = (out: number, thick: number, color: Color) => {
      for (let i = 1; i < JET_PATH.length; i++)
        this.bar([...JET_PATH[i - 1]!, depth - out], [...JET_PATH[i]!, depth - out], thick, color);
    };
    line(0, JET_RADIUS, hex(JET_COLORS.water));
    line(JET_RADIUS * 0.7, JET_RADIUS * 0.5, hex(JET_COLORS.light));
  }

  /** A partir da dobradiça, com a porta fechada: x para a direita e profundidade negativa para fora. */
  fridgeDoor(): void {
    for (const plate of [...DOOR_OUTSIDE, ...DOOR_INSIDE]) this.plate(plateOutline(plate), plate.out, hex(plate.color));
    for (const { outline, out, color } of DOOR_NAME) this.plate(outline, out, hex(color));
  }

  /** Chapa deitada no plano da porta: a frente, as costas e a beirada, com a luz arredondada. */
  private plate(outline: [number, number][], [near, far]: [number, number], color: Color): void {
    const count = outline.length;
    const bulge = (x: number, y: number, facing: number): Vector => {
      const [aside, up] = [(x / FRIDGE_DOOR.width) * 0.3, (y / FRIDGE_DOOR.height) * 0.3];
      const length = Math.hypot(aside, up, 1);
      return [aside / length, up / length, facing / length];
    };
    const middle = outline.reduce<[number, number]>(([x, y], [a, b]) => [x + a / count, y + b / count], [0, 0]);
    for (const [out, facing] of [[far, -1], [near, 1]] as const) {
      const first = this.point([...middle, -out], [0, 0, facing], color);
      // Na borda, a luz já começa a virar: a chapa parece estufada
      for (const [x, y] of outline) this.point([x, y, -out], bulge(x - middle[0], y - middle[1], facing), color);
      for (let i = 0; i < count; i++) this.triangle(first, first + 1 + i, first + 1 + ((i + 1) % count));
    }
    const first = this.vertexCount;
    outline.forEach(([x, y], i) => {
      const [before, after] = [outline[(i + count - 1) % count]!, outline[(i + 1) % count]!];
      const way: [number, number] = [after[0] - before[0], after[1] - before[1]];
      const length = Math.hypot(...way);
      const normal: Vector = [way[1] / length, -way[0] / length, 0];
      this.point([x, y, -near], normal, color);
      this.point([x, y, -far], normal, color);
      const [a, b] = [first + i * 2, first + ((i + 1) % count) * 2];
      this.quad(a, b, b + 1, a + 1);
    });
  }

  /** Um aro de arame, redondo por todos os lados, como uma rosca fina. */
  private ring(radius: number, thick: number, depth: number): void {
    for (let i = 0; i <= AROUND; i++) {
      const [x, y] = around(1, (i / AROUND) * Math.PI * 2);
      for (let j = 0; j <= ROUND; j++) {
        const [out, deep] = around(1, (j / ROUND) * Math.PI * 2);
        const r = radius + out * thick;
        const at = this.point([x * r, y * r, depth + deep * thick], [x * out, y * out, deep]);
        if (i < AROUND && j < ROUND) {
          const next = at + ROUND + 1;
          this.quad(at, next, next + 1, at + 1);
        }
      }
    }
  }

  /** Arame reto, de 4 lados, com a luz arredondada. */
  private bar(from: Vector, to: Vector, thick: number, color = STEEL): void {
    const way = from.map((v, i) => to[i]! - v) as Vector;
    const length = Math.hypot(...way);
    // Um lado qualquer que não seja o do próprio arame
    const side: Vector = way[2] === 0 ? [0, 0, 1] : [1, 0, 0];
    const up = cross(way, side).map((v) => v / length) as Vector;
    const first = this.vertexCount;
    for (let i = 0; i < 4; i++) {
      const [a, b] = around(1, (i / 4) * Math.PI * 2);
      const normal = side.map((v, j) => v * a + up[j]! * b) as Vector;
      for (const end of [from, to]) this.point(end.map((v, j) => v + normal[j]! * thick) as Vector, normal, color);
    }
    for (let i = 0; i < 4; i++) {
      const [a, b] = [first + i * 2, first + ((i + 1) % 4) * 2];
      this.quad(a, b, b + 1, a + 1);
    }
  }

  /** A ponta do eixo da roda. */
  private hub(radius: number, depth: number, color = STEEL): void {
    const middle = this.point([0, 0, depth - radius * 0.23], [0, 0, -1], color);
    for (let i = 0; i <= 16; i++) {
      const [x, y] = around(1, (i / 16) * Math.PI * 2);
      const front = this.point([x * radius, y * radius, depth], [x * 0.6, y * 0.6, -0.8], color);
      const back = this.point([x * radius, y * radius, depth + 6], [x, y, 0], color);
      if (i === 16) continue;
      this.triangle(middle, front, front + 2);
      this.quad(front, back, back + 2, front + 2);
    }
  }

  /** Um círculo chato, de frente para o vidro. */
  private disc([x, y]: [number, number], radius: number, depth: number, color: Color): void {
    const middle = this.point([x, y, depth], [0, 0, -1], color);
    for (let i = 0; i <= 10; i++) {
      const [across, up] = around(radius, (i / 10) * Math.PI * 2);
      const at = this.point([x + across, y + up, depth], [0, 0, -1], color);
      if (i < 10) this.triangle(middle, at, at + 1);
    }
  }

  /** A face da frente e a beirada, dente por dente. */
  private gear(shape: { radius: number; teeth: number; front: number; thick: number }, color: Color): void {
    const { front, thick } = shape;
    const corners = gearOutline(shape).map(([angle, radius]) => around(radius, angle));
    const middle = this.point([0, 0, front], [0, 0, -1], color);
    corners.forEach(([x, y], i) => {
      const [nextX, nextY] = corners[(i + 1) % corners.length]!;
      const length = Math.hypot(nextX - x, nextY - y);
      const normal: Vector = [(nextY - y) / length, (x - nextX) / length, 0];
      const face = this.point([x, y, front], [0, 0, -1], color);
      this.point([nextX, nextY, front], [0, 0, -1], color);
      this.triangle(middle, face, face + 1);
      const side = this.point([x, y, front], normal, color);
      this.point([nextX, nextY, front], normal, color);
      this.point([nextX, nextY, front + thick], normal, color);
      this.point([x, y, front + thick], normal, color);
      this.quad(side, side + 1, side + 2, side + 3);
    });
  }
}
