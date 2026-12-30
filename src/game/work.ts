import type { Resident } from '../sim/types';
import { WORK_YAW } from './poses';

/** Para onde se vira quem está em um lugar da sala de água ou da cozinha: positivo = direita. null: em nenhum deles. */
export function workYaw({ spot, state }: Pick<Resident, 'spot' | 'state'>): number | null {
  if (state !== 'doing') return null;
  switch (spot) {
    case 'filter': return WORK_YAW.inspect;
    case 'valve': return WORK_YAW.valve;
    case 'stove': return WORK_YAW.cook;
    case 'fridge': return -WORK_YAW.fetch;
    case 'buffet': return WORK_YAW.serve;
    default: return null;
  }
}
