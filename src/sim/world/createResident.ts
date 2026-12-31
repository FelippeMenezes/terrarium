// A ficha completa de um Red que acabou de chegar: à toa (regra do dono), em uma sala aberta sorteada.

import { FIRST_LEVEL } from '../residents/attributes.ts';
import type { NewResident, Resident } from '../types.ts';
import { anyPoint } from './journey.ts';
import { isRunner } from './pace.ts';
import { RESTING_ROOMS } from './roomChoice.ts';
import { REST_SECONDS } from './settings.ts';
import { lasting, pick, type WorldState } from './WorldState.ts';

/** Monta a ficha. Só o World a chama, e é ele que guarda o Red na lista. */
export function createResident(world: WorldState, id: number, data: NewResident, energy: number): Resident {
  const open = world.layout.rooms.filter(({ locked }) => !locked);
  const quiet = open.filter(({ activity }) => RESTING_ROOMS.includes(activity));
  const room = pick(world, quiet.length ? quiet : open);
  const { x, depth } = anyPoint(world, room);
  const { floor } = room;
  return {
    ...data,
    id,
    // Uma cópia: os pontos vão crescer, e os do formulário não podem crescer junto
    attributes: { ...data.attributes },
    level: FIRST_LEVEL,
    energy,
    x,
    floor,
    previousX: x,
    previousFloor: floor,
    depth,
    previousDepth: depth,
    running: isRunner(id),
    walked: 0,
    previousWalked: 0,
    spot: null,
    meal: null,
    cooked: false,
    stool: null,
    tableAt: 0,
    served: false,
    kitchenAt: 0,
    romance: null,
    tucked: 0,
    seated: 0,
    previousSeated: 0,
    activity: 'idle',
    targetX: x,
    targetFloor: floor,
    targetDepth: depth,
    lane: 0,
    onLane: true,
    sentTo: null,
    route: [],
    state: 'doing',
    remaining: lasting(world, REST_SECONDS),
    elapsed: 0,
  };
}
