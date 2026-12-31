// Em que sala o Red vai fazer o que quer. O QUE ele quer é decidido em chooseActivity.ts; aqui, só ONDE.

import { FLOOR_COST, type Room } from '../aquarium/layout.ts';
import type { Activity, Resident } from '../types.ts';
import { NEARBY_ROOMS } from './settings.ts';
import { middleOf, pick, type WorldState } from './WorldState.ts';

/** Salas em que não há nada para fazer: quem está nelas fica parado, à toa. */
export const RESTING_ROOMS: readonly Activity[] = ['idle', 'glass', 'entrance', 'storage', 'bedroom'];

/** Distância aproximada até uma sala. Trocar de andar pesa mais do que andar de lado. */
const distanceTo = (room: Room, { x, floor }: Resident): number =>
  Math.abs(middleOf(room) - x) + Math.abs(room.floor - floor) * FLOOR_COST;

/** As salas a que este Red consegue chegar, da mais próxima para a mais distante. */
export function reachableRooms({ layout }: WorldState, resident: Resident): Room[] {
  // Quem dá a vez em uma roda pode estar no meio do elevador, entre dois andares
  const from = { x: resident.x, floor: Math.round(resident.floor) };
  return layout.rooms
    .filter((room) => layout.reachable(from, { x: room.left, floor: room.floor }))
    .sort((a, b) => distanceTo(a, resident) - distanceTo(b, resident));
}

/**
 * Sorteia uma das salas mais próximas, para não lotar sempre a mesma. De preferência, outra: senão, quem está à toa poderia
 * nem sair do lugar. `rooms`: da mais próxima para a mais distante; não pode estar vazia.
 */
export function chooseNearby(world: WorldState, { x, floor }: Resident, rooms: Room[]): Room {
  const here = world.layout.roomAt(x, floor);
  const elsewhere = rooms.filter((room) => room !== here);
  return pick(world, (elsewhere.length ? elsewhere : rooms).slice(0, NEARBY_ROOMS));
}
