// De que lado está cada pneu da sala de circuito. Ele não volta sozinho: quem o joga para a direita o deixa lá, e o próximo Red o joga de volta,
// do outro lado. Por isso é o mundo que guarda o lugar dele, e não o desenho: é ele que diz aonde o Red seguinte vai.

import { TIRE_STAND } from '../furniture/index.ts';
import type { Resident } from '../types.ts';
import { SHIFT_SECONDS, STEP_SECONDS } from './settings.ts';
import type { WorldState } from './WorldState.ts';

/** -1: à esquerda do meio do trecho; 1: à direita. */
export type Side = -1 | 1;
/** O lado de cada pneu, pelo andar e pelo meio do módulo. Quem não está na lista nunca foi jogado: está à esquerda. */
export type Tires = Map<string, Side>;

const nameOf = (floor: number, middle: number): string => `${floor}/${middle}`;
/** De que lado está o pneu deste módulo? */
export const tireSide = (tires: ReadonlyMap<string, Side>, floor: number, middle: number): Side => tires.get(nameOf(floor, middle)) ?? -1;

/** Em que parte da série o pneu já caiu do outro lado. A curva do desenho termina a queda aqui (tireAt, em circuitMachines.ts). */
export const LANDED = 0.58;
const LANDED_AT = LANDED * SHIFT_SECONDS;

/** Onde se fica para jogá-lo, a partir do meio do trecho. */
export const throwFrom = ({ tires }: WorldState, floor: number, middle: number): number => tireSide(tires, floor, middle) * TIRE_STAND;

/** Um passo de quem joga o pneu. Quem sai antes de ele cair o larga, e ele volta para onde estava. */
export function throwTire({ tires }: WorldState, { elapsed, targetFloor, moduleAt }: Resident): void {
  // Só uma vez por turno: quem acaba antes do parceiro espera a troca, sem jogar de novo
  if (elapsed < LANDED_AT || elapsed - STEP_SECONDS >= LANDED_AT) return;
  tires.set(nameOf(targetFloor, moduleAt), tireSide(tires, targetFloor, moduleAt) === 1 ? -1 : 1);
}
