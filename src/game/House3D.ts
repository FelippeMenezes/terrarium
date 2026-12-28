import {
  createBuffer, createProgram, PROJECT, useAttributes, useProgram, type Program, type View,
} from './gl';
import { HOUSE_ABOVE, HOUSE_DEPTH, HOUSE_SIDE } from './house';
import { GRAVEL_HEIGHT, MAP_HEIGHT, MAP_WIDTH } from './rooms';

// A casa em volta do aquário, em 3D: parede, rodapé, interruptor, tomada e o desenho de
// criança. Não usa nenhuma imagem: cor, luz e sombra ficam prontas em cada vértice.

const VERTEX = `
  attribute vec3 aPoint;
  attribute vec4 aColor;
  varying vec4 vColor;
  ${PROJECT}
  void main() {
    gl_Position = project(aPoint, aPoint.z);
    vColor = aColor;
  }`;
const FRAGMENT = `
  precision mediump float;
  varying vec4 vColor;
  void main() { gl_FragColor = vColor; }`;

type Vec3 = [number, number, number];
type Point = [x: number, y: number];
type Color = [red: number, green: number, blue: number];
/** x, y e profundidade (3 x Float32) e cor com opacidade (4 x Uint8). */
const STRIDE = 16;

const LEFT = -HOUSE_SIDE;
const RIGHT = MAP_WIDTH + HOUSE_SIDE;
const TOP = -HOUSE_ABOVE;
const BOTTOM = MAP_HEIGHT + HOUSE_ABOVE;

/** Um abajur, no alto à esquerda, clareia a parede; longe dele, a sala está na penumbra. */
const LAMP: Point = [LEFT + (RIGHT - LEFT) * 0.36, TOP + 500];
const LAMP_REACH = 6400;
/** De onde vem a luz nos relevos: esquerda, de cima, da frente. */
const SUN: Vec3 = [-0.5, -0.62, -0.6];

const clamp = (value: number) => Math.min(1, Math.max(0, value));

const hex = (color: string): Color => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16)) as Color;

/** Junta as peças, na ordem em que são pintadas: a de trás primeiro. */
class Builder {
  readonly points: number[] = [];
  readonly colors: number[] = [];
  readonly indices: number[] = [];

  /** `normal` com y para baixo e profundidade para longe. Padrão: de frente para o vidro. */
  vertex([x, y]: Point, lift: number, color: Color, normal: Vec3 = [0, 0, -1], alpha = 1): number {
    const far = clamp(Math.hypot(x - LAMP[0], y - LAMP[1]) / LAMP_REACH);
    const glow = 1 - far * far * (3 - 2 * far);
    const facing = Math.max(0, normal[0] * SUN[0] + normal[1] * SUN[1] + normal[2] * SUN[2]);
    const light = 0.5 + facing * 0.83;
    // Perto do abajur, luz quente; longe, azulada e fraca.
    const tint: Color = [0.5 + glow * 0.62, 0.52 + glow * 0.52, 0.6 + glow * 0.26];
    this.points.push(x, y, HOUSE_DEPTH - lift);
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
  const baseboard = MAP_HEIGHT + GRAVEL_HEIGHT + 190;
  const ROWS = 16;
  for (let x = LEFT; x < RIGHT; x += 260) {
    build.panel(x, x + 130, TOP, baseboard, 0, hex('#7d9d92'), ROWS);
    build.panel(x + 130, x + 260, TOP, baseboard, 0, hex('#6c8c83'), ROWS);
    build.panel(x + 124, x + 136, TOP, baseboard, 0, hex('#b3b896'), ROWS);
  }

  // Sombra do aquário na parede. Entra bem atrás dele, porque a perspectiva a desloca.
  const dark = (x: number, y: number, alpha: number) =>
    build.vertex([x, y], 0, [8, 8, 16], undefined, alpha);
  for (const [inside, edge, end] of [[500, -40, -260], [MAP_WIDTH - 500, MAP_WIDTH + 60, MAP_WIDTH + 420]] as const) {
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
    build.panel(x, end, baseboard - 34, baseboard, 0, hex('#4f665f'));
    build.panel(x, end, baseboard, baseboard + 16, 34, hex('#efe7d3'), 1, [0, -0.9, -0.44]);
    build.panel(x, end, baseboard + 16, baseboard + 44, 34, hex('#efe7d3'));
    build.panel(x, end, baseboard + 44, baseboard + 58, 26, hex('#efe7d3'), 1, [0, 0.8, -0.6]);
    build.panel(x, end, baseboard + 58, baseboard + 230, 26, hex('#e9e1cd'));
    build.panel(x, end, baseboard + 230, BOTTOM, 26, hex('#6b4128'));
  }
}

/** Espelho de plástico com dois parafusos: a base do interruptor e a da tomada. */
function addPlate(build: Builder, x: number, y: number, width: number, height: number): void {
  const plate = roundedBox(x, y, width, height, 40);
  build.shadow(plate, 42);
  build.slab(plate, 0, 24, 14, hex('#f3ecda'));
  for (const screw of [y + 52, y + height - 52]) {
    build.slab(circle(x + width / 2, screw, 15), 24, 29, 4, hex('#c9c2b2'));
    build.panel(x + width / 2 - 11, x + width / 2 + 11, screw - 2.5, screw + 2.5, 29, hex('#6f695d'));
  }
}

function addSwitch(build: Builder, x: number, y: number): void {
  addPlate(build, x, y, 420, 640);
  build.slab(roundedBox(x + 128, y + 170, 164, 300, 16), 24, 27, 3, hex('#b5ac97'));
  // A tecla é uma gangorra: a metade de cima está apertada.
  const [left, right, top, middle, bottom] = [x + 138, x + 282, y + 180, y + 320, y + 460];
  const white = hex('#fffaf0');
  build.panel(left, right, top, middle, 32, white, 1, [0, -0.28, -0.96]);
  build.panel(left, right, middle, bottom, 32, white, 1, [0, 0.3, -0.95]);
  build.panel(left, right, bottom - 14, bottom, 40, hex('#d8d0bd'));
}

/** Tomada brasileira: rebaixo de seis lados e três furos redondos. */
function addOutlet(build: Builder, x: number, y: number): void {
  addPlate(build, x, y, 420, 420);
  const [cx, cy] = [x + 210, y + 210];
  const hexagon: Point[] = [[-104, 0], [-62, -56], [62, -56], [104, 0], [62, 56], [-62, 56]]
    .map(([dx, dy]) => [cx + dx!, cy + dy!]);
  build.slab(grow(hexagon, 9), 24, 30, 5, hex('#f3ecda'));
  build.fill(hexagon.map((point) => build.vertex(point, 26, hex('#bdb49f'))));
  for (const [dx, dy] of [[-52, 0], [0, 16], [52, 0]] as const) {
    build.fill(circle(cx + dx, cy + dy, 15, 14).map((point) => build.vertex(point, 26, hex('#2b2620'))));
  }
}

/** Desenho de criança, meio torto, preso com fita. O papel se solta da parede embaixo. */
function addDrawing(build: Builder, x: number, y: number): void {
  const [cos, sin] = [Math.cos(-0.07), Math.sin(-0.07)];
  const at = (px: number, py: number): Point => [x + px * cos - py * sin, y + px * sin + py * cos];
  const [width, height, rows] = [520, 680, 8];
  /** Quanto o papel se afasta da parede em cada altura. */
  const lift = (py: number) => 3 + 46 * (clamp(py / height) ** 3);

  build.shadow([at(20, 90), at(width - 10, 90), at(width + 6, height), at(10, height)], 46, 0.4);
  let previous: [number, number] | null = null;
  for (let i = 0; i <= rows; i++) {
    const py = (height * i) / rows;
    const curl: Vec3 = [0, -0.55 * (i / rows) ** 2, -Math.sqrt(1 - (0.55 * (i / rows) ** 2) ** 2)];
    const row: [number, number] = [
      build.vertex(at(0, py), lift(py), hex('#f8f2e0'), curl),
      build.vertex(at(width, py), lift(py), hex('#f8f2e0'), curl),
    ];
    if (previous) build.indices.push(previous[0], previous[1], row[1], previous[0], row[1], row[0]);
    previous = row;
  }

  /** Traço de giz de cera, que acompanha a curva do papel. */
  const stroke = (color: Color, thickness: number, line: Point[]) => {
    for (let i = 1; i < line.length; i++) {
      const [[ax, ay], [bx, by]] = [line[i - 1]!, line[i]!];
      const size = Math.hypot(bx - ax, by - ay) || 1;
      const [ux, uy] = [((bx - ax) / size) * thickness * 0.5, ((by - ay) / size) * thickness * 0.5];
      build.fill(([
        [ax - ux - uy, ay - uy + ux], [ax - ux + uy, ay - uy - ux],
        [bx + ux + uy, by + uy - ux], [bx + ux - uy, by + uy + ux],
      ] as Point[]).map(([px, py]) => build.vertex(at(px, py), lift(py) + 1, color)));
    }
  };
  const red = hex('#d9583f');
  stroke(red, 20, [[120, 330], [390, 330], [390, 560], [120, 560], [120, 330]]);
  stroke(red, 20, [[90, 340], [255, 190], [420, 340]]);
  stroke(hex('#3f7fb5'), 16, [[225, 560], [225, 450], [290, 450], [290, 560]]);
  stroke(hex('#5fa04e'), 18, [[50, 600], [150, 592], [260, 604], [370, 594], [470, 602]]);
  const sun = circle(420, 105, 44, 14);
  stroke(hex('#e8b430'), 16, [...sun, sun[0]!]);
  build.fill([at(175, -36), at(350, -36), at(350, 44), at(175, 44)]
    .map((point) => build.vertex(point, 6, hex('#e6d28c'), undefined, 0.85)));
}

export class House3D {
  private readonly program: Program;
  private readonly vertices: WebGLBuffer;
  private readonly indices: WebGLBuffer;
  private readonly count: number;

  constructor(private readonly gl: WebGLRenderingContext) {
    const build = new Builder();
    addWall(build);
    addSwitch(build, MAP_WIDTH + 560, 900);
    addOutlet(build, MAP_WIDTH + 560, MAP_HEIGHT - 900);
    addDrawing(build, -1150, 1500);

    const total = build.points.length / 3;
    const data = new ArrayBuffer(total * STRIDE);
    const floats = new Float32Array(data);
    const bytes = new Uint8Array(data);
    for (let i = 0; i < total; i++) {
      floats.set(build.points.slice(i * 3, i * 3 + 3), i * 4);
      bytes.set(build.colors.slice(i * 4, i * 4 + 4), i * STRIDE + 12);
    }
    this.program = createProgram(gl, VERTEX, FRAGMENT, ['aPoint', 'aColor']);
    this.vertices = createBuffer(gl, gl.ARRAY_BUFFER, bytes);
    this.indices = createBuffer(gl, gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(build.indices));
    this.count = build.indices.length;
  }

  /** Fica atrás de tudo, então dispensa o teste de profundidade: vale a ordem das peças. */
  draw(view: View): void {
    const { gl } = this;
    useProgram(gl, this.program, view);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vertices);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indices);
    useAttributes(gl, STRIDE, [[3, gl.FLOAT, false, 0], [4, gl.UNSIGNED_BYTE, true, 12]]);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
  }
}
