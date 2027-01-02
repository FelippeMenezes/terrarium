import type { Room } from '../../sim/aquarium/layout.ts';
import { createRandom } from '../../sim/random.ts';
import { boardUnder, hallFaces, hallShade, type HallFace } from '../scenery/glassHall.ts';
import { GLASS, JOINT, JOINT_HALF, type RimPart } from '../scenery/glass.ts';
import {
  BOARD_THICKNESS,
  GLASS_RECESS,
  GLASS_THICKNESS,
  GRAVEL_HEIGHT,
  MAP_HEIGHT,
  MAP_WIDTH,
  ROOM_INNER,
  SIDE_MARGIN,
  TOP_MARGIN,
} from '../scenery/rooms.ts';
import { type Color, hex, lit } from '../webgl/color.ts';
import { ColorMesh } from '../webgl/ColorMesh.ts';
import { MeshBuilder } from '../webgl/Mesh.ts';

// A forma do aquário em si: a moldura de metal, o cascalho do fundo e o vidro entre os andares. Quem decide onde cada
// peça aparece é o Tank3D.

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

/** Quanto uma peça avança para cobrir a frente das tábuas, que ficam 4 à frente do vidro. */
const OVER_BOARD = GLASS_RECESS + 0.4;

/** Faixas horizontais de cor, entre a tábua do piso e a do teto de baixo. */
class GlassShapes extends MeshBuilder {
  constructor() {
    super(3);
  }

  /** `lift`: quanto fica à frente do vidro. */
  row(y: number, corners: [x: number, alpha: number][], color: Color, lift: number): void {
    for (const [x, alpha] of corners) this.vertex([x, y, GLASS_RECESS - lift], color, alpha * 255);
  }

  /** Retângulo, ou losango se `slant` descer o lado esquerdo, com uma cor e uma opacidade por canto. */
  patch(
    [left, right]: [number, number], [top, bottom]: [number, number], lift: number,
    corners: [topLeft: Color, topRight: Color, bottomRight: Color, bottomLeft: Color],
    [above, below]: [number, number] = [1, 1], slant = 0,
  ): void {
    const ends = [
      [left, top + slant, above],
      [right, top, above],
      [right, bottom, below],
      [left, bottom + slant, below],
    ] as const;
    const [a, b, c, d] = ends.map(([x, y, alpha], i) => (
      this.vertex([x, y, GLASS_RECESS - lift], corners[i]!, alpha * 255))) as [number, number, number, number];
    this.quad(a, b, c, d);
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
    const at = this.vertexCount - count * 2;
    for (let i = 0; i < count - 1; i++) this.quad(at + i, at + i + 1, at + count + i + 1, at + count + i);
  }
}

/** O degradê de um vidro grosso visto de lado. */
export function buildGlass(gl: WebGLRenderingContext): ColorMesh {
  const part = new GlassShapes();
  GLASS.forEach(([at, color], i) => {
    part.row(at * GLASS_THICKNESS, [[LEFT, 1], [RIGHT, 1]], hex(color), 0);
    if (i > 0) part.join(2);
  });
  return new ColorMesh(gl, part);
}

/** A emenda de metal entre duas placas, com a quina polida do vidro de cada lado. */
export function buildJoint(gl: WebGLRenderingContext): ColorMesh {
  const part = new GlassShapes();
  for (const [from, to, top, bottom] of JOINT) {
    for (const side of [-1, 1]) {
      const edges: [number, number][] = [[side * from, 1], [side * to, 1]];
      part.row(0, edges, hex(top), 0.3);
      part.row(GLASS_THICKNESS, edges, hex(bottom), 0.3);
      part.join(2);
    }
  }
  return new ColorMesh(gl, part);
}

/**
 * O vidro em pé de uma parede, do vidro de baixo até o de cima, e as duas emendas, que passam na frente
 * das tábuas do piso e do teto. Alturas a partir do piso, para baixo.
 */
export function buildPane(gl: WebGLRenderingContext): ColorMesh {
  const part = new GlassShapes();
  const width = GLASS_THICKNESS;
  const [left, right] = [-width / 2, width / 2];
  const [top, bottom] = [-ROOM_INNER.height - BOARD_THICKNESS, BOARD_THICKNESS];
  for (let i = 1; i < GLASS.length; i++) {
    const [[from, a], [to, b]] = [GLASS[i - 1]!, GLASS[i]!];
    const [start, end] = [hex(a), hex(b)];
    part.patch([left + from * width, left + to * width], [top, bottom], 0, [start, end, end, start]);
  }
  // O mesmo reflexo inclinado do vidro deitado
  const white: Color = [255, 255, 255];
  for (const [from, tall, alpha] of [[30, 36, 0.3], [84, 9, 0.2]] as const) {
    const at = top + from;
    for (const [y, end, a, b] of [
      [at, at + 3, 0, alpha],
      [at + 3, at + tall - 3, alpha, alpha * 0.6],
      [at + tall - 3, at + tall, alpha * 0.6, 0],
    ] as const) {
      part.patch([left, right], [y, end], 0.2, [white, white, white, white], [a, b], width);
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
  return new ColorMesh(gl, part);
}

/** A beirada das salas de vidro: ver `glassRims`. */
export function buildRims(gl: WebGLRenderingContext, rims: RimPart[]): ColorMesh {
  const part = new MeshBuilder(3);
  for (const { corners, from, to } of rims) {
    const [a, b, c, d] = corners.map(([x, y], i) => (
      part.vertex([x, y, GLASS_RECESS - OVER_BOARD], hex(i < 2 ? from : to)))) as [number, number, number, number];
    part.quad(a, b, c, d);
  }
  return new ColorMesh(gl, part);
}

/** Todos os vãos de vidro em uma malha só: são poucas faces, e não há imagem nenhuma. */
export function buildHalls(gl: WebGLRenderingContext, halls: readonly Room[]): ColorMesh {
  const part = new MeshBuilder(3);
  const add = ({ corners, from, to }: HallFace) => {
    const [a, b, c, d] = corners.map((point, i) => {
      const [color, alpha] = i < 2 ? from : to;
      return part.vertex(point, hex(color), alpha * 255);
    }) as [number, number, number, number];
    part.quad(a, b, c, d);
  };
  for (const hall of halls) [...hallFaces(hall), ...hallShade(hall, false), boardUnder(hall)].forEach(add);
  return new ColorMesh(gl, part);
}

/** Reflexo inclinado: um largo e, ao lado, um fino. */
export function buildShine(gl: WebGLRenderingContext): ColorMesh {
  const part = new GlassShapes();
  const white: Color = [255, 255, 255];
  for (const [from, wide, alpha] of [[0, 36, 0.34], [60, 9, 0.24]] as const)
    part.slash(from, wide, [2, GLASS_THICKNESS - 2], 0.5, white, alpha);
  return new ColorMesh(gl, part);
}

/** A moldura de metal: o perfil dela, esticado em cada um dos quatro lados. */
export function buildFrame(gl: WebGLRenderingContext): ColorMesh {
  const shapes = new MeshBuilder(3);
  SIDES.forEach((light, side) => {
    PROFILE.forEach(([out, depth, color], i) => {
      const corners = [
        [LEFT - out, TOP - out], [RIGHT + out, TOP - out], [RIGHT + out, BOTTOM + out], [LEFT - out, BOTTOM + out],
      ] as const;
      const [from, to] = [corners[side]!, corners[(side + 1) % 4]!]
        .map(([x, y]) => shapes.vertex([x, y, depth], lit(hex(color), light))) as [number, number];
      // Liga esta linha do perfil à anterior
      if (i > 0) shapes.quad(from - 2, to - 2, to, from);
    });
  });
  return new ColorMesh(gl, shapes);
}

/** Pedrinhas encostadas no vidro: cada uma é uma cúpula de poucos lados. `raised`: onde elas sobem, no lugar da tábua. */
export function buildGravel(gl: WebGLRenderingContext, raised: { left: number; right: number }[]): ColorMesh {
  const shapes = new MeshBuilder(3);
  // Semente fixa: o cascalho é sempre o mesmo
  const random = createRandom(7);
  const vertex = (x: number, y: number, depth: number, color: Color, light: number) => (
    shapes.vertex([x, y, depth], lit(color, light)));

  const soil = (left: number, right: number, top: number, bottom: number, depth: number) => {
    const [a, b, c, d] = [[left, top], [right, top], [right, bottom], [left, bottom]]
      .map(([x, y]) => vertex(x!, y!, depth, hex('#3a342e'), 1)) as [number, number, number, number];
    shapes.quad(a, b, c, d);
  };
  soil(LEFT, RIGHT, MAP_HEIGHT, BOTTOM, 6);

  const SIDES_OF_PEBBLE = 7;
  /** `sink`: a altura média da pedrinha, a partir do alto do cascalho. */
  const pebble = (x: number, sink: number) => {
    const cx = x + (random() - 0.5) * 5;
    const cy = MAP_HEIGHT + sink + (random() - 0.5) * 5;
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
      shapes.quad(outer[i]!, outer[j]!, inner[j]!, inner[i]!);
      shapes.triangle(inner[i]!, inner[j]!, top);
    }
  };

  const rows = Math.ceil(GRAVEL_HEIGHT / PEBBLE) + 1;
  for (let row = 0; row < rows; row++) {
    for (let x = LEFT + (row % 2 ? PEBBLE / 2 : 0); x <= RIGHT; x += PEBBLE) pebble(x, row * PEBBLE);
  }
  for (const { left, right } of raised) {
    // Na frente da tábua, que continua na malha da sala
    soil(left, right, MAP_HEIGHT - BOARD_THICKNESS, MAP_HEIGHT, -0.5);
    for (let x = left + PEBBLE / 2; x <= right - PEBBLE / 2; x += PEBBLE) pebble(x, -PEBBLE / 2);
  }
  return new ColorMesh(gl, shapes);
}
