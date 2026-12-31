// A rotina da cozinha, para os dois tipos de visita (fluxos pedidos pelo dono):
//   - quem cozinha: geladeira, chapa e buffet;
//   - quem come: buffet, cadeira e, depois da refeição, o caminho de volta contornando a mesa.

import type { Room } from '../aquarium/layout.ts';
import { isStool, pathLength, pointAlong, type SpotKind, STOOL_PATHS, type StoolKind } from '../furniture/index.ts';
import { approach } from '../math.ts';
import type { Resident } from '../types.ts';
import { standIn, travel } from './journey.ts';
import { nearestFree } from './occupancy.ts';
import { EAT_SECONDS, SIT_SECONDS, STEP_SECONDS, WALK_SPEED } from './settings.ts';
import { lasting, type WorldState } from './WorldState.ts';

/** O x do meio do módulo da mesa, a partir do ponto (`x`) em que se deixa o corredor da sala para ir a uma cadeira dela. */
const tableNear = (stool: StoolKind, x: number): number => x - STOOL_PATHS[stool][0]!.x;

/**
 * O próximo passo de quem cozinha: geladeira, chapa e buffet, nesta ordem. Com o lugar ocupado, espera: de mãos
 * vazias, por perto; com a comida, onde está, e tenta de novo no próximo passo. Não trava, porque o buffet sempre desocupa.
 */
export function goToKitchen(world: WorldState, resident: Resident, room: Room): void {
  const { meal, cooked } = resident;
  const next: SpotKind = !meal ? 'fridge' : cooked ? 'buffet' : 'stove';
  const free = nearestFree(world, room, resident, ({ kind }) => kind === next);
  if (free) travel(world, resident, room, { ...free, spot: next });
  else if (meal) resident.remaining = 0;
  else standIn(world, resident, room);
}

/** Quem veio comer: primeiro, o buffet. Com todos ocupados, espera por perto. */
export function goToBuffet(world: WorldState, resident: Resident, room: Room): void {
  const free = nearestFree(world, room, resident, ({ kind }) => kind === 'buffet');
  if (free) travel(world, resident, room, { ...free, spot: free.kind });
  else standIn(world, resident, room);
}

/** Com a comida na mão, uma cadeira. Se quem comia ali ainda está saindo, espera um passo, diante do buffet. */
export function goToTable(world: WorldState, resident: Resident, room: Room): void {
  const free = nearestFree(
    world,
    room,
    resident,
    ({ kind, x }) =>
      isStool(kind) &&
      !world.residents.some(
        (other) =>
          other !== resident &&
          other.stool === kind &&
          other.floor === room.floor &&
          Math.abs(other.tableAt - tableNear(kind, x)) < 1,
      ),
  );
  if (free) travel(world, resident, room, { ...free, spot: free.kind });
  else resident.remaining = 0;
}

/** Chegou ao ponto em que se deixa o corredor da sala: daqui em diante, segue o caminho da cadeira (STOOL_PATHS). */
export function reachTable(resident: Resident, stool: StoolKind): void {
  resident.stool = stool;
  resident.tableAt = tableNear(stool, resident.targetX);
}

/** Um passo de quem já está junto da mesa: vai para a cadeira que reservou ou, se já é outro o destino, sai dela. */
export function moveAtTable(world: WorldState, resident: Resident, stool: StoolKind): void {
  if (stool === resident.spot) takeSeat(world, resident, stool);
  else leaveTable(resident, stool);
}

/** Contorna a mesa, até ficar entre ela e a cadeira, e se senta. */
function takeSeat(world: WorldState, resident: Resident, stool: StoolKind): void {
  const length = pathLength(STOOL_PATHS[stool]);
  if (resident.tucked < length) {
    followPath(resident, stool, length);
    return;
  }
  resident.seated = approach(resident.seated, 1, STEP_SECONDS / SIT_SECONDS);
  if (resident.seated < 1) return;
  resident.state = 'doing';
  resident.remaining = lasting(world, EAT_SECONDS);
  resident.elapsed = 0;
}

/** Levanta e refaz o caminho de volta, para não atravessar a mesa. Só depois segue viagem. */
function leaveTable(resident: Resident, stool: StoolKind): void {
  if (resident.seated > 0) {
    resident.seated = approach(resident.seated, 0, STEP_SECONDS / SIT_SECONDS);
    return;
  }
  followPath(resident, stool, 0);
  if (resident.tucked === 0) resident.stool = null;
}

/** Anda um passo pelo caminho da cadeira, até a distância `to` do começo dele. */
function followPath(resident: Resident, stool: StoolKind, to: number): void {
  const { x, depth } = resident;
  resident.tucked = approach(resident.tucked, to, WALK_SPEED * STEP_SECONDS);
  const point = pointAlong(STOOL_PATHS[stool], resident.tucked);
  resident.x = resident.tableAt + point.x;
  resident.depth = point.depth;
  resident.walked += Math.hypot(resident.x - x, resident.depth - depth);
}
