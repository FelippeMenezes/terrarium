import { FOUNTAIN, GEARS, PINION_HEIGHT, STATION, WHEEL, WHEEL_AXLE } from '../sim/furniture';
import type { Room } from '../sim/layout';
import { JET_COLORS, JET_PATH, JET_RADIUS } from './Fountain';
import { DOOR_INSIDE, DOOR_NAME, DOOR_OUTSIDE, doorPoint, FRIDGE_DOOR, plateOutline } from './Kitchen';
import { COLOR_FRAGMENT, type Color, hex } from './ColorMesh';
import { createBuffer, createProgram, PROJECT, useAttributes, useProgram, type Program, type View } from './gl';
import { floorY } from './rooms';
import { VALVE_COLORS, VALVE_SHAPE, VALVE_SPOKES, VALVE_TRACK, valveLobe } from './Valves';
import { GEAR_COLORS, GEAR_HOLES, gearOutline, pinionAngle, SHAFT_RADIUS, type Wheels, WHEEL_SIDES } from './Wheels';

// Rodas de hamster, as engrenagens no meio delas, os volantes dos registros de água e as portas das geladeiras: só o
// que gira. O que fica
// parado (suporte, motores, carregador, canos...) faz parte da malha da sala (tools/bake).

const VERTEX = `
  attribute vec3 aPoint;   // a partir do eixo: x, altura e profundidade no mapa
  attribute vec3 aNormal;
  attribute vec4 aColor;
  uniform vec2 uPlace;     // eixo no mapa
  uniform vec2 uTurn;      // cosseno e seno do giro
  uniform vec3 uSwing;     // giro de porta: cosseno, seno e a profundidade da dobradiça. Nas outras peças, 1, 0, 0
  uniform float uLight;
  varying vec4 vColor;
  ${PROJECT}
  vec2 turn(vec2 v) { return vec2(v.x * uTurn.x - v.y * uTurn.y, v.x * uTurn.y + v.y * uTurn.x); }
  vec2 swing(vec2 v) { return vec2(v.x * uSwing.x + v.y * uSwing.y, v.y * uSwing.x - v.x * uSwing.y); }
  void main() {
    vec2 at = turn(aPoint.xy), n = turn(aNormal.xy);
    vec2 hung = swing(vec2(at.x, aPoint.z)), facing = swing(vec2(n.x, aNormal.z));
    float depth = uSwing.z + hung.y;
    gl_Position = project(vec3(uPlace.x + hung.x, uPlace.y - at.y, depth), depth);
    // A luz não gira com a roda: vem da LED, de cima e da frente, e um pouco volta do piso
    float light = .42 + .5 * max(0., n.y * .8 - facing.y * .6) + .1 * max(0., -n.y);
    float shine = pow(max(0., n.y * .55 - facing.y * .83), 14.) * .5;
    vColor = vec4((aColor.rgb * light + shine) * uLight, 1.);
  }`;
/** Ponto e normal (6 x Float32) e cor (4 x Uint8). */
const STRIDE = 28;
const STEEL = hex('#c3c8cc');
/** Lados do aro e pontos em volta da roda. */
const [ROUND, AROUND] = [6, 48];
/** O que sobra de luz em uma sala trancada. */
const UNLIT = 0.3;

/** De frente, a luz da roda deixaria as engrenagens apagadas. */
const lit = (color: string) => hex(color).map((value) => Math.min(255, value * 1.25)) as Color;

type Vector = [number, number, number];
/** Trecho da lista de índices. */
interface Part { first: number; count: number }

export class Wheels3D {
  private readonly program: Program;
  private readonly vertices: WebGLBuffer;
  private readonly indices: WebGLBuffer;
  private readonly points: number[] = [];
  private readonly colors: number[] = [];
  private readonly triangles: number[] = [];
  private readonly wheel: Part;
  private readonly pinion: Part;
  private readonly valve: Part;
  private readonly door: Part;
  private readonly jet: Part;

  constructor(private readonly gl: WebGLRenderingContext, private readonly wheels: Wheels) {
    this.wheel = this.part(() => {
      this.addWheel();
      // Presa ao eixo: é uma peça só com a roda
      const { front } = GEARS.gear;
      this.addGear(GEARS.gear, lit(GEAR_COLORS.gear));
      for (let i = 0; i < GEAR_HOLES.count; i++) {
        const at = this.around(GEAR_HOLES.at, ((i + 0.5) / GEAR_HOLES.count) * Math.PI * 2);
        this.addDisc(at, GEAR_HOLES.radius, front - 0.15, hex(GEAR_COLORS.hole));
      }
      this.addHub(SHAFT_RADIUS.gear, front - 4, hex(GEAR_COLORS.shaft));
    });
    this.pinion = this.part(() => {
      this.addGear(GEARS.pinion, lit(GEAR_COLORS.pinion));
      this.addDisc([0, 0], SHAFT_RADIUS.pinion, GEARS.pinion.front - 0.15, hex(GEAR_COLORS.shaft));
    });

    this.valve = this.part(() => this.addValve());
    this.door = this.part(() => this.addDoor());
    this.jet = this.part(() => this.addJet());

    const total = this.points.length / 6;
    const data = new ArrayBuffer(total * STRIDE);
    const floats = new Float32Array(data);
    const bytes = new Uint8Array(data);
    for (let i = 0; i < total; i++) {
      floats.set(this.points.slice(i * 6, i * 6 + 6), i * 7);
      bytes.set(this.colors.slice(i * 4, i * 4 + 4), i * STRIDE + 24);
    }
    this.program = createProgram(gl, VERTEX, COLOR_FRAGMENT, ['aPoint', 'aNormal', 'aColor']);
    this.vertices = createBuffer(gl, gl.ARRAY_BUFFER, bytes);
    this.indices = createBuffer(gl, gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(this.triangles));
  }

  private part(build: () => void): Part {
    const first = this.triangles.length;
    build();
    return { first, count: this.triangles.length - first };
  }

  private addWheel(): void {
    const { front, back } = WHEEL_SIDES;
    const { radius, bar, rim, bars, spokes } = WHEEL;
    const track = radius + bar;
    for (const depth of [front, back]) this.addRing(track, rim, depth);
    for (let i = 0; i < bars; i++) {
      const at = this.around(track, (i / bars) * Math.PI * 2);
      this.addBar([...at, front], [...at, back], bar);
    }
    for (let i = 0; i < spokes; i++) {
      const at = (i / spokes) * Math.PI * 2;
      this.addBar([...this.around(4, at), back], [...this.around(track, at), back], bar * 1.15);
    }
  }

  private addValve(): void {
    const { front } = STATION.valve;
    const paint = hex(VALVE_COLORS.rim);
    const { rim, thick, spoke, hub, nut } = VALVE_SHAPE;
    // O aro: largo e achatado, com a beirada de fora em gomos
    const [around, round] = [120, 10];
    for (let i = 0; i <= around; i++) {
      const angle = (i / around) * Math.PI * 2;
      const [x, y] = this.around(1, angle);
      const lobe = valveLobe(angle);
      for (let j = 0; j <= round; j++) {
        const [out, deep] = this.around(1, (j / round) * Math.PI * 2);
        const edge = Math.max(0, out);
        const r = VALVE_TRACK + out * rim + edge * lobe.out;
        const tilt = -edge * lobe.slope;
        const at = this.vertex([x * r, y * r, front + deep * thick], [x * out - y * tilt, y * out + x * tilt, deep], paint);
        if (i < around && j < round) {
          const next = at + round + 1;
          this.triangles.push(at, next, next + 1, at, next + 1, at + 1);
        }
      }
    }
    // Raios grossos: os vãos entre eles viram os furos arredondados do metal fundido
    for (let i = 0; i < VALVE_SPOKES; i++) {
      const at = (i / VALVE_SPOKES) * Math.PI * 2;
      this.addBar([...this.around(2, at), front], [...this.around(VALVE_TRACK, at), front], spoke, paint);
    }
    this.addHub(hub, front - 2.5, paint);
    this.addHub(nut, front - 5, hex(VALVE_COLORS.nut));
  }

  /** O jato do bebedouro, a partir do chão, e um risco claro na frente dele. */
  private addJet(): void {
    const { depth } = FOUNTAIN;
    const line = (out: number, thick: number, color: Color) => {
      for (let i = 1; i < JET_PATH.length; i++) this.addBar([...JET_PATH[i - 1]!, depth - out], [...JET_PATH[i]!, depth - out], thick, color);
    };
    line(0, JET_RADIUS, hex(JET_COLORS.water));
    line(JET_RADIUS * 0.7, JET_RADIUS * 0.5, hex(JET_COLORS.light));
  }

  /** A partir da dobradiça, com a porta fechada: x para a direita e profundidade negativa para fora. */
  private addDoor(): void {
    for (const plate of [...DOOR_OUTSIDE, ...DOOR_INSIDE]) this.addPlate(plateOutline(plate), plate.out, hex(plate.color));
    for (const { outline, out, color } of DOOR_NAME) this.addPlate(outline, out, hex(color));
  }

  /** Chapa deitada no plano da porta: a frente, as costas e a beirada, com a luz arredondada. */
  private addPlate(outline: [number, number][], [near, far]: [number, number], color: Color): void {
    const count = outline.length;
    const bulge = (x: number, y: number, facing: number): Vector => {
      const [aside, up] = [(x / FRIDGE_DOOR.width) * 0.3, (y / FRIDGE_DOOR.height) * 0.3];
      const length = Math.hypot(aside, up, 1);
      return [aside / length, up / length, facing / length];
    };
    const middle = outline.reduce<[number, number]>(([x, y], [a, b]) => [x + a / count, y + b / count], [0, 0]);
    for (const [out, facing] of [[far, -1], [near, 1]] as const) {
      const first = this.vertex([...middle, -out], [0, 0, facing], color);
      // Na borda, a luz já começa a virar: a chapa parece estufada
      for (const [x, y] of outline) this.vertex([x, y, -out], bulge(x - middle[0], y - middle[1], facing), color);
      for (let i = 0; i < count; i++) this.triangles.push(first, first + 1 + i, first + 1 + ((i + 1) % count));
    }
    const first = this.points.length / 6;
    outline.forEach(([x, y], i) => {
      const [before, after] = [outline[(i + count - 1) % count]!, outline[(i + 1) % count]!];
      const way: [number, number] = [after[0] - before[0], after[1] - before[1]];
      const length = Math.hypot(...way);
      const normal: Vector = [way[1] / length, -way[0] / length, 0];
      this.vertex([x, y, -near], normal, color);
      this.vertex([x, y, -far], normal, color);
      const [a, b] = [first + i * 2, first + ((i + 1) % count) * 2];
      this.triangles.push(a, b, b + 1, a, b + 1, a + 1);
    });
  }

  draw(view: View, rooms: Room[]): void {
    const { gl, program: { uniforms } } = this;
    let ready = false;
    const prepare = () => {
      if (ready) return;
      useProgram(gl, this.program, view);
      gl.uniform3f(uniforms.uSwing!, 1, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vertices);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indices);
      useAttributes(gl, STRIDE, [
        [3, gl.FLOAT, false, 0], [3, gl.FLOAT, false, 12], [4, gl.UNSIGNED_BYTE, true, 24],
      ]);
      ready = true;
    };
    for (const wheel of this.wheels.all) {
      const { room, x, floor, angle } = wheel;
      if (!rooms.includes(room)) continue;
      prepare();
      gl.uniform1f(uniforms.uLight!, room.locked ? UNLIT : 1);
      this.drawPart(this.wheel, x, floorY(floor) - WHEEL_AXLE, angle);
      this.drawPart(this.pinion, x, floorY(floor) - PINION_HEIGHT, pinionAngle(wheel));
    }
    for (const { room, x, floor, angle } of this.wheels.valves) {
      if (!rooms.includes(room)) continue;
      prepare();
      gl.uniform1f(uniforms.uLight!, room.locked ? UNLIT : 1);
      this.drawPart(this.valve, x, floorY(floor) - STATION.valve.height, angle);
    }
    for (const { room, x, floor, flowing } of this.wheels.fountains) {
      if (!flowing || !rooms.includes(room)) continue;
      prepare();
      gl.uniform1f(uniforms.uLight!, 1.3);
      gl.uniform3f(uniforms.uSwing!, 1, 0, 0);
      this.drawPart(this.jet, x, floorY(floor), 0);
    }
    for (const door of this.wheels.fridges) {
      const { room, floor, angle } = door;
      if (!rooms.includes(room)) continue;
      const { x, depth } = doorPoint(door, 0, 0);
      prepare();
      // De frente para o vidro, como as engrenagens, ficaria apagada
      gl.uniform1f(uniforms.uLight!, room.locked ? UNLIT : 1.25);
      gl.uniform3f(uniforms.uSwing!, Math.cos(angle), Math.sin(angle), depth);
      this.drawPart(this.door, x, floorY(floor), 0);
    }
  }

  private drawPart({ first, count }: Part, x: number, y: number, angle: number): void {
    const { gl, program: { uniforms } } = this;
    gl.uniform2f(uniforms.uPlace!, x, y);
    gl.uniform2f(uniforms.uTurn!, Math.cos(angle), Math.sin(angle));
    gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, first * 2);
  }

  private around(radius: number, angle: number): [number, number] {
    return [Math.cos(angle) * radius, Math.sin(angle) * radius];
  }

  private vertex(point: Vector, normal: Vector, color: Color = STEEL): number {
    this.points.push(...point, ...normal);
    this.colors.push(...color, 255);
    return this.points.length / 6 - 1;
  }

  private addRing(radius: number, thick: number, depth: number): void {
    for (let i = 0; i <= AROUND; i++) {
      const [x, y] = this.around(1, (i / AROUND) * Math.PI * 2);
      for (let j = 0; j <= ROUND; j++) {
        const [out, deep] = this.around(1, (j / ROUND) * Math.PI * 2);
        const r = radius + out * thick;
        const at = this.vertex([x * r, y * r, depth + deep * thick], [x * out, y * out, deep]);
        if (i < AROUND && j < ROUND) {
          const next = at + ROUND + 1;
          this.triangles.push(at, next, next + 1, at, next + 1, at + 1);
        }
      }
    }
  }

  /** Arame reto, de 4 lados, com a luz arredondada. */
  private addBar(from: Vector, to: Vector, thick: number, color = STEEL): void {
    const way = from.map((v, i) => to[i]! - v) as Vector;
    const length = Math.hypot(...way);
    // Um lado qualquer que não seja o do próprio arame
    const side: Vector = way[2] === 0 ? [0, 0, 1] : [1, 0, 0];
    const up = cross(way, side).map((v) => v / length) as Vector;
    const first = this.points.length / 6;
    for (let i = 0; i < 4; i++) {
      const [a, b] = this.around(1, (i / 4) * Math.PI * 2);
      const normal = side.map((v, j) => v * a + up[j]! * b) as Vector;
      for (const end of [from, to]) this.vertex(end.map((v, j) => v + normal[j]! * thick) as Vector, normal, color);
    }
    for (let i = 0; i < 4; i++) {
      const [a, b] = [first + i * 2, first + ((i + 1) % 4) * 2];
      this.triangles.push(a, b, b + 1, a, b + 1, a + 1);
    }
  }

  /** A ponta do eixo da roda. */
  private addHub(radius: number, depth: number, color = STEEL): void {
    const middle = this.vertex([0, 0, depth - radius * 0.23], [0, 0, -1], color);
    for (let i = 0; i <= 16; i++) {
      const [x, y] = this.around(1, (i / 16) * Math.PI * 2);
      const front = this.vertex([x * radius, y * radius, depth], [x * 0.6, y * 0.6, -0.8], color);
      const back = this.vertex([x * radius, y * radius, depth + 6], [x, y, 0], color);
      if (i < 16) this.triangles.push(middle, front, front + 2, front, back, back + 2, front, back + 2, front + 2);
    }
  }

  private addDisc([x, y]: [number, number], radius: number, depth: number, color: Color): void {
    const middle = this.vertex([x, y, depth], [0, 0, -1], color);
    for (let i = 0; i <= 10; i++) {
      const [across, up] = this.around(radius, (i / 10) * Math.PI * 2);
      const at = this.vertex([x + across, y + up, depth], [0, 0, -1], color);
      if (i < 10) this.triangles.push(middle, at, at + 1);
    }
  }

  /** A face da frente e a beirada, dente por dente. */
  private addGear(shape: { radius: number; teeth: number; front: number; thick: number }, color: Color): void {
    const { front, thick } = shape;
    const corners = gearOutline(shape).map(([angle, radius]) => this.around(radius, angle));
    const middle = this.vertex([0, 0, front], [0, 0, -1], color);
    corners.forEach(([x, y], i) => {
      const [nextX, nextY] = corners[(i + 1) % corners.length]!;
      const length = Math.hypot(nextX - x, nextY - y);
      const normal: Vector = [(nextY - y) / length, (x - nextX) / length, 0];
      const face = this.vertex([x, y, front], [0, 0, -1], color);
      this.vertex([nextX, nextY, front], [0, 0, -1], color);
      this.triangles.push(middle, face, face + 1);
      const side = this.vertex([x, y, front], normal, color);
      this.vertex([nextX, nextY, front], normal, color);
      this.vertex([nextX, nextY, front + thick], normal, color);
      this.vertex([x, y, front + thick], normal, color);
      this.triangles.push(side, side + 1, side + 2, side, side + 2, side + 3);
    });
  }
}

const cross = ([a, b, c]: Vector, [x, y, z]: Vector): Vector => [b * z - c * y, c * x - a * z, a * y - b * x];
