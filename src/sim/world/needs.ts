// As necessidades de um Red (comida, energia e diversão): caem sozinhas e sobem quando ele faz a coisa certa.

import { clamp } from '../math.ts';
import type { Resident } from '../types.ts';
import { DECAY_PER_SECOND, NEED_OF, RECOVERY_PER_SECOND, STEP_SECONDS } from './settings.ts';

/** Toda necessidade vai de 0 (crítica) a 100 (ótima). */
const percent = (value: number) => clamp(value, 0, 100);

/** O tempo passa: todas caem um pouco. */
export function decayNeeds({ needs }: Resident): void {
  needs.food = percent(needs.food - DECAY_PER_SECOND.food * STEP_SECONDS);
  needs.energy = percent(needs.energy - DECAY_PER_SECOND.energy * STEP_SECONDS);
  needs.fun = percent(needs.fun - DECAY_PER_SECOND.fun * STEP_SECONDS);
}

/** Recupera a necessidade da atividade atual, se ela tiver uma e se o Red já a estiver mesmo fazendo. */
export function recoverNeed(resident: Resident): void {
  // Diante do armário só se troca de roupa: estar lá não recupera nada.
  if (resident.changing) return;
  // E comer é só à mesa: pegar a comida, ou esperar por ela, não.
  if (resident.activity === 'eat' && !resident.stool) return;
  const need = NEED_OF[resident.activity];
  if (need) resident.needs[need] = percent(resident.needs[need] + RECOVERY_PER_SECOND * STEP_SECONDS);
}
