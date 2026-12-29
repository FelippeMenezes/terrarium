import type { Layout } from '../sim/layout';
import { type Color, COLOR_FRAGMENT, hex } from './ColorMesh';
import type { Doors } from './Doors';
import {
  createBuffer, createProgram, PROJECT, useAttributes, useProgram, type Program, type View,
} from './gl';
import { PipePrints } from './PipePrints';
import {
  BOARD_THICKNESS, DOOR_DEPTH, DOOR_HEIGHT, FLOOR_HEIGHT, floorY, PIPE_RADIUS, ROOM_INNER, SHAFT_WIDTH, STRIP_HALF,
} from './rooms';

// Elevadores: canos de PVC com portas automáticas nas laterais, em 3D e sem imagem.
// Só a marca impressa neles usa uma textura (PipePrints.ts).
// O trecho de um andar é um molde só, desenhado uma vez para cada andar visível.
//
// Os pontos são cilíndricos: ângulo em volta do cano (0 = de frente para o vidro, positivo =
// direita), raio e altura a partir do piso. Assim, abrir a porta é só somar ao ângulo.

const VERTEX = `
  attribute vec3 aPoint;  // ângulo, raio, altura
  attribute vec2 aSlide;  // quanto gira com a porta esquerda e com a direita abertas
  attribute vec4 aColor;
  uniform vec2 uPlace;    // meio do cano e altura do piso
  uniform vec2 uOpen;     // abertura das portas esquerda e direita
  uniform float uDepth;   // do vidro ao meio do cano
  varying vec4 vColor;
  ${PROJECT}
  void main() {
    float angle = aPoint.x + dot(aSlide, uOpen);
    float depth = uDepth - cos(angle) * aPoint.y;
    gl_Position = project(vec3(uPlace.x + sin(angle) * aPoint.y, uPlace.y - aPoint.z, depth), depth);
    vColor = aColor;
  }`;
/** Ponto e giro (5 x Float32) e cor (4 x Uint8). */
const STRIDE = 24;

/** Altura livre acima do piso. */
const TOP = ROOM_INNER.height;
/** O cano vai de um vidro ao outro: no elevador não há tábuas de piso nem de teto. */
const [LOWEST, HIGHEST] = [-BOARD_THICKNESS, TOP + BOARD_THICKNESS];
/** A abertura da porta, em ângulo, a partir da faixa fechada da frente. */
const DOOR_FROM = Math.asin(STRIP_HALF / PIPE_RADIUS);
const DOOR_TO = 2.2;
/** Onde as duas folhas se encontram. */
const DOOR_MIDDLE = 1.42;
const CORNER = 12;

/** Com mais andares que isto na tela, a marca teria poucos pixels: nem é desenhada. */
const PRINT_FLOORS = 14;

const PVC = hex('#f0eee6');
const TRIM = hex('#9aa6ab');
const RUBBER = hex('#33383b');
const INSIDE = hex('#4b4f50');

type Vertex = [angle: number, radius: number, height: number];
interface Part { first: number; count: number }

const smooth = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

class Mold {
  readonly points: number[] = [];
  readonly colors: number[] = [];
  readonly indices: number[] = [];
  /** Giro das próximas peças quando a porta abre. */
  slide: [left: number, right: number] = [0, 0];

  vertex([angle, radius, height]: Vertex, color: Color, light = 1): number {
    // Luz da esquerda e da frente, com um brilho estreito de plástico.
    const facing = Math.max(0, Math.cos(angle + 0.36));
    const lit = (0.5 + 0.46 * facing + 0.1 * facing ** 30) * (1 - 0.2 * smooth(TOP - 40, TOP, height));
    this.points.push(angle, radius, height, ...this.slide);
    this.colors.push(...color.map((c) => Math.min(255, c * lit * light)), 255);
    return this.points.length / 5 - 1;
  }

  /** Superfície entre duas linhas com o mesmo número de pontos. */
  strip(a: Vertex[], b: Vertex[], colorA: Color, colorB = colorA, lightA = 1, lightB = lightA): void {
    const from = a.map((point) => this.vertex(point, colorA, lightA));
    const to = b.map((point) => this.vertex(point, colorB, lightB));
    for (let i = 1; i < from.length; i++) {
      this.indices.push(from[i - 1]!, from[i]!, to[i]!, from[i - 1]!, to[i]!, to[i - 1]!);
    }
  }

  /** Trecho de cilindro. */
  wall(from: number, to: number, radius: number, heights: number[], color: Color, light = 1): void {
    for (let i = 1; i < heights.length; i++) {
      this.strip(
        arc(from, to, radius, heights[i - 1]!), arc(from, to, radius, heights[i]!), color, color, light,
      );
    }
  }
}

/** Pontos em volta do cano, a cada 10 graus ou menos. */
function arc(from: number, to: number, radius: number, height: number): Vertex[] {
  const steps = Math.max(1, Math.ceil(Math.abs(to - from) / 0.175));
  return Array.from({ length: steps + 1 }, (_, i) => [from + ((to - from) * i) / steps, radius, height]);
}

/** Contorno da abertura, de baixo até em cima e de volta, com cantos redondos. */
function doorway(side: -1 | 1, grow: number, radius: number): Vertex[] {
  const line: Vertex[] = [];
  const add = (edge: number, inward: 1 | -1, turn: number) => {
    const reach = CORNER - (CORNER + grow) * Math.cos(turn);
    line.push([
      side * (edge + (inward * reach) / PIPE_RADIUS), radius,
      DOOR_HEIGHT - CORNER + (CORNER + grow) * Math.sin(turn),
    ]);
  };
  line.push([side * (DOOR_FROM - grow / PIPE_RADIUS), radius, 0]);
  for (let i = 0; i <= 4; i++) add(DOOR_FROM, 1, (i / 4) * (Math.PI / 2));
  for (let angle = DOOR_FROM + 0.45; angle < DOOR_TO - 0.35; angle += 0.175) {
    line.push([side * angle, radius, DOOR_HEIGHT + grow]);
  }
  for (let i = 4; i >= 0; i--) add(DOOR_TO, -1, (i / 4) * (Math.PI / 2));
  line.push([side * (DOOR_TO + grow / PIPE_RADIUS), radius, 0]);
  return line;
}

function addPipe(mold: Mold): void {
  const heights = [LOWEST, 60, TOP - 40, TOP - 18, HIGHEST];
  mold.wall(-DOOR_FROM, DOOR_FROM, PIPE_RADIUS, heights, PVC);
  mold.wall(DOOR_TO, Math.PI * 2 - DOOR_TO, PIPE_RADIUS, heights, PVC, 0.8);
  // Por dentro, só o fundo aparece.
  mold.wall(DOOR_TO, Math.PI * 2 - DOOR_TO, PIPE_RADIUS - 1.5, [LOWEST, HIGHEST], INSIDE, 1.1);

  for (const side of [-1, 1] as const) {
    // Embaixo da porta
    mold.wall(side * DOOR_FROM, side * DOOR_TO, PIPE_RADIUS, [LOWEST, 0], PVC);
    const edge = doorway(side, 0, PIPE_RADIUS);
    // Do alto da abertura até o andar de cima
    const above = edge.slice(1, -1);
    let previous = above;
    for (const height of [TOP - 40, TOP - 18, HIGHEST]) {
      const next = above.map(([angle, radius]): Vertex => [angle, radius, height]);
      mold.strip(previous, next, PVC);
      previous = next;
    }
    // Forro escuro: pela porta aberta se vê o outro lado por dentro.
    const lining = above.map(([angle, radius, height]): Vertex => [angle, radius - 1.5, height]);
    mold.strip(lining, lining.map(([angle, radius]): Vertex => [angle, radius, HIGHEST]), INSIDE);
    const outer = doorway(side, 3, PIPE_RADIUS + 0.3);
    const front = doorway(side, 0, PIPE_RADIUS + 1.2);
    mold.strip(outer, front, TRIM, TRIM, 0.95, 1.2);
    mold.strip(front, doorway(side, 0, PIPE_RADIUS - 3), TRIM, TRIM, 0.7, 0.45);
  }
}

/** Luva que emenda um cano no outro, acima da porta, com um anel de borracha. */
function addCollar(mold: Mold): void {
  const ring = (radius: number, height: number) => arc(-Math.PI, Math.PI, radius, height);
  const [low, high] = [TOP - 26, TOP - 12];
  mold.strip(ring(PIPE_RADIUS, low), ring(PIPE_RADIUS + 2.6, low + 1), PVC, PVC, 0.6, 0.8);
  mold.strip(ring(PIPE_RADIUS + 2.6, low + 1), ring(PIPE_RADIUS + 2.6, high - 1), PVC, PVC, 0.9, 1);
  mold.strip(ring(PIPE_RADIUS + 2.6, high - 1), ring(PIPE_RADIUS, high), PVC, PVC, 1.06);
  mold.strip(ring(PIPE_RADIUS + 0.4, high), ring(PIPE_RADIUS + 0.4, high + 1.6), RUBBER);
}

/** Duas folhas por porta. Uma gira para a frente e a outra para o fundo, por dentro do cano. */
function addDoors(mold: Mold): void {
  const radius = PIPE_RADIUS - 2;
  const heights = [0, 14, DOOR_HEIGHT + 2];
  for (const side of [-1, 1] as const) {
    const leaves = [[DOOR_FROM - 0.06, DOOR_MIDDLE, -1], [DOOR_TO + 0.06, DOOR_MIDDLE, 1]] as const;
    for (const [edge, middle, turn] of leaves) {
      const angle = side * turn * (Math.abs(middle - edge) + 0.02);
      mold.slide = side < 0 ? [angle, 0] : [0, angle];
      const seal = middle + turn * 0.05;
      mold.wall(side * edge, side * seal, radius, heights, PVC);
      mold.wall(side * seal, side * middle, radius, heights, RUBBER);
      // Da cor do cano, a folha só se distingue pela borracha e por este friso, na altura da mão
      mold.wall(side * edge, side * seal, radius + 0.4, [44, 48], TRIM);
    }
  }
  mold.slide = [0, 0];
}

export class Elevators3D {
  private readonly program: Program;
  private readonly vertices: WebGLBuffer;
  private readonly indices: WebGLBuffer;
  /** Um andar do cano, com as portas. */
  private readonly storey: Part;
  private readonly prints: PipePrints;

  constructor(
    private readonly gl: WebGLRenderingContext, private readonly layout: Layout, private readonly doors: Doors,
  ) {
    const mold = new Mold();
    const part = (...build: ((mold: Mold) => void)[]): Part => {
      const first = mold.indices.length;
      for (const step of build) step(mold);
      return { first, count: mold.indices.length - first };
    };
    this.storey = part(addPipe, addCollar, addDoors);

    const total = mold.points.length / 5;
    const data = new ArrayBuffer(total * STRIDE);
    const floats = new Float32Array(data);
    const bytes = new Uint8Array(data);
    for (let i = 0; i < total; i++) {
      floats.set(mold.points.slice(i * 5, i * 5 + 5), i * 6);
      bytes.set(mold.colors.slice(i * 4, i * 4 + 4), i * STRIDE + 20);
    }
    this.prints = new PipePrints(gl, layout.elevators);
    this.program = createProgram(gl, VERTEX, COLOR_FRAGMENT, ['aPoint', 'aSlide', 'aColor']);
    this.vertices = createBuffer(gl, gl.ARRAY_BUFFER, bytes);
    this.indices = createBuffer(gl, gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(mold.indices));
  }

  draw(view: View): void {
    const { gl, doors } = this;
    useProgram(gl, this.program, view);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vertices);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indices);
    useAttributes(gl, STRIDE, [
      [3, gl.FLOAT, false, 0], [2, gl.FLOAT, false, 12], [4, gl.UNSIGNED_BYTE, true, 20],
    ]);
    gl.uniform1f(this.program.uniforms.uDepth!, DOOR_DEPTH);
    const visible = this.layout.elevators.filter(({ x, floor }) =>
      Math.abs(x - view.x) <= view.width / 2 + SHAFT_WIDTH
      && Math.abs((floor + 0.5) * FLOOR_HEIGHT - view.y) <= (view.height + FLOOR_HEIGHT) / 2);
    for (const { x, floor, doors: [left, right] } of visible) {
      this.place(this.storey, x, floorY(floor), doors.openness(left), doors.openness(right));
    }
    if (view.height < FLOOR_HEIGHT * PRINT_FLOORS) this.prints.draw(view, visible);
  }

  private place({ first, count }: Part, x: number, y: number, left = 0, right = 0): void {
    const { gl, program: { uniforms } } = this;
    gl.uniform2f(uniforms.uPlace!, x, y);
    gl.uniform2f(uniforms.uOpen!, left, right);
    gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, first * 2);
  }
}
