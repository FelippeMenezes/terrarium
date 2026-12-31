// Quem ocupa o quê: lugares livres e lotação das salas. Um lugar é de quem o reservou, mesmo que ainda esteja a caminho.

import type { Room } from '../aquarium/layout.ts';
import { hasDiner, type PlacedSpot, type Spot, STOOLS } from '../furniture/index.ts';
import type { Resident } from '../types.ts';
import { middleOf, type WorldState } from './WorldState.ts';

/** Alguém mais já ocupa ou reservou o lugar que fica neste ponto do mapa? */
export const isTaken = ({ residents }: WorldState, room: Room, resident: Resident, x: number): boolean =>
  residents.some((other) => other !== resident && other.spot && other.targetFloor === room.floor && other.targetX === x);

/**
 * O lugar livre mais perto, entre os que servem (`wanted`): em uma sala grande, ninguém atravessa tudo com a comida na mão
 * à toa. O `x` já é o do mapa.
 */
export function nearestFree(
  world: WorldState, room: Room, resident: Resident, wanted: (spot: Spot) => boolean,
): PlacedSpot | undefined {
  const away = ({ x }: Spot) => Math.abs(x - resident.x);
  return world.layout.workSpots(room).map((spot) => ({ ...spot, x: middleOf(room) + spot.x })).filter(wanted)
    .sort((a, b) => away(a) - away(b))
    .find(({ x }) => !isTaken(world, room, resident, x));
}

/** Ainda cabe alguém para comer nesta sala? Conta como ocupada a cadeira de quem ainda está a caminho do buffet. */
export function hasFreeSeat({ residents, layout }: WorldState, room: Room, resident: Resident): boolean {
  if (!hasDiner(room.activity)) return false;
  const eaters = residents.filter(
    (other) => other !== resident && other.activity === 'eat' && layout.roomAt(other.targetX, other.targetFloor) === room,
  );
  return eaters.length < room.modules * STOOLS.length;
}
