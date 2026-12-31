// Quem ocupa o quê: lugares livres e lotação das salas. Um lugar é de quem o reservou, mesmo que ainda esteja a caminho.

import type { Room } from '../aquarium/layout.ts';
import { hasDiner, type PlacedSpot, type Spot, spotsOf, STOOLS, workSpotsOf } from '../furniture/index.ts';
import type { Activity, Resident } from '../types.ts';
import { KITCHEN_GUESTS } from './settings.ts';
import { middleOf, type WorldState } from './WorldState.ts';

/** As camas de um quarto: todos os lugares dele, menos os armários. */
export const bedsOf = (room: Room): Spot[] => spotsOf(room.modules).filter(({ kind }) => kind !== 'closet');

/** Alguém mais já ocupa ou reservou o lugar que fica neste ponto do mapa? */
export const isTaken = ({ residents }: WorldState, room: Room, resident: Resident, x: number): boolean =>
  residents.some((other) => other !== resident && other.spot && other.targetFloor === room.floor && other.targetX === x);

/** Sorteia um destes lugares que esteja livre, ou devolve null. O `x` devolvido já é o do mapa. */
export function freeSpot<T extends Spot>(world: WorldState, room: Room, resident: Resident, spots: T[]): T | null {
  const free = spots
    .map((spot) => ({ ...spot, x: middleOf(room) + spot.x }))
    .filter(({ x }) => !isTaken(world, room, resident, x));
  // O sorteio acontece mesmo sem lugar livre: tirá-lo daqui mudaria a história de cada semente.
  return free[Math.floor(world.random() * free.length)] ?? null;
}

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

/** Faz-se isto nesta sala, por conta própria? Comer é na cozinha, à mesa; o resto, na sala de mesmo nome. */
const offers = (room: Room, activity: Activity) => (activity === 'eat' ? hasDiner(room.activity) : room.activity === activity);

/**
 * Quantos Reds uma sala recebe por conta própria: até o número de camas, ou de lugares de trabalho. Sem isso, com poucos
 * quartos, o aquário inteiro acabaria na fila do armário. O jogador pode mandar mais. Quem come (`eating`) não conta como
 * quem cozinha.
 */
function capacityOf(room: Room, eating: boolean): number {
  if (eating) return room.modules * STOOLS.length;
  if (room.activity === 'sleep') return bedsOf(room).length;
  if (room.activity === 'cook') return room.modules * KITCHEN_GUESTS;
  return workSpotsOf(room.activity, room.modules).length || Infinity;
}

/** Quantos Reds estão em cada sala, ou a caminho dela: só os que vão comer, ou só os outros. */
function guestsByRoom({ residents, layout }: WorldState, eating: boolean): Map<Room, number> {
  const count = new Map<Room, number>();
  for (const { targetX, targetFloor, activity } of residents) {
    // Quem só foi beber água ou ao banheiro não ocupa vaga de quem trabalha.
    if ((activity === 'eat') !== eating || activity === 'drink' || activity === 'toilet') continue;
    const room = layout.roomAt(targetX, targetFloor);
    if (room) count.set(room, (count.get(room) ?? 0) + 1);
  }
  return count;
}

/** Conta a lotação uma vez e devolve uma pergunta: "nesta sala ainda cabe alguém para fazer isto?". */
export function vacancies(world: WorldState): (room: Room, activity: Activity) => boolean {
  const eaters = guestsByRoom(world, true);
  const others = guestsByRoom(world, false);
  return (room, activity) => {
    const eating = activity === 'eat';
    return offers(room, activity) && ((eating ? eaters : others).get(room) ?? 0) < capacityOf(room, eating);
  };
}
