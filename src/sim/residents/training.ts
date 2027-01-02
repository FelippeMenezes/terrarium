// O treino: o que um Red ganha por se exercitar na academia (Vigor), na sala de cardio (Estamina) e na de circuito (Agilidade), e por atirar no alvo (Observação).
//
// REGRAS DO DONO, ainda por escrever: por enquanto, treinar não muda nada. Na academia, a rotina já chama `skillAfterSet` a cada série completa (5 segundos em um aparelho) e já conta as séries de
// cada Red (`Resident.sets`). Na sala de cardio é igual, com `staminaAfterSet` e `Resident.cardioSets`, mas sem trocar de aparelho. No estande, ela chama `observationAfterRound` a cada rodada de três tiros e conta as rodadas (`Resident.rounds`).
// Na sala de circuito é como na academia, com `agilityAfterSet` e `Resident.circuitSets`.
// Falta só a conta de cada um.

import type { Resident } from '../types.ts';
import type { AttributeId } from './attributes.ts';

/**
 * Quantos pontos a habilidade tem depois de mais uma série. `points`: os de agora; `sets`: quantas séries ele já completou na vida,
 * com esta. O resultado precisa ser inteiro e não passar de MAX_ATTRIBUTE (attributes.ts).
 */
export const skillAfterSet = (points: number, _sets: number): number => points;

/** O mesmo para a Estamina, depois de mais uma série na esteira ou na bicicleta. `sets`: só as da sala de cardio. */
export const staminaAfterSet = (points: number, _sets: number): number => points;

/** O mesmo para a Agilidade, depois de mais uma série na corda ou no pneu. `sets`: só as da sala de circuito. */
export const agilityAfterSet = (points: number, _sets: number): number => points;

/** O mesmo para a Observação, depois de mais uma rodada no estande de tiro. `rounds`: quantas ele já completou na vida, com esta. */
export const observationAfterRound = (points: number, _rounds: number): number => points;

/** Dá à habilidade este novo valor. */
export function improve(resident: Pick<Resident, 'attributes'>, id: AttributeId, points: number): void {
  // Um objeto novo, e não uma mudança no que existe: dois Reds podem ter nascido com o mesmo
  if (points !== resident.attributes[id]) resident.attributes = { ...resident.attributes, [id]: points };
}
