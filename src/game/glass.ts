import type { Layout } from '../sim/layout';
import { SLAB_HEIGHT } from './rooms';

// O vidro entre os andares: medidas e lugar das emendas, iguais nos dois modos de desenho.

/** Filete de madeira acima e abaixo do vidro: o piso de uma sala e o teto da outra. */
export const LIP = 3;
export const GLASS_HEIGHT = SLAB_HEIGHT - LIP * 2;

/** Emenda das placas: trechos a partir do centro, com a cor em cima e embaixo. */
export const JOINT: [from: number, to: number, top: string, bottom: string][] = [
  [7, 9, '#f4fffd', '#a5dcd8'], // quina polida do vidro
  [5.5, 7, '#1f474d', '#1f474d'], // vão entre o vidro e o metal
  [1, 5.5, '#d3dade', '#7b878d'], // perfil de metal
  [0, 1, '#23292d', '#23292d'], // risco no meio
];
export const JOINT_HALF = 9;

export interface Joint { x: number; floor: number }

/** Emendas nas paredes que ligam duas salas. */
export function wallJoints({ doors }: Layout): Joint[] {
  // Cada parede tem uma porta de cada lado. Conta só a da direita da sala, para não repetir.
  return doors.filter(({ side, leadsTo }) => side === 1 && leadsTo === 'room')
    .map(({ room, floor }) => ({ x: room.left + room.width, floor }));
}

/** Todas as emendas: no meio de cada elevador e nas paredes entre salas. */
export function glassJoints(layout: Layout): Joint[] {
  return [...layout.elevators.map(({ x, floor }) => ({ x, floor })), ...wallJoints(layout)];
}
