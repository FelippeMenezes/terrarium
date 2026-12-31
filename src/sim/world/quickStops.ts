// Paradas rápidas na sala de água: o bebedouro e o banheiro. Não são trabalho nem recuperam necessidade: de vez em quando,
// antes de escolher a próxima atividade, o Red passa por um deles.

import { drinkSpotsOf, toiletSpotsOf } from '../furniture/index.ts';
import { toiletDepth, VISIT } from '../residents/toiletVisit.ts';
import type { Resident } from '../types.ts';
import { travel } from './journey.ts';
import { isTaken } from './occupancy.ts';
import { distanceTo } from './roomChoice.ts';
import { DRINK_CHANCE, TOILET_CHANCE } from './settings.ts';
import { middleOf, type WorldState } from './WorldState.ts';

/** Sorteia se vai ao banheiro ou ao bebedouro. Devolve true se já saiu para um dos dois. */
export function takeQuickStop(world: WorldState, resident: Resident): boolean {
  const { activity } = resident;
  // Vai ao banheiro quem acabou qualquer atividade, menos quem acabou de sair dele.
  if (activity !== 'toilet' && stopBy(world, resident, 'toilet', toiletSpotsOf, TOILET_CHANCE)) return true;
  // Quem acabou de tratar a água não bebe em seguida (regra do dono), nem quem acabou de beber.
  if (activity === 'water' || activity === 'drink') return false;
  return stopBy(world, resident, 'drink', drinkSpotsOf, DRINK_CHANCE);
}

/** Sorteia uma parada no lugar livre mais perto, entre os que `spotsIn` dá. Devolve se foi. */
function stopBy(
  world: WorldState, resident: Resident, activity: 'drink' | 'toilet', spotsIn: typeof drinkSpotsOf, chance: number,
): boolean {
  const { x, floor } = resident;
  const { layout } = world;
  const [nearest] = layout.rooms
    .filter(({ locked }) => !locked)
    .flatMap((room) =>
      spotsIn(room.activity, room.modules).map((spot) => ({ ...spot, room, x: middleOf(room) + spot.x })),
    )
    .filter(
      (spot) =>
        !isTaken(world, spot.room, resident, spot.x) &&
        layout.reachable({ x, floor }, { x: spot.x, floor: spot.room.floor }),
    )
    .sort((a, b) => distanceTo(a.room, resident) - distanceTo(b.room, resident));
  // O sorteio fica por último: sem lugar livre, nem acontece.
  if (!nearest || world.random() >= chance) return false;
  resident.activity = activity;
  travel(world, resident, nearest.room, { x: nearest.x, depth: nearest.depth, spot: nearest.kind });
  return true;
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
