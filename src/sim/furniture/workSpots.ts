// Os lugares de trabalho de cada ambiente, em uma tabela só. Assim a simulação pergunta "que lugares há nesta sala?" sem
// precisar saber que sala é qual, e um ambiente novo entra com uma linha.

import type { Activity } from '../types.ts';
import { atelierSpotsOf } from './atelier.ts';
import { cardioSpotsOf } from './cardio.ts';
import { circuitSpotsOf } from './circuit.ts';
import { clinicSpotsOf } from './clinic.ts';
import { factorySpotsOf } from './factory.ts';
import { gymSpotsOf } from './gym.ts';
import { kitchenSpotsOf } from './kitchen.ts';
import { labSpotsOf } from './lab.ts';
import type { Modules } from './modules.ts';
import { rangeSpotsOf } from './range.ts';
import { wheelSpotsOf } from './powerRoom.ts';
import type { PlacedSpot } from './spots.ts';
import { storageSpotsOf } from './storage.ts';
import { stationSpotsOf } from './waterRoom.ts';

const WORK_SPOTS: Partial<Record<Activity, (modules: Modules) => PlacedSpot[]>> = {
  generate: wheelSpotsOf,
  water: stationSpotsOf,
  cook: kitchenSpotsOf,
  storage: storageSpotsOf,
  clinic: clinicSpotsOf,
  lab: labSpotsOf,
  factory: factorySpotsOf,
  atelier: atelierSpotsOf,
  gym: gymSpotsOf,
  cardio: cardioSpotsOf,
  circuit: circuitSpotsOf,
  range: rangeSpotsOf,
};

/**
 * Lugares reserváveis de uma sala, a partir do meio dela. Vazio se ali ninguém trabalha. O bebedouro e o banheiro não
 * entram: são paradas rápidas, e não trabalho (ver drinkSpotsOf e toiletSpotsOf).
 */
export const workSpotsOf = (activity: Activity, modules: Modules): PlacedSpot[] => WORK_SPOTS[activity]?.(modules) ?? [];
