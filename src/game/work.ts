import { WATER_POSTS } from '../sim/furniture';
import type { Resident } from '../sim/types';
import { WORK_YAW } from './poses';

/** Para onde se vira quem está em um lugar da sala de água, da cozinha ou da mesa: positivo = direita. null: em nenhum deles. */
export function workYaw({ spot, state, stool, seated }: Pick<Resident, 'spot' | 'state' | 'stool' | 'seated'>): number | null {
  // Também ao se sentar e ao se levantar, quando `spot` já pode ser o próximo lugar
  if (stool && seated > 0) return stool === 'stoolBack' ? WORK_YAW.eat : WORK_YAW.eatAway;
  if (state !== 'doing') return null;
  switch (spot) {
    case 'filter': return WORK_YAW.inspect;
    case 'valve': return -Math.sign(WATER_POSTS.valve.x) * WORK_YAW.valve;
    case 'stove': return WORK_YAW.cook;
    case 'fridge': return -WORK_YAW.fetch;
    case 'buffet': return WORK_YAW.serve;
    case 'fountain': return WORK_YAW.drink;
    default: return null;
  }
}
