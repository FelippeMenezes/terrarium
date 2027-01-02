import type { Room } from '../../sim/aquarium/layout.ts';
import {
  BOARD_THICKNESS, DOOR_DEPTH, DOOR_HALF, DOOR_HEIGHT, floorY, ROOM_INNER, SLAB_HEIGHT, WALL_WIDTH,
} from './rooms.ts';

// O vão de vidro: uma caixa vazia da largura que for, de 1 casa até o andar inteiro. As salas têm três tamanhos e uma foto para cada um;
// aqui seriam 29. Por isso ele é uma lista de faces coloridas, que cada modo de desenho pinta do seu jeito. As cores são as que
// `clearGlass` (rooms.glsl) dá à entrada, a outra sala de vidro: mudou lá, mude aqui.

/** Lugar no mapa: x, altura na tela (para baixo) e distância do vidro. */
export type HallPoint = [x: number, y: number, depth: number];
/** Cor e opacidade, de 0 a 1. */
type Paint = [color: string, alpha: number];
/** Uma face, com os cantos em volta. `from`: a cor da beirada entre os dois primeiros; `to`: a da beirada oposta. */
export interface HallFace { corners: [HallPoint, HallPoint, HallPoint, HallPoint]; from: Paint; to: Paint }

/** As faces começam um fio à frente da beirada (Tank3D): senão, vista de cima ou de baixo, sobra uma fresta entre as duas. */
export const FRONT = -0.6;
const BACK = ROOM_INNER.depth;
const HEIGHT = ROOM_INNER.height;
const COLORS = {
  back: ['#678784', '#7b9d9a'], floor: ['#86acaa', '#678488'], ceiling: ['#638789', '#4f6c70'], side: ['#719c9b', '#5b7a7d'],
  corner: '#93b6b6', shadow: '#20383c', shine: '#ffffff',
  /** A tábua do teto da sala de baixo, da cor da que há embaixo dos elevadores (WallShapes). */
  board: ['#ad8e6d', '#967b5e'],
} as const;
/** O que é pintado sobre uma face fica isto à frente dela, para as duas não disputarem o mesmo lugar. */
const LIFT = 0.8;
/** Na quina polida, um fio claro e uma sombra ao lado. */
const CORNER = { thread: 1.9, shadow: 9, dark: 0.3 };
/** Os reflexos da parede do fundo se repetem a cada módulo. Trechos: de onde a onde, e a opacidade em cada ponta. */
const SHINE = {
  period: 396, slant: 0.7,
  bands: [[120, 126, 0, 0.11], [126, 180, 0.11, 0.11], [180, 196, 0.11, 0], [214, 230, 0.08, 0.08]],
} as const;

/** As faces de um vão, na ordem em que são pintadas. */
export function hallFaces({ left, width, floor }: Pick<Room, 'left' | 'width' | 'floor'>): HallFace[] {
  const [from, to] = [left + WALL_WIDTH, left + width - WALL_WIDTH];
  const bottom = floorY(floor);
  const top = bottom - HEIGHT;
  const faces: HallFace[] = [];
  const add = (corners: HallFace['corners'], start: Paint, end: Paint) => faces.push({ corners, from: start, to: end });

  add([[from, bottom, BACK], [to, bottom, BACK], [to, top, BACK], [from, top, BACK]], [COLORS.back[0], 1], [COLORS.back[1], 1]);
  for (const [y, [near, far]] of [[bottom, COLORS.floor], [top, COLORS.ceiling]] as const)
    add([[from, y, FRONT], [to, y, FRONT], [to, y, BACK], [from, y, BACK]], [near, 1], [far, 1]);

  for (const start of shineStarts(to - from)) {
    for (const [a, b, alpha, beta] of SHINE.bands) {
      // No alto, mais para a esquerda
      const line = (at: number): [HallPoint, HallPoint] => [
        [from + start + at, bottom, BACK - LIFT], [from + start + at - HEIGHT * SHINE.slant, top, BACK - LIFT]];
      const [[low, high], [farLow, farHigh]] = [line(a), line(b)];
      add([low, high, farHigh, farLow], [COLORS.shine, alpha], [COLORS.shine, beta]);
    }
  }

  const [near, far] = [DOOR_DEPTH - DOOR_HALF, DOOR_DEPTH + DOOR_HALF];
  for (const x of [from, to]) {
    // Em volta do vão da porta, que é do Walls3D
    for (const [start, end, above] of [[FRONT, near, 0], [near, far, DOOR_HEIGHT], [far, BACK, 0]] as const)
      add([[x, bottom - above, start], [x, top, start], [x, top, end], [x, bottom - above, end]],
        [mix(COLORS.side, Math.max(0, start) / BACK), 1], [mix(COLORS.side, end / BACK), 1]);
  }

  // As quinas. `inward`: para que lado a face se afasta dela
  const corner = (a: HallPoint, b: HallPoint, inward: HallPoint, lift: HallPoint) => {
    const move = (point: HallPoint, by: number) => point.map((v, i) => v + inward[i]! * by + lift[i]! * LIFT) as HallPoint;
    add([move(a, 0), move(b, 0), move(b, CORNER.shadow), move(a, CORNER.shadow)], [COLORS.shadow, CORNER.dark], [COLORS.shadow, 0]);
    add([move(a, 0), move(b, 0), move(b, CORNER.thread), move(a, CORNER.thread)], [COLORS.corner, 1], [COLORS.corner, 1]);
  };
  for (const [y, up] of [[bottom, -1], [top, 1]] as const) {
    corner([from, y, BACK], [to, y, BACK], [0, up, 0], [0, 0, -1]);
    corner([from, y, BACK], [to, y, BACK], [0, 0, -1], [0, up, 0]);
  }
  for (const [x, into] of [[from, 1], [to, -1]] as const) {
    corner([x, bottom, BACK], [x, top, BACK], [into, 0, 0], [0, 0, -1]);
    corner([x, bottom, BACK], [x, top, BACK], [0, 0, -1], [into, 0, 0]);
    corner([x, top, FRONT], [x, top, BACK], [0, 1, 0], [into, 0, 0]);
    // Em frente à porta, o fio fica só no piso
    corner([x, bottom, far], [x, bottom, BACK], [0, -1, 0], [into, 0, 0]);
    for (const [y, down] of [[bottom, -1], [top, 1]] as const) corner([x, y, FRONT], [x, y, BACK], [into, 0, 0], [0, down, 0]);
  }
  return faces;
}

/**
 * A penumbra do vão, pintada por cima das faces: ninguém entra nele, e por isso está sem luz (pedido do dono). É bem mais leve que a das
 * salas apagadas (UNLIT), porque a luz da casa atravessa o vidro, e se perde até o fundo. `doors`: cobre também as portas; no 3D,
 * quem as escurece é o Walls3D.
 */
export function hallShade({ left, width, floor }: Pick<Room, 'left' | 'width' | 'floor'>, doors: boolean): HallFace[] {
  const [from, to] = [left + WALL_WIDTH + SHADE.lift, left + width - WALL_WIDTH - SHADE.lift];
  const [bottom, top, back] = [floorY(floor) - SHADE.lift, floorY(floor) - HEIGHT + SHADE.lift, BACK - SHADE.lift];
  const paint = (depth: number): Paint => [SHADE.color, shadeAt(depth)];
  const faces: HallFace[] = [
    { corners: [[from, bottom, back], [to, bottom, back], [to, top, back], [from, top, back]], from: paint(BACK), to: paint(BACK) },
    ...[bottom, top].map((y): HallFace => (
      { corners: [[from, y, FRONT], [to, y, FRONT], [to, y, back], [from, y, back]], from: paint(0), to: paint(BACK) })),
  ];
  const [near, far] = [DOOR_DEPTH - DOOR_HALF, DOOR_DEPTH + DOOR_HALF];
  const parts = doors ? [[FRONT, back, 0]] as const : [[FRONT, near, 0], [near, far, DOOR_HEIGHT], [far, back, 0]] as const;
  for (const x of [from, to]) {
    for (const [start, end, above] of parts) {
      const low = above ? floorY(floor) - above : bottom;
      faces.push({ corners: [[x, low, start], [x, top, start], [x, top, end], [x, low, end]], from: paint(start), to: paint(end) });
    }
  }
  return faces;
}

/** Cor e força da penumbra, junto ao vidro e no fundo. `lift`: à frente das quinas, que já ficam à frente das faces. */
const SHADE = { color: '#0c1826', front: 0.22, back: 0.4, lift: LIFT * 2 };
const shadeAt = (depth: number) => SHADE.front + ((SHADE.back - SHADE.front) * Math.max(0, depth)) / BACK;
/** Uma cor junto ao vidro, já na penumbra. */
export const shaded = (color: string): string => mix([color, SHADE.color], SHADE.front);
/** Quanto da luz chega à porta de um vão, de 0 a 1 por cor. */
export const HALL_DOOR_LIGHT: readonly [number, number, number] = [0.76, 0.78, 0.81];

/** A frente da tábua que há embaixo de um vão: é o teto da sala de baixo. No 3D, ela faria parte da malha de uma sala. */
export function boardUnder({ left, width, floor }: Pick<Room, 'left' | 'width' | 'floor'>): HallFace {
  const bottom = floorY(floor) + SLAB_HEIGHT;
  const top = bottom - BOARD_THICKNESS;
  return {
    corners: [[left, top, 0], [left + width, top, 0], [left + width, bottom, 0], [left, bottom, 0]],
    from: [COLORS.board[0], 1], to: [COLORS.board[1], 1],
  };
}

/** Onde começa cada reflexo, a partir da parede: só os que cabem inteiros, e o grupo todo centrado. */
function shineStarts(inner: number): number[] {
  const [first, last] = [SHINE.bands[0][0] - HEIGHT * SHINE.slant, SHINE.bands[3][1]];
  const count = Math.floor((inner - (last - first)) / SHINE.period) + 1;
  const spare = inner - (last - first) - (count - 1) * SHINE.period;
  return Array.from({ length: Math.max(0, count) }, (_, i) => spare / 2 - first + i * SHINE.period);
}

/** A cor a uma parte do caminho entre duas, de 0 a 1. */
function mix([a, b]: readonly [string, string], part: number): string {
  const channel = (color: string, at: number) => parseInt(color.slice(at, at + 2), 16);
  return `#${[1, 3, 5].map((at) => Math.round(channel(a, at) + (channel(b, at) - channel(a, at)) * part).toString(16).padStart(2, '0')).join('')}`;
}

/** Vão de vidro, e não a sala de entrada, que tem foto e malha próprias. */
export const isHall = ({ activity }: Pick<Room, 'activity'>): boolean => activity === 'glass';
