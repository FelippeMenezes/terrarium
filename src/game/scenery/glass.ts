import type { Layout } from '../../sim/aquarium/layout.ts';
import { WALL_WIDTH, WORLD_WIDTH } from '../../sim/aquarium/map.ts';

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

/** `bare`: de que lados da parede, esquerda e direita, há uma sala de vidro. Ali não há tábua, e o vidro ocupa o lugar dela. */
interface GlassWall extends Joint { bare: [left: boolean, right: boolean] }

/** Vidro em pé nas paredes, com o meio na divisa das casas. Entre duas salas, é um só para as duas. */
export function glassWalls(layout: Layout): GlassWall[] {
  const isGlass = (x: number, floor: number) => x > 0 && x < WORLD_WIDTH && layout.roomAt(x, floor)?.activity === 'glass';
  return layout.doors.filter(({ side, leadsTo }) => side === 1 || leadsTo !== 'room').map(({ room, side, floor }) => {
    const x = room.left + side * room.width;
    return { x, floor, bare: [isGlass(x - 1, floor), isGlass(x + 1, floor)] };
  });
}

/** Trecho de vidro deitado que ocupa também o lugar da tábua. */
export interface Deck { left: number; width: number; floor: number; at: 'floor' | 'ceiling' }

/** O piso e o teto de cada sala de vidro, de uma parede à outra. */
export const glassDecks = ({ rooms }: Layout): Deck[] => rooms.filter(({ activity }) => activity === 'glass')
  .flatMap(({ left, width, floor }) => (['floor', 'ceiling'] as const)
    .map((at) => ({ left: left + WALL_WIDTH, width: width - WALL_WIDTH * 2, floor, at })));

/**
 * As do vidro em cima do aquário, iguais às do primeiro andar. O andar -1 não existe: é o que ficaria acima, e só a
 * parte de baixo dele aparece.
 */
export const onRoof = (joints: Joint[]): Joint[] => joints.filter(({ floor }) => floor === 0).map(({ x }) => ({ x, floor: -1 }));

/** Todas as emendas: no meio de cada elevador e nas paredes entre salas. */
export function glassJoints(layout: Layout): Joint[] {
  return [...layout.elevators.map(({ x, floor }) => ({ x, floor })), ...wallJoints(layout)];
}
