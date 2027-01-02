// A que velocidade cada Red anda e corre, em unidades do mundo por segundo.

import { energyMood } from '../residents/mood.ts';
import type { Resident } from '../types.ts';
import { EXHAUSTED_PACE, RUN_SPEED, WALK_SPEED } from './settings.ts';

/**
 * Este Red corre, em vez de andar? Por enquanto, metade corre e metade anda, sempre os mesmos: dois sim, dois não, na ordem
 * de chegada.
 *
 * TODO(Felippe): quando se corre e quando se anda é regra sua.
 */
export const isRunner = (id: number): boolean => Math.floor((id - 1) / 2) % 2 === 0;

type Tiredness = Pick<Resident, 'energy'>;

/** Quem está exausto é mais lento em tudo. */
export const paceOf = (resident: Tiredness): number => (energyMood(resident) === 'exhausted' ? EXHAUSTED_PACE : 1);

/** Está correndo nesta viagem? Com comida nas mãos ninguém corre, e a grávida só anda (regra do dono). */
export const isRunning = ({ running, meal, look }: Pick<Resident, 'running' | 'meal' | 'look'>): boolean =>
  running && !meal && !look.pregnant;

export const walkSpeed = (resident: Tiredness): number => WALK_SPEED * paceOf(resident);
export const runSpeed = (resident: Tiredness): number => RUN_SPEED * paceOf(resident);
/** Na roda de hamster e na esteira todos correm, menos a grávida, que anda. */
export const wheelSpeed = (resident: Pick<Resident, 'energy' | 'look'>): number =>
  (resident.look.pregnant ? walkSpeed : runSpeed)(resident);
