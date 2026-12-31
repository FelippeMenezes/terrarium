// A chegada de quem o jogador encolheu: a tampa da sala de entrada se desenrosca, um Red de cada vez passa por ela, e ela se
// fecha. De quanto em quanto tempo alguém chega é com o World; aqui, só como se entra.

import { HATCH } from '../furniture/index.ts';
import { approach } from '../math.ts';
import type { Resident } from '../types.ts';
import { strideOf } from './journey.ts';
import { HATCH_SECONDS, STEP_SECONDS } from './settings.ts';
import type { WorldState } from './WorldState.ts';

/** Ainda do lado de fora, atrás da tampa. */
export const isOutside = ({ entering, x }: Pick<Resident, 'entering' | 'x'>): boolean => entering && x <= HATCH.outside;

/** Um passo da tampa: abre enquanto houver alguém para entrar e só se fecha quando o último já passou. */
export function moveHatch({ hatch, residents }: WorldState): void {
  const wanted = residents.some(({ entering }) => entering) ? 1 : 0;
  hatch.previousOpen = hatch.open;
  hatch.open = approach(hatch.open, wanted, STEP_SECONDS / HATCH_SECONDS);
}

/** Um passo de quem está entrando. Espera a tampa sair do lugar e o da frente passar; depois, segue reto para dentro. */
export function passHatch({ hatch, residents }: WorldState, resident: Resident): void {
  if (isOutside(resident)) {
    const someoneInside = residents.some((other) => other.entering && !isOutside(other));
    if (hatch.open < 1 || someoneInside) return;
  }
  const from = resident.x;
  resident.x = approach(from, HATCH.inside, strideOf(resident));
  resident.walked += resident.x - from;
  if (resident.x < HATCH.inside) return;
  resident.entering = false;
  // Daqui em diante é uma caminhada comum, até o destino que ele já tinha ou que o jogador lhe deu enquanto entrava
  resident.onLane = false;
}
