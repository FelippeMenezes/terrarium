// Paradas rápidas na sala de água: o bebedouro e o banheiro. Não são trabalho: é o que faz quem está à toa (pastimes.ts).

import type { Room } from '../aquarium/layout.ts';
import { drinkSpotsOf, type PlacedSpot, toiletSpotsOf } from '../furniture/index.ts';
import { toiletDepth, VISIT } from '../residents/toiletVisit.ts';
import type { Resident } from '../types.ts';
import { isTaken } from './occupancy.ts';
import { middleOf, type WorldState } from './WorldState.ts';

/** Um lugar de parada rápida, já com a sala dele e o x do mapa. */
type Stop = PlacedSpot & { room: Room };

/** O bebedouro ou banheiro livre mais perto. `rooms`: aonde o Red pode ir, da sala mais próxima para a mais distante. */
export function nearestStop(world: WorldState, resident: Resident, rooms: Room[], kind: 'drink' | 'toilet'): Stop | undefined {
  const spotsIn = kind === 'drink' ? drinkSpotsOf : toiletSpotsOf;
  for (const room of rooms) {
    const free = spotsIn(room.activity, room.modules)
      .map((spot) => ({ ...spot, room, x: middleOf(room) + spot.x }))
      .find(({ x }) => !isTaken(world, room, resident, x));
    if (free) return free;
  }
  return undefined;
}

/** Entrou no banheiro e ainda não saiu: quem o jogador chamar agora precisa terminar antes. */
export const isInsideToilet = ({ spot, state, elapsed }: Resident): boolean =>
  spot === 'toilet' && state === 'doing' && elapsed >= VISIT.enter.from;

/** Entra, senta-se, toma banho e sai, no relógio da visita. Se o jogador o chamou, levanta-se logo e pula o banho. */
export function visitToilet(resident: Resident): void {
  const { sentTo, elapsed } = resident;
  if (sentTo && elapsed >= VISIT.sit.to && elapsed < VISIT.rise.from) resident.elapsed = VISIT.rise.from;
  else if (sentTo && elapsed >= VISIT.rise.to && elapsed < VISIT.bathe.to) resident.elapsed = VISIT.bathe.to;
  if (resident.elapsed !== elapsed) resident.remaining = VISIT.seconds - resident.elapsed;
  const { depth } = resident;
  resident.depth = toiletDepth(resident.elapsed);
  resident.walked += Math.abs(resident.depth - depth);
}
