// Móveis que avançam sobre o caminho. A planta (aquarium/layout.ts) os contorna.

import type { Activity } from '../types.ts';
import { BUNK, bunksOf } from './bedroom.ts';
import { type BySize, middlesOf, type Modules } from './modules.ts';
import { STORAGE } from './storage.ts';

/** Móvel que avança para a frente: até onde se caminha diante dele. */
export interface Obstacle { x: number; halfWidth: number; freeDepth: number }

const besideBunks = (modules: Modules): Obstacle[] =>
  bunksOf(modules).map((x) => ({ x, halfWidth: BUNK.ladderReach, freeDepth: BUNK.standing }));

/** Metade do corpo de um Red: a folga entre ele e o móvel. */
const BODY = 15;
/** Diante das mesas do depósito, uma por módulo. À cadeira, atrás dela, só se chega por DESK_PATH. */
const offices = (modules: Modules): Obstacle[] => {
  const { x, halfWidth, depth, halfDepth } = STORAGE.desk;
  return middlesOf(modules).map((middle) => ({ x: middle + x, halfWidth: halfWidth + BODY, freeDepth: depth - halfDepth - BODY }));
};

const OBSTACLES: Partial<Record<Activity, BySize<Obstacle[]>>> = {
  bedroom: { 1: besideBunks(1), 2: besideBunks(2), 3: besideBunks(3) },
  storage: { 1: offices(1), 2: offices(2), 3: offices(3) },
};

/** O que ninguém atravessa em uma sala deste tipo e tamanho. */
export const obstaclesOf = (activity: Activity, modules: Modules): Obstacle[] =>
  OBSTACLES[activity]?.[modules] ?? [];
