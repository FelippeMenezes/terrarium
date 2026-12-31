// A ficha completa de um Red que acabou de chegar: em pé, em uma sala aberta sorteada, com as necessidades pela metade.

import { FIRST_LEVEL } from '../residents/attributes.ts';
import type { NewResident, Resident } from '../types.ts';
import { between, pick, randomX, type WorldState } from './WorldState.ts';

/** Ninguém chega em situação crítica: cada necessidade começa entre 40 e 100. */
const FIRST_NEED = { least: 40, most: 100 };

/** Monta a ficha. Só o World a chama, e é ele que guarda o Red na lista. */
export function createResident(world: WorldState, id: number, data: NewResident): Resident {
  const room = pick(world, world.layout.rooms.filter(({ locked }) => !locked));
  const x = randomX(world, room);
  const { floor } = room;
  const [depth] = world.layout.depthRange(x, floor);
  const need = () => between(world, FIRST_NEED.least, FIRST_NEED.most);
  return {
    ...data,
    id,
    // Uma cópia: os pontos vão crescer, e os do formulário não podem crescer junto
    attributes: { ...data.attributes },
    level: FIRST_LEVEL,
    needs: { food: need(), energy: need(), fun: need() },
    x,
    floor,
    previousX: x,
    previousFloor: floor,
    depth,
    previousDepth: depth,
    running: false,
    walked: 0,
    previousWalked: 0,
    spot: null,
    meal: null,
    cooked: false,
    changing: null,
    waited: 0,
    dayOutfit: data.look.outfit,
    leavingBed: false,
    stool: null,
    tableAt: 0,
    tucked: 0,
    seated: 0,
    previousSeated: 0,
    bedSide: 1,
    onSide: false,
    climbed: 0,
    previousClimbed: 0,
    inBed: 0,
    previousInBed: 0,
    activity: 'party',
    targetX: x,
    targetFloor: floor,
    targetDepth: 0,
    lane: 0,
    onLane: true,
    sentTo: null,
    route: [],
    state: 'moving',
    remaining: 0,
    elapsed: 0,
  };
}
