import type { Layout } from '../sim/layout';
import { FLOORS, MODULE_WIDTH } from '../sim/map';
import { createRandom } from '../sim/random';
import { type Color, ColorMesh, hex, type Placement } from './ColorMesh';
import type { View } from './gl';
import { FLOOR_HEIGHT, FLOOR_LIP, floorY, GRAVEL_HEIGHT, MAP_HEIGHT, MAP_WIDTH, SLAB_HEIGHT } from './rooms';

// O aquário em si: a moldura de metal, o cascalho do fundo e o vidro entre os andares.

const BOTTOM = MAP_HEIGHT + GRAVEL_HEIGHT;
/** A moldura fica à frente do vidro. */
const FRAME_FRONT = -48;

/** Perfil da moldura, de fora para dentro: distância até a borda do mapa, profundidade e cor. */
const PROFILE: [out: number, depth: number, color: string][] = [
  [58, -20, '#20272c'], [53, -40, '#8d9aa0'], [46, FRAME_FRONT, '#6a777d'], [24, FRAME_FRONT, '#38424a'],
  [9, FRAME_FRONT, '#6f7c82'], [4, FRAME_FRONT, '#c9e6ea'], [0, -45, '#8fa9ae'],
  // Lado de dentro, que vai até atrás do vidro
  [0, -44, '#2b363b'], [0, 40, '#151c20'],
];
/** Claridade de cada lado: em cima, direita, embaixo e esquerda. */
const SIDES = [1.08, 0.86, 0.8, 1];

const PEBBLES = ['#8f857e', '#b3a78f', '#7d726c', '#c4c0b8', '#5fa0a8', '#5fa0a8'].map(hex);
/** Distância média entre as pedrinhas: cascalho de 1,5 a 2 cm. Menor que isso, pesa demais. */
const PEBBLE = 12;

/** Filete de madeira acima e abaixo do vidro: o piso de uma sala e o teto da outra. */
const LIP = 3;
const GLASS_HEIGHT = SLAB_HEIGHT - LIP * 2;
/** Cores do vidro, de cima para baixo: bordas claras e miolo mais escuro. */
const GLASS: [at: number, color: string][] = [
  [0, '#e9fffb'], [0.06, '#a5dcd8'], [0.13, '#5fa9ab'], [0.5, '#3d7f86'], [0.85, '#5a9fa3'],
  [0.94, '#93cfcc'], [1, '#2c5a61'],
];

/** Emenda das placas, no meio de cada elevador: trechos a partir do centro, com a cor em cima e embaixo. */
const JOINT: [from: number, to: number, top: string, bottom: string][] = [
  [7, 9, '#f4fffd', '#a5dcd8'], // quina polida do vidro
  [5.5, 7, '#1f474d', '#1f474d'], // vão entre o vidro e o metal
  [1, 5.5, '#d3dade', '#7b878d'], // perfil de metal
  [0, 1, '#23292d', '#23292d'], // risco no meio
];

export class Tank3D {
  private readonly frame: ColorMesh;
  private readonly gravel: ColorMesh;
  private readonly glass: ColorMesh;
  private readonly joint: ColorMesh;
  private readonly shine: ColorMesh;

  constructor(private readonly gl: WebGLRenderingContext, private readonly layout: Layout) {
    this.frame = buildFrame(gl);
    this.gravel = buildGravel(gl);
    this.glass = buildGlass(gl);
    this.joint = buildJoint(gl);
    this.shine = buildShine(gl);
  }

  drawFrame(view: View): void {
    this.frame.draw(view);
  }

  drawGravel(view: View): void {
    // Quase nunca aparece, e tem milhares de triângulos.
    if (view.y + view.height / 2 > MAP_HEIGHT - 40) this.gravel.draw(view);
  }

  /** Placas de vidro entre os andares, com a emenda em cada elevador e os reflexos nas salas. */
  drawGlass(view: View): void {
    const { gl, layout } = this;
    const first = Math.max(0, Math.floor((view.y - view.height / 2) / FLOOR_HEIGHT) - 1);
    const last = Math.min(FLOORS - 1, Math.floor((view.y + view.height / 2) / FLOOR_HEIGHT));
    const seen = (left: number, floor: number, width: number) => floor >= first && floor <= last
      && left < view.x + view.width / 2 + 30 && left + width > view.x - view.width / 2 - 30;
    const at = (x: number, floor: number): Placement => ({ x, y: floorY(floor) + LIP });

    const plates: Placement[] = [];
    for (let floor = first; floor <= last; floor++) plates.push(at(0, floor));
    const joints = layout.elevators.filter(({ x, floor }) => seen(x - 9, floor, 18)).map(({ x, floor }) => at(x, floor));
    const shines: Placement[] = [];
    for (const { left, width, modules, floor } of layout.rooms) {
      if (!seen(left, floor, width)) continue;
      for (let i = 0; i < modules; i++) {
        // Muda de lugar de uma sala para outra, para a repetição não saltar aos olhos.
        const shift = ((floor * 5 + i * 3 + left / MODULE_WIDTH) % 4) * 45;
        shines.push(at(left + i * MODULE_WIDTH + 40 + shift, floor));
      }
    }
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    this.glass.draw(view, plates);
    this.joint.draw(view, joints);
    this.shine.draw(view, shines);
    gl.disable(gl.BLEND);
  }
}

/** Faixas horizontais de cor, na frente da laje. */
class GlassPart {
  private readonly points: number[] = [];
  private readonly colors: number[] = [];
  private readonly indices: number[] = [];

  /** `lift`: quanto fica à frente do vidro. */
  row(y: number, corners: [x: number, alpha: number][], color: Color, lift: number): void {
    for (const [x, alpha] of corners) {
      this.points.push(x, y, -FLOOR_LIP - 0.5 - lift);
      this.colors.push(...color, alpha * 255);
    }
  }

  /** Liga as duas últimas linhas, de `count` pontos cada. */
  join(count: number): void {
    const at = this.points.length / 3 - count * 2;
    for (let i = 0; i < count - 1; i++) {
      this.indices.push(at + i, at + i + 1, at + count + i + 1, at + i, at + count + i + 1, at + count + i);
    }
  }

  build(gl: WebGLRenderingContext): ColorMesh {
    return new ColorMesh(gl, this.points, this.colors, this.indices);
  }
}

/** O degradê de um vidro grosso visto de lado. */
function buildGlass(gl: WebGLRenderingContext): ColorMesh {
  const part = new GlassPart();
  GLASS.forEach(([at, color], i) => {
    part.row(at * GLASS_HEIGHT, [[0, 1], [MAP_WIDTH, 1]], hex(color), 0);
    if (i > 0) part.join(2);
  });
  return part.build(gl);
}

function buildJoint(gl: WebGLRenderingContext): ColorMesh {
  const part = new GlassPart();
  for (const [from, to, top, bottom] of JOINT) {
    for (const side of [-1, 1]) {
      const edges: [number, number][] = [[side * from, 1], [side * to, 1]];
      part.row(0, edges, hex(top), 0.3);
      part.row(GLASS_HEIGHT, edges, hex(bottom), 0.3);
      part.join(2);
    }
  }
  return part.build(gl);
}

/** Reflexo inclinado: um largo e, ao lado, um fino. */
function buildShine(gl: WebGLRenderingContext): ColorMesh {
  const part = new GlassPart();
  const white: Color = [255, 255, 255];
  for (const [from, width, alpha] of [[0, 36, 0.34], [60, 9, 0.24]] as const) {
    for (const [y, slant] of [[2, GLASS_HEIGHT], [GLASS_HEIGHT - 2, 0]] as const) {
      const left = from + slant;
      part.row(y, [[left, 0], [left + 3, alpha], [left + width - 3, alpha * 0.6], [left + width, 0]], white, 0.5);
    }
    part.join(4);
  }
  return part.build(gl);
}

function buildFrame(gl: WebGLRenderingContext): ColorMesh {
  const points: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  SIDES.forEach((light, side) => {
    PROFILE.forEach(([out, depth, color], i) => {
      const corners = [
        [-out, -out], [MAP_WIDTH + out, -out], [MAP_WIDTH + out, BOTTOM + out], [-out, BOTTOM + out],
      ] as const;
      const at = points.length / 3;
      for (const [x, y] of [corners[side]!, corners[(side + 1) % 4]!]) {
        points.push(x, y, depth);
        colors.push(...hex(color).map((c) => Math.min(255, c * light)), 255);
      }
      if (i > 0) indices.push(at - 2, at - 1, at + 1, at - 2, at + 1, at);
    });
  });
  return new ColorMesh(gl, points, colors, indices);
}

/** Pedrinhas encostadas no vidro: cada uma é uma cúpula de poucos lados. */
function buildGravel(gl: WebGLRenderingContext): ColorMesh {
  const points: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const random = createRandom(7);
  const vertex = (x: number, y: number, depth: number, color: Color, light: number) => {
    points.push(x, y, depth);
    colors.push(...color.map((c) => Math.min(255, c * light)), 255);
    return points.length / 3 - 1;
  };

  const soil = hex('#3a342e');
  const back = [[0, MAP_HEIGHT], [MAP_WIDTH, MAP_HEIGHT], [MAP_WIDTH, BOTTOM], [0, BOTTOM]]
    .map(([x, y]) => vertex(x!, y!, 6, soil, 1));
  indices.push(back[0]!, back[1]!, back[2]!, back[0]!, back[2]!, back[3]!);

  const SIDES_OF_PEBBLE = 7;
  const rows = Math.ceil(GRAVEL_HEIGHT / PEBBLE) + 1;
  for (let row = 0; row < rows; row++) {
    for (let x = row % 2 ? PEBBLE / 2 : 0; x <= MAP_WIDTH; x += PEBBLE) {
      const cx = x + (random() - 0.5) * 5;
      const cy = MAP_HEIGHT + row * PEBBLE + (random() - 0.5) * 5;
      const [wide, tall] = [6.4 + random() * 2.8, 5 + random() * 2.8];
      const tilt = random() * Math.PI;
      // Mais fundo, chega menos luz.
      const shade = (0.8 + random() * 0.35) * (1 - (0.3 * (cy - MAP_HEIGHT)) / GRAVEL_HEIGHT);
      const color = PEBBLES[Math.floor(random() * PEBBLES.length)]!;
      const depth = -random() * 3;
      const ring = (size: number, forward: number, lit: number) =>
        Array.from({ length: SIDES_OF_PEBBLE }, (_, i) => {
          const angle = (i / SIDES_OF_PEBBLE) * Math.PI * 2;
          const [px, py] = [Math.cos(angle) * wide * size, Math.sin(angle) * tall * size];
          const [rx, ry] = [px * Math.cos(tilt) - py * Math.sin(tilt), px * Math.sin(tilt) + py * Math.cos(tilt)];
          // Luz de cima e da esquerda
          const facing = (-rx * 0.4 - ry * 0.9) / 7;
          return vertex(cx + rx, cy + ry, depth - forward, color, shade * (lit + facing * 0.35));
        });
      const outer = ring(1, 0, 0.55);
      const inner = ring(0.6, 3.5, 1);
      const top = vertex(cx, cy, depth - 4.6, color, shade * 1.12);
      for (let i = 0; i < SIDES_OF_PEBBLE; i++) {
        const j = (i + 1) % SIDES_OF_PEBBLE;
        indices.push(outer[i]!, outer[j]!, inner[j]!, outer[i]!, inner[j]!, inner[i]!);
        indices.push(inner[i]!, inner[j]!, top);
      }
    }
  }
  return new ColorMesh(gl, points, colors, indices);
}
