import { smooth } from '../../sim/math.ts';
import { BOARD_THICKNESS, DOOR_HEIGHT, PIPE_RADIUS, ROOM_INNER, STRIP_HALF } from '../scenery/rooms.ts';
import { type Color, hex, lit } from '../webgl/color.ts';
import { MeshBuilder } from '../webgl/Mesh.ts';

// A forma do cano do elevador em um andar, com as portas. É um molde só: Elevators3D o repete em cada andar.
//
// Os pontos são cilíndricos: ângulo em volta do cano (0 = de frente para o vidro, positivo = direita), raio e altura a
// partir do piso. Assim, abrir a porta é só somar ao ângulo.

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

const PVC = hex('#f0eee6');
const TRIM = hex('#9aa6ab');
const RUBBER = hex('#33383b');
const INSIDE = hex('#4b4f50');

type Vertex = [angle: number, radius: number, height: number];
/** As listas de pontos do cano, com a luz já calculada em cada um. */
class Mold extends MeshBuilder {
  /** Giro das próximas peças quando a porta abre. */
  slide: [left: number, right: number] = [0, 0];

  constructor() {
    super(5);
  }

  /** Um ponto do cano, dado por ângulo, raio e altura. */
  private point([angle, radius, height]: Vertex, color: Color, light: number): number {
    // Luz da esquerda e da frente, com um brilho estreito de plástico.
    const facing = Math.max(0, Math.cos(angle + 0.36));
    const shine = (0.5 + 0.46 * facing + 0.1 * facing ** 30) * (1 - 0.2 * smooth(height, TOP - 40, TOP));
    return this.vertex([angle, radius, height, ...this.slide], lit(color, shine * light));
  }

  /** Superfície entre duas linhas com o mesmo número de pontos. */
  strip(a: Vertex[], b: Vertex[], colorA: Color, colorB = colorA, lightA = 1, lightB = lightA): void {
    const from = a.map((point) => this.point(point, colorA, lightA));
    const to = b.map((point) => this.point(point, colorB, lightB));
    for (let i = 1; i < from.length; i++) {
      this.quad(from[i - 1]!, from[i]!, to[i]!, to[i - 1]!);
    }
  }

  /** Trecho de cilindro. */
  wall(from: number, to: number, radius: number, heights: number[], color: Color, light = 1): void {
    for (let i = 1; i < heights.length; i++) {
      this.strip(arc(from, to, radius, heights[i - 1]!), arc(from, to, radius, heights[i]!), color, color, light);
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

/** O cano de um andar, com a abertura das duas portas. */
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

/** Um andar inteiro do cano. Cada ponto leva ângulo, raio, altura e o quanto gira com cada porta. */
export function buildStorey(): MeshBuilder {
  const mold = new Mold();
  addPipe(mold);
  addCollar(mold);
  addDoors(mold);
  return mold;
}
