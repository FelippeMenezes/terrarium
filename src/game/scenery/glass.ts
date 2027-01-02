import type { Layout } from '../../sim/aquarium/layout.ts';
import { BOARD_THICKNESS, FLOORS, WALL_WIDTH, WORLD_WIDTH } from '../../sim/aquarium/map.ts';
import { isAllGlass } from '../../sim/furniture/index.ts';
import { isHall, shaded } from './glassHall.ts';
import { floorY, ROOM_INNER, SIDE_MARGIN } from './rooms.ts';

// O vidro que separa os ambientes e as emendas dele: medidas e lugares, iguais nos dois modos de desenho.

/** Cores do vidro, de um lado ao outro: bordas claras e miolo mais escuro. */
export const GLASS: [at: number, color: string][] = [
  [0, '#e9fffb'], [0.06, '#a5dcd8'], [0.13, '#5fa9ab'], [0.5, '#3d7f86'], [0.85, '#5a9fa3'],
  [0.94, '#93cfcc'], [1, '#2c5a61'],
];

/** Emenda das placas: trechos a partir do centro, com a cor em cima e embaixo. */
export const JOINT: [from: number, to: number, top: string, bottom: string][] = [
  [3.75, 5.75, '#f4fffd', '#a5dcd8'], // quina polida do vidro
  [2.25, 3.75, '#1f474d', '#1f474d'], // vão entre o vidro e o metal
  [0, 2.25, '#d3dade', '#7b878d'], // chapa de metal, uma só e fina (5 mm)
];
/** Deitada, a emenda cobre a tábua por pouco: mais fina que isto, a madeira apareceria na frente do vidro. */
export const JOINT_HALF = 5.75;

/** Lugar de uma emenda de metal. */
interface Joint { x: number; floor: number }

/** Emendas nas paredes que ligam duas salas. */
export function wallJoints({ doors }: Layout): Joint[] {
  // Cada parede tem uma porta de cada lado. Conta só a da direita da sala, para não repetir.
  return doors.filter(({ side, leadsTo }) => side === 1 && leadsTo === 'room')
    .map(({ room, floor }) => ({ x: room.left + room.width, floor }));
}

/** Vidro em pé nas paredes, com o meio na divisa das casas. Entre duas salas, é um só para as duas. */
export function glassWalls({ doors }: Layout): Joint[] {
  return doors.filter(({ side, leadsTo }) => side === 1 || leadsTo !== 'room')
    .map(({ room, side, floor }) => ({ x: room.left + side * room.width, floor }));
}

type Point = [x: number, y: number];
/** Um pedaço da beirada: dois cantos do lado da sala e dois do lado do vidro, em volta, com a cor de cada lado. `hall`: de um vão trancado, e não da entrada. */
export interface RimPart { corners: [Point, Point, Point, Point]; from: string; to: string; hall: boolean }

/** Cores da beirada, da sala até o vidro. Continuam as que `clearGlass` (rooms.glsl) dá à frente da sala. */
const RIM = { floor: ['#86acaa', '#8fb6b3'], ceiling: ['#5f8184', '#658a8c'], wall: ['#729c9a', '#7ba6a3'], corner: '#a3c8c4' } as const;
/** Meia largura do fio claro das quinas. */
const THREAD = 0.9;

/**
 * A beirada das salas de vidro. O vidro tem a mesma grossura em todo o aquário. Como nelas não há tábua, sobra o lugar
 * dela, e ali o piso, o teto e as paredes da própria sala continuam até o vidro.
 */
export const glassRims = ({ rooms }: Layout): RimPart[] => rooms.filter(({ activity }) => isAllGlass(activity))
  .flatMap((room): RimPart[] => {
    const { left, width, floor } = room;
    const hall = isHall(room);
    const [from, to] = [left + WALL_WIDTH, left + width - WALL_WIDTH];
    const [top, bottom] = [floorY(floor) - ROOM_INNER.height, floorY(floor)];
    // Em volta, a partir do alto à esquerda
    const inner: Point[] = [[from, top], [to, top], [to, bottom], [from, bottom]];
    const outer = inner.map(([x, y]): Point => [
      x + (x === from ? -BOARD_THICKNESS : BOARD_THICKNESS), y + (y === top ? -BOARD_THICKNESS : BOARD_THICKNESS),
    ]);
    const tone = (color: string) => (hall ? shaded(color) : color);
    const sides = [RIM.ceiling, RIM.wall, RIM.floor, RIM.wall].map(([near, far], i): RimPart => {
      const next = (i + 1) % 4;
      return { corners: [inner[i]!, inner[next]!, outer[next]!, outer[i]!], from: tone(near), to: tone(far), hall };
    });
    const threads = inner.map(([x, y], i): RimPart => {
      const [farX, farY] = outer[i]!;
      return {
        corners: [[x - THREAD, y], [x + THREAD, y], [farX + THREAD, farY], [farX - THREAD, farY]], from: tone(RIM.corner), to: tone(RIM.corner), hall,
      };
    });
    return [...sides, ...threads];
  });

/**
 * Trechos em que o cascalho sobe até o vidro: embaixo das salas de vidro do último andar, onde as outras têm uma tábua.
 * Na ponta do aquário, vai até a moldura.
 */
export const raisedGravel = ({ rooms }: Layout): { left: number; right: number }[] => rooms
  .filter(({ activity, floor }) => floor === FLOORS - 1 && isAllGlass(activity))
  .map(({ left, width }) => ({
    left: left === 0 ? -SIDE_MARGIN : left, right: left + width === WORLD_WIDTH ? WORLD_WIDTH + SIDE_MARGIN : left + width,
  }));

/**
 * As do vidro em cima do aquário, iguais às do primeiro andar. O andar -1 não existe: é o que ficaria acima, e só a
 * parte de baixo dele aparece.
 */
export const onRoof = (joints: Joint[]): Joint[] => joints.filter(({ floor }) => floor === 0).map(({ x }) => ({ x, floor: -1 }));

/** Todas as emendas: no meio de cada elevador e nas paredes entre salas. */
export function glassJoints(layout: Layout): Joint[] {
  return [...layout.elevators.map(({ x, floor }) => ({ x, floor })), ...wallJoints(layout)];
}
