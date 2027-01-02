// A rotina do estande de tiro (pedido do dono): cada Red fica na sua raia, atirando, até o jogador o tirar de lá. Quem entra e quem dá a vez
// segue a regra dos postos (workPosts.ts); aqui só se contam as rodadas.

import { improve, observationAfterRound } from '../residents/training.ts';
import type { Resident } from '../types.ts';
import { ROUND_SECONDS, STEP_SECONDS } from './settings.ts';

/** Quantas vezes `length` cabe neste tempo. A folga cobre o erro de somar 0,1 muitas vezes. */
const timesIn = (seconds: number, length: number): number => Math.floor(seconds / length + 1e-6);
/** Neste passo ele completou mais um trecho de `length` segundos no posto? */
export const completes = ({ elapsed }: Resident, length: number): boolean => timesIn(elapsed, length) !== timesIn(elapsed - STEP_SECONDS, length);

/** Um passo de quem atira: no fim de cada rodada, mais uma para a conta. Quem sai no meio dela não a conta. */
export function practise(resident: Resident): void {
  if (!completes(resident, ROUND_SECONDS)) return;
  resident.rounds++;
  improve(resident, 'observation', observationAfterRound(resident.attributes.observation, resident.rounds));
}
