// Móveis que avançam sobre o caminho. A planta (aquarium/layout.ts) os contorna.

import type { Activity } from '../types.ts';
import { BUNK, bunksOf } from './bedroom.ts';
import type { BySize, Modules } from './modules.ts';

/** Móvel que avança para a frente: até onde se caminha diante dele. */
export interface Obstacle { x: number; halfWidth: number; freeDepth: number }

const besideBunks = (modules: Modules): Obstacle[] =>
  bunksOf(modules).map((x) => ({ x, halfWidth: BUNK.ladderReach, freeDepth: BUNK.standing }));

const OBSTACLES: Partial<Record<Activity, BySize<Obstacle[]>>> = {
  bedroom: { 1: besideBunks(1), 2: besideBunks(2), 3: besideBunks(3) },
};

/** O que ninguém atravessa em uma sala deste tipo e tamanho. */
export const obstaclesOf = (activity: Activity, modules: Modules): Obstacle[] =>
  OBSTACLES[activity]?.[modules] ?? [];
