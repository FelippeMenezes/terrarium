// A ficha completa de um Red novo, sempre à toa (regra do dono): em uma sala aberta sorteada ou, se chega durante o jogo,
// do lado de fora da tampa da entrada.

import { FIRST_LEVEL } from '../residents/attributes.ts';
import type { Room } from '../aquarium/layout.ts';
import { HATCH } from '../furniture/index.ts';
import type { NewResident, Resident } from '../types.ts';
import { anyPoint } from './journey.ts';
import { isRunner } from './pace.ts';
import { RESTING_ROOMS } from './roomChoice.ts';
import { REST_SECONDS } from './settings.ts';
import { lasting, pick, type WorldState } from './WorldState.ts';

/** Monta a ficha. Só o World a chama, e é ele que guarda o Red na lista. `entrance`: a sala por onde ele entra, se não estiver lá dentro. */
export function createResident(world: WorldState, id: number, data: NewResident, energy: number, entrance: Room | null = null): Resident {
  const open = world.layout.rooms.filter(({ locked }) => !locked);
  const quiet = open.filter(({ activity }) => RESTING_ROOMS.includes(activity));
  const room = entrance ?? pick(world, quiet.length ? quiet : open);
  const target = anyPoint(world, room);
  const { x, depth } = entrance ? { x: room.left + HATCH.outside, depth: HATCH.depth } : target;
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
    moduleAt: 0,
    sets: 0,
    cardioSets: 0,
    circuitSets: 0,
    rounds: 0,
    task: 'drawer',
    romance: null,
    tucked: 0,
    seated: 0,
    previousSeated: 0,
    activity: 'idle',
    targetX: target.x,
    targetFloor: floor,
    targetDepth: target.depth,
    lane: target.depth,
    direct: false,
    onLane: true,
    sentTo: null,
    entering: entrance !== null,
    route: [],
    state: entrance ? 'moving' : 'doing',
    remaining: lasting(world, REST_SECONDS),
    elapsed: 0,
  };
}
