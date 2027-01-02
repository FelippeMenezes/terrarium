// A rotina da sala de cardio (regra do dono): cada Red fica no mesmo aparelho, sem se revezar, até o jogador o tirar de lá. Quem entra e quem dá a
// vez segue a regra dos postos (workPosts.ts); aqui só se contam as séries.

import { improve, staminaAfterSet } from '../residents/training.ts';
import type { Resident } from '../types.ts';
import { completes } from './rangeRoutine.ts';
import { CARDIO_SECONDS } from './settings.ts';

/** Um passo de quem corre ou pedala: no fim de cada série, mais uma para a conta. Quem sai no meio dela não a conta. */
export function exercise(resident: Resident): void {
  if (!completes(resident, CARDIO_SECONDS)) return;
  resident.cardioSets++;
  improve(resident, 'stamina', staminaAfterSet(resident.attributes.stamina, resident.cardioSets));
}
