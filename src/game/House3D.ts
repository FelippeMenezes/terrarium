import { type Color, ColorMesh, hex } from './ColorMesh';
import type { View } from './gl';
import { HOUSE_ABOVE, HOUSE_DEPTH, HOUSE_SIDE } from './house';
import { CM } from '../sim/map';
import { GRAVEL_HEIGHT, MAP_HEIGHT, MAP_WIDTH } from './rooms';

// A casa em volta do aquário, em 3D: parede, rodapé, interruptor e tomada, todos
// em tamanho real (ver CM, em sim/map.ts). Não usa nenhuma imagem (ver ColorMesh.ts).

type Vec3 = [number, number, number];
type Point = [x: number, y: number];

const LEFT = -HOUSE_SIDE;
const RIGHT = MAP_WIDTH + HOUSE_SIDE;
const TOP = -HOUSE_ABOVE;
const BOTTOM = MAP_HEIGHT + HOUSE_ABOVE;
/** Altura do piso da casa: o aquário fica a uns 40 cm dele. */
const GROUND = MAP_HEIGHT + GRAVEL_HEIGHT + 40 * CM;

/** Um abajur, no alto à esquerda, clareia a parede; longe dele, a sala está na penumbra. */
const LAMP: Point = [LEFT + (RIGHT - LEFT) * 0.36, TOP + 500];
const LAMP_REACH = 6400;
/** De onde vem a luz nos relevos: esquerda, de cima, da frente. */
const SUN: Vec3 = [-0.5, -0.62, -0.6];

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** Junta as peças, na ordem em que são pintadas: a de trás primeiro. */
class Builder {
  readonly points: number[] = [];
  readonly colors: number[] = [];
  readonly indices: number[] = [];
  private origin: Point = [0, 0];
  private unit = 1;

  /** Dentro de `draw`, as medidas são em centímetros, a partir de (x, y). */
  inCentimeters(x: number, y: number, draw: () => void): void {
    this.origin = [x, y];
    this.unit = CM;
    draw();
    this.origin = [0, 0];
    this.unit = 1;
  }

  /** `normal` com y para baixo e profundidade para longe. Padrão: de frente para o vidro. */
  vertex(point: Point, lift: number, color: Color, normal: Vec3 = [0, 0, -1], alpha = 1): number {
    const x = this.origin[0] + point[0] * this.unit;
    const y = this.origin[1] + point[1] * this.unit;
    const far = clamp(Math.hypot(x - LAMP[0], y - LAMP[1]) / LAMP_REACH);
    const glow = 1 - far * far * (3 - 2 * far);
    const facing = Math.max(0, normal[0] * SUN[0] + normal[1] * SUN[1] + normal[2] * SUN[2]);
    const light = 0.5 + facing * 0.83;
    // Perto do abajur, luz quente; longe, azulada e fraca.
    const tint: Color = [0.5 + glow * 0.62, 0.52 + glow * 0.52, 0.6 + glow * 0.26];
    this.points.push(x, y, HOUSE_DEPTH - lift * this.unit);
    this.colors.push(...color.map((c, i) => Math.min(255, c * light * tint[i]!)), alpha * 255);
    return this.points.length / 3 - 1;
  }

  /** Retângulo dividido em faixas na vertical, para a luz variar suavemente. */
  panel(left: number, right: number, top: number, bottom: number, lift: number, color: Color, rows = 1, normal?: Vec3): void {
    let previous: [number, number] | null = null;
    for (let i = 0; i <= rows; i++) {
      const y = top + ((bottom - top) * i) / rows;
      const row: [number, number] = [
        this.vertex([left, y], lift, color, normal), this.vertex([right, y], lift, color, normal),
      ];
      if (previous) this.indices.push(previous[0], previous[1], row[1], previous[0], row[1], row[0]);
      previous = row;
    }
  }

  fill(ring: number[]): void {
    for (let i = 2; i < ring.length; i++) this.indices.push(ring[0]!, ring[i - 1]!, ring[i]!);
  }

  /** Liga dois anéis com o mesmo número de pontos. */
  join(a: number[], b: number[]): void {
    a.forEach((from, i) => {
      const j = (i + 1) % a.length;
      this.indices.push(from, a[j]!, b[j]!, from, b[j]!, b[i]!);
    });
  }

  /** Sombra macia, caída para a direita e para baixo. */
  shadow(outline: Point[], reach: number, strength = 0.42): void {
    const move = ([x, y]: Point): Point => [x + reach * 0.5, y + reach * 0.7];
    const dark = (points: Point[], alpha: number) =>
      points.map((point) => this.vertex(move(point), 0, [8, 8, 16], undefined, alpha));
    const inner = dark(grow(outline, -reach * 0.4), strength);
    this.fill(inner);
    this.join(inner, dark(grow(outline, reach * 0.7), 0));
  }

  /** Peça em relevo, de borda arredondada. `from` e `to`: altura em relação à parede. */
  slab(outline: Point[], from: number, to: number, bevel: number, color: Color): void {
    const out = normals(outline);
    const ring = (points: Point[], lift: number, forward: number) => points.map((point, i) => {
      const side = Math.sqrt(1 - forward * forward);
      return this.vertex(point, lift, color, [out[i]![0] * side, out[i]![1] * side, -forward]);
    });
    const base = ring(outline, from, 0);
    const edge = ring(outline, to - bevel, 0.15);
    const middle = ring(grow(outline, -bevel * 0.35), to - bevel * 0.3, 0.7);
    const top = ring(grow(outline, -bevel), to, 1);
    this.join(base, edge);
    this.join(edge, middle);
    this.join(middle, top);
    this.fill(top);
  }
}

/** Direção para fora em cada ponto de um contorno (em sentido horário na tela). */
function normals(outline: Point[]): Point[] {
  return outline.map((_, i) => {
    const [ax, ay] = outline[(i + outline.length - 1) % outline.length]!;
    const [bx, by] = outline[(i + 1) % outline.length]!;
    const size = Math.hypot(bx - ax, by - ay) || 1;
    return [(by - ay) / size, -(bx - ax) / size];
  });
}

function grow(outline: Point[], by: number): Point[] {
  const out = normals(outline);
  return outline.map(([x, y], i) => [x + out[i]![0] * by, y + out[i]![1] * by]);
}

function roundedBox(x: number, y: number, width: number, height: number, radius: number): Point[] {
  const corners: [number, number, number][] = [
    [x + width - radius, y + radius, -90], [x + width - radius, y + height - radius, 0],
    [x + radius, y + height - radius, 90], [x + radius, y + radius, 180],
  ];
  return corners.flatMap(([cx, cy, start]) => Array.from({ length: 6 }, (_, i): Point => {
    const angle = ((start + i * 18) * Math.PI) / 180;
    return [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius];
  }));
}

const circle = (x: number, y: number, radius: number, sides = 18): Point[] =>
  Array.from({ length: sides }, (_, i) => {
    const angle = (i / sides) * Math.PI * 2;
    return [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
  });

function addWall(build: Builder): void {
  /** Rodapé de 10 cm. */
  const baseboard = GROUND - 10 * CM;
  const ROWS = 16;
  for (let x = LEFT; x < RIGHT; x += 260) {
    build.panel(x, x + 130, TOP, baseboard, 0, hex('#7d9d92'), ROWS);
    build.panel(x + 130, x + 260, TOP, baseboard, 0, hex('#6c8c83'), ROWS);
    build.panel(x + 124, x + 136, TOP, baseboard, 0, hex('#b3b896'), ROWS);
  }

  // Sombra do aquário na parede. Entra bem atrás dele, porque a perspectiva a desloca.
  const dark = (x: number, y: number, alpha: number) =>
    build.vertex([x, y], 0, [8, 8, 16], undefined, alpha);
  for (const [inside, edge, end] of [[MAP_WIDTH / 2, -40, -260], [MAP_WIDTH / 2, MAP_WIDTH + 60, MAP_WIDTH + 420]] as const) {
    const [top, bottom] = [60, baseboard];
    const upper = [dark(inside, top, 0.55), dark(edge, top, 0.55), dark(end, top + 200, 0)] as const;
    const lower = [dark(inside, bottom, 0.55), dark(edge, bottom, 0.55), dark(end, bottom, 0)] as const;
    for (const i of [0, 1] as const) {
      build.indices.push(upper[i], upper[i + 1]!, lower[i + 1]!, upper[i], lower[i + 1]!, lower[i]);
    }
  }

  // Rodapé com moldura no alto, e o piso
  const width = 2080;
  for (let x = LEFT; x < RIGHT; x += width) {
    const end = Math.min(RIGHT, x + width);
    build.panel(x, end, baseboard - 1.2 * CM, baseboard, 0, hex('#4f665f'));
    build.panel(x, end, baseboard, baseboard + 0.6 * CM, 1.5 * CM, hex('#efe7d3'), 1, [0, -0.9, -0.44]);
    build.panel(x, end, baseboard + 0.6 * CM, baseboard + 1.7 * CM, 1.5 * CM, hex('#efe7d3'));
    build.panel(x, end, baseboard + 1.7 * CM, baseboard + 2.3 * CM, 1.2 * CM, hex('#efe7d3'), 1, [0, 0.8, -0.6]);
    build.panel(x, end, baseboard + 2.3 * CM, GROUND, 1.2 * CM, hex('#e9e1cd'));
    build.panel(x, end, GROUND, BOTTOM, 1.2 * CM, hex('#6b4128'));
  }
}

/** Espelho de plástico de 7,5 x 12 cm com dois parafusos: a base do interruptor e a da tomada. */
const PLATE = { width: 7.5, height: 12 };
function addPlate(build: Builder): void {
  const { width, height } = PLATE;
  const plate = roundedBox(0, 0, width, height, 0.7);
  build.shadow(plate, 0.8);
  build.slab(plate, 0, 0.45, 0.25, hex('#f3ecda'));
  for (const screw of [1, height - 1]) {
    build.slab(circle(width / 2, screw, 0.3), 0.45, 0.54, 0.08, hex('#c9c2b2'));
    build.panel(width / 2 - 0.2, width / 2 + 0.2, screw - 0.05, screw + 0.05, 0.55, hex('#6f695d'));
  }
}

function addSwitch(build: Builder): void {
  addPlate(build);
  const [left, right, top, middle, bottom] = [2.55, 4.95, 3.5, 6, 8.5];
  build.slab(roundedBox(left - 0.2, top - 0.2, right - left + 0.4, bottom - top + 0.4, 0.3), 0.45, 0.5, 0.05, hex('#b5ac97'));
  // A tecla é uma gangorra: a metade de cima está apertada.
  const white = hex('#fffaf0');
  build.panel(left, right, top, middle, 0.6, white, 1, [0, -0.28, -0.96]);
  build.panel(left, right, middle, bottom, 0.6, white, 1, [0, 0.3, -0.95]);
  build.panel(left, right, bottom - 0.25, bottom, 0.75, hex('#d8d0bd'));
}

/** Tomada brasileira: rebaixo de seis lados e três furos redondos, a 1,9 cm um do outro nas pontas. */
function addOutlet(build: Builder): void {
  addPlate(build);
  const [cx, cy] = [PLATE.width / 2, PLATE.height / 2];
  const hexagon: Point[] = [[-1.9, 0], [-1.13, -1.02], [1.13, -1.02], [1.9, 0], [1.13, 1.02], [-1.13, 1.02]]
    .map(([dx, dy]) => [cx + dx!, cy + dy!]);
  build.slab(grow(hexagon, 0.17), 0.45, 0.56, 0.1, hex('#f3ecda'));
  build.fill(hexagon.map((point) => build.vertex(point, 0.48, hex('#bdb49f'))));
  for (const [dx, dy] of [[-0.95, 0], [0, 0.3], [0.95, 0]] as const) {
    build.fill(circle(cx + dx, cy + dy, 0.24, 14).map((point) => build.vertex(point, 0.48, hex('#2b2620'))));
  }
}

export class House3D {
  private readonly mesh: ColorMesh;

  constructor(private readonly gl: WebGLRenderingContext) {
    const build = new Builder();
    addWall(build);
    // Nas alturas de uma casa: o meio do interruptor a 1,30 m do piso e o da tomada a 40 cm.
    const plateTop = (height: number) => GROUND - (height + PLATE.height / 2) * CM;
    build.inCentimeters(MAP_WIDTH + 20 * CM, plateTop(130), () => addSwitch(build));
    build.inCentimeters(MAP_WIDTH + 20 * CM, plateTop(40), () => addOutlet(build));
    this.mesh = new ColorMesh(gl, build.points, build.colors, build.indices);
  }

  /** Fica atrás de tudo, então dispensa o teste de profundidade: vale a ordem das peças. */
  draw(view: View): void {
    const { gl } = this;
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    this.mesh.draw(view);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
  }
}
