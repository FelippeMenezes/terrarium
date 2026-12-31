// O que faz um Red à toa: vai ao banheiro, ao bebedouro ou come. QUAL deles é decidido em chooseActivity.ts; aqui, só se vê
// o que tem lugar livre e se manda o Red para lá.

import type { Resident } from '../types.ts';
import { chooseActivity, type Pastime, PASTIMES } from './chooseActivity.ts';
import { standIn, travel } from './journey.ts';
import { goToBuffet } from './tableRoutine.ts';
import { hasFreeSeat } from './occupancy.ts';
import { nearestStop } from './quickStops.ts';
import { chooseNearby, reachableRooms, RESTING_ROOMS } from './roomChoice.ts';
import type { WorldState } from './WorldState.ts';

/** Escolhe um passatempo e sai para ele. Se estiver tudo ocupado, vai ficar parado em uma sala sem nada para fazer. */
export function passTime(world: WorldState, resident: Resident): void {
  const rooms = reachableRooms(world, resident);
  const kitchens = rooms.filter((room) => hasFreeSeat(world, room, resident));
  const stops = { toilet: nearestStop(world, resident, rooms, 'toilet'), drink: nearestStop(world, resident, rooms, 'drink') };
  const hasPlace = (pastime: Pastime) => (pastime === 'eat' ? kitchens.length > 0 : stops[pastime] !== undefined);

  const chosen = chooseActivity(resident.activity, PASTIMES.filter(hasPlace), world.random);
  resident.activity = chosen ?? 'idle';
  if (chosen === 'eat') {
    goToBuffet(world, resident, chooseNearby(world, resident, kitchens));
    return;
  }
  const stop = chosen && stops[chosen];
  if (stop) {
    travel(world, resident, stop.room, { x: stop.x, depth: stop.depth, spot: stop.kind });
    return;
  }
  const quiet = rooms.filter(({ activity }) => RESTING_ROOMS.includes(activity));
  standIn(world, resident, chooseNearby(world, resident, quiet.length ? quiet : rooms));
}
