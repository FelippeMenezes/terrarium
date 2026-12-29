import type { Layout } from '../sim/layout';
import { FLOORS, MODULE_WIDTH } from '../sim/map';
import { createRandom } from '../sim/random';
import { type Color, ColorMesh, hex, type Placement } from './ColorMesh';
import { GLASS, type Deck, glassDecks, glassJoints, glassWalls, type GlassWall, JOINT, type Joint, JOINT_HALF, onRoof } from './glass';
import type { View } from './gl';
import {
  BOARD_THICKNESS, FLOOR_HEIGHT, floorY, GLASS_THICKNESS, GLASS_RECESS, GRAVEL_HEIGHT, MAP_HEIGHT, MAP_WIDTH, ROOM_INNER, SIDE_MARGIN, TOP_MARGIN, WALL_WIDTH,
} from './rooms';

// O aquário em si: a moldura de metal, o cascalho do fundo e o vidro entre os andares e em cima do primeiro.

const BOTTOM = MAP_HEIGHT + GRAVEL_HEIGHT;
const [LEFT, RIGHT] = [-SIDE_MARGIN, MAP_WIDTH + SIDE_MARGIN];
const TOP = -TOP_MARGIN;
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

/** Quanto uma peça de vidro avança para cobrir a frente das tábuas, que ficam 4 à frente do vidro. */
const OVER_BOARD = GLASS_RECESS + 0.4;

export class Tank3D {
  private readonly frame: ColorMesh;
  private readonly gravel: ColorMesh;
  private readonly glass: ColorMesh;
  private readonly joint: ColorMesh;
  private readonly shine: ColorMesh;
  private readonly joints: Joint[];
  /** Vidros em pé, com o lugar de cada um. São 4 moldes: ao lado de uma sala de vidro, tomam o lugar da tábua. */
  private readonly panes: { mesh: ColorMesh; walls: GlassWall[] }[];
  private readonly decks: ColorMesh | null;

  constructor(private readonly gl: WebGLRenderingContext, private readonly layout: Layout) {
    this.frame = buildFrame(gl);
    this.gravel = buildGravel(gl);
    this.glass = buildGlass(gl);
    this.joint = buildJoint(gl);
    this.shine = buildShine(gl);
    const joints = glassJoints(layout);
    this.joints = [...onRoof(joints), ...joints];
    const walls = glassWalls(layout);
    this.panes = [false, true].flatMap((left) => [false, true].map((right) => ({
      mesh: buildPane(gl, left, right), walls: walls.filter(({ bare }) => bare[0] === left && bare[1] === right),
    })));
    const decks = glassDecks(layout);
    this.decks = decks.length ? buildDecks(gl, decks) : null;
  }

  drawFrame(view: View): void {
    this.frame.draw(view);
  }

  drawGravel(view: View): void {
    // Quase nunca aparece, e tem milhares de triângulos.
    if (view.y + view.height / 2 > MAP_HEIGHT - 40) this.gravel.draw(view);
  }

  /** Placas de vidro entre os andares, com as emendas e os reflexos nas salas. */
  drawGlass(view: View): void {
    const { gl, layout } = this;
    // O andar -1 é o vidro em cima do aquário.
    const first = Math.max(-1, Math.floor((view.y - view.height / 2) / FLOOR_HEIGHT) - 1);
    const last = Math.min(FLOORS - 1, Math.floor((view.y + view.height / 2) / FLOOR_HEIGHT));
    const seen = (left: number, floor: number, width: number) => floor >= first && floor <= last
      && left < view.x + view.width / 2 + 30 && left + width > view.x - view.width / 2 - 30;
    const at = (x: number, floor: number): Placement => ({ x, y: floorY(floor) + BOARD_THICKNESS });

    const plates: Placement[] = [];
    for (let floor = first; floor <= last; floor++) plates.push(at(0, floor));
    const joints = this.joints.filter(({ x, floor }) => seen(x - JOINT_HALF, floor, JOINT_HALF * 2))
      .map(({ x, floor }) => at(x, floor));
    const shines: Placement[] = [];
    for (const { left, width, modules, floor: storey } of layout.rooms) {
      for (const floor of storey === 0 ? [-1, 0] : [storey]) {
        if (!seen(left, floor, width)) continue;
        for (let i = 0; i < modules; i++) {
          // Muda de lugar de uma sala para outra, para a repetição não saltar aos olhos.
          const shift = (((floor + 4) * 5 + i * 3 + left / MODULE_WIDTH) % 4) * 45;
          shines.push(at(left + i * MODULE_WIDTH + 40 + shift, floor));
        }
      }
    }
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    this.glass.draw(view, plates);
    this.joint.draw(view, joints);
    this.shine.draw(view, shines);
    // Um andar a mais: a emenda de cima fica no teto, que é da laje do andar de cima.
    this.decks?.draw(view);
    for (const { mesh, walls } of this.panes) {
      const near = walls.filter(({ x, floor }) => [floor, floor - 1].some((storey) => seen(x - WALL_WIDTH, storey, WALL_WIDTH * 2)));
      if (near.length) mesh.draw(view, near.map(({ x, floor }) => ({ x, y: floorY(floor) })));
    }
    gl.disable(gl.BLEND);
  }
}

/** Faixas horizontais de cor, entre a tábua do piso e a do teto de baixo. */
class GlassPart {
  private readonly points: number[] = [];
  private readonly colors: number[] = [];
  private readonly indices: number[] = [];

  /** `lift`: quanto fica à frente do vidro. */
  row(y: number, corners: [x: number, alpha: number][], color: Color, lift: number): void {
    for (const [x, alpha] of corners) {
      this.points.push(x, y, GLASS_RECESS - lift);
      this.colors.push(...color, alpha * 255);
    }
  }

  /** Retângulo, ou losango se `slant` descer o lado esquerdo, com uma cor e uma opacidade por canto. */
  patch(
    [left, right]: [number, number], [top, bottom]: [number, number], lift: number,
    corners: [topLeft: Color, topRight: Color, bottomRight: Color, bottomLeft: Color],
    [above, below]: [number, number] = [1, 1], slant = 0,
  ): void {
    const at = this.points.length / 3;
    const ends = [[left, top + slant, above], [right, top, above], [right, bottom, below], [left, bottom + slant, below]] as const;
    ends.forEach(([x, y, alpha], i) => {
      this.points.push(x, y, GLASS_RECESS - lift);
      this.colors.push(...corners[i]!, alpha * 255);
    });
    this.indices.push(at, at + 1, at + 2, at, at + 2, at + 3);
  }

  /** Risco de luz inclinado, de cima a baixo. */
  slash(left: number, wide: number, [top, bottom]: [number, number], lift: number, color: Color, alpha: number): void {
    for (const [y, slant] of [[top, bottom - top], [bottom, 0]] as const) {
      const at = left + slant;
      this.row(y, [[at, 0], [at + 3, alpha], [at + wide - 3, alpha * 0.6], [at + wide, 0]], color, lift);
    }
    this.join(4);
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
    part.row(at * GLASS_THICKNESS, [[LEFT, 1], [RIGHT, 1]], hex(color), 0);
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
      part.row(GLASS_THICKNESS, edges, hex(bottom), 0.3);
      part.join(2);
    }
  }
  return part.build(gl);
}

/**
 * O vidro em pé de uma parede, do vidro de baixo até o de cima, e as duas emendas, que passam na frente
 * das tábuas do piso e do teto. Alturas a partir do piso, para baixo. `bareLeft` e `bareRight`: há uma sala de vidro
 * daquele lado, e ali o vidro avança até onde estaria a tábua.
 */
function buildPane(gl: WebGLRenderingContext, bareLeft: boolean, bareRight: boolean): ColorMesh {
  const part = new GlassPart();
  const [left, right] = [-GLASS_THICKNESS / 2 - (bareLeft ? BOARD_THICKNESS : 0), GLASS_THICKNESS / 2 + (bareRight ? BOARD_THICKNESS : 0)];
  const width = right - left;
  // Mais largo, passa na frente da tábua, que ainda está na malha da sala
  const lift = bareLeft || bareRight ? OVER_BOARD : 0;
  const [top, bottom] = [-ROOM_INNER.height - BOARD_THICKNESS, BOARD_THICKNESS];
  for (let i = 1; i < GLASS.length; i++) {
    const [[from, a], [to, b]] = [GLASS[i - 1]!, GLASS[i]!];
    const [start, end] = [hex(a), hex(b)];
    part.patch([left + from * width, left + to * width], [top, bottom], lift, [start, end, end, start]);
  }
  // O mesmo reflexo inclinado do vidro deitado
  const white: Color = [255, 255, 255];
  for (const [from, tall, alpha] of [[30, 36, 0.3], [84, 9, 0.2]] as const) {
    const at = top + from;
    for (const [y, end, a, b] of [[at, at + 3, 0, alpha], [at + 3, at + tall - 3, alpha, alpha * 0.6], [at + tall - 3, at + tall, alpha * 0.6, 0]] as const) {
      part.patch([left, right], [y, end], lift + 0.2, [white, white, white, white], [a, b], width);
    }
  }
  // Emendas: as do vidro deitado, viradas
  for (const middle of [top + BOARD_THICKNESS / 2, bottom - BOARD_THICKNESS / 2]) {
    for (const [from, to, light, dark] of JOINT) {
      const shade = (y: number): Color => {
        const t = (y + JOINT_HALF) / (JOINT_HALF * 2);
        const [a, b] = [hex(light), hex(dark)];
        return a.map((c, i) => c + (b[i]! - c) * t) as Color;
      };
      for (const [y, end] of [[-to, -from], [from, to]] as const) {
        const [a, b] = [shade(y), shade(end)];
        part.patch([left, right], [middle + y, middle + end], OVER_BOARD + 0.4, [a, a, b, b]);
      }
    }
  }
  return part.build(gl);
}

/** O piso e o teto das salas de vidro: um vidro só, da grossura do vidro mais a da tábua, com os reflexos. */
function buildDecks(gl: WebGLRenderingContext, decks: Deck[]): ColorMesh {
  const part = new GlassPart();
  const tall = GLASS_THICKNESS + BOARD_THICKNESS;
  const white: Color = [255, 255, 255];
  for (const { left, width, floor, at } of decks) {
    const top = at === 'floor' ? floorY(floor) : floorY(floor - 1) + BOARD_THICKNESS;
    for (let i = 1; i < GLASS.length; i++) {
      const [[from, a], [to, b]] = [GLASS[i - 1]!, GLASS[i]!];
      const [start, end] = [hex(a), hex(b)];
      part.patch([left, left + width], [top + from * tall, top + to * tall], OVER_BOARD, [start, start, end, end]);
    }
    for (let x = left + 40; x + tall + 70 < left + width; x += MODULE_WIDTH * 0.8) {
      for (const [from, wide, alpha] of [[0, 36, 0.34], [60, 9, 0.24]] as const) part.slash(x + from, wide, [top + 2, top + tall - 2], OVER_BOARD + 0.2, white, alpha);
    }
  }
  return part.build(gl);
}

/** Reflexo inclinado: um largo e, ao lado, um fino. */
function buildShine(gl: WebGLRenderingContext): ColorMesh {
  const part = new GlassPart();
  const white: Color = [255, 255, 255];
  for (const [from, wide, alpha] of [[0, 36, 0.34], [60, 9, 0.24]] as const) part.slash(from, wide, [2, GLASS_THICKNESS - 2], 0.5, white, alpha);
  return part.build(gl);
}

function buildFrame(gl: WebGLRenderingContext): ColorMesh {
  const points: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  SIDES.forEach((light, side) => {
    PROFILE.forEach(([out, depth, color], i) => {
      const corners = [
        [LEFT - out, TOP - out], [RIGHT + out, TOP - out], [RIGHT + out, BOTTOM + out], [LEFT - out, BOTTOM + out],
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
  const back = [[LEFT, MAP_HEIGHT], [RIGHT, MAP_HEIGHT], [RIGHT, BOTTOM], [LEFT, BOTTOM]]
    .map(([x, y]) => vertex(x!, y!, 6, soil, 1));
  indices.push(back[0]!, back[1]!, back[2]!, back[0]!, back[2]!, back[3]!);

  const SIDES_OF_PEBBLE = 7;
  const rows = Math.ceil(GRAVEL_HEIGHT / PEBBLE) + 1;
  for (let row = 0; row < rows; row++) {
    for (let x = LEFT + (row % 2 ? PEBBLE / 2 : 0); x <= RIGHT; x += PEBBLE) {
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
