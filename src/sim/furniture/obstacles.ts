// Móveis que avançam sobre o caminho. A planta (aquarium/layout.ts) os contorna.

import type { Activity } from '../types.ts';
import { BUNK, bunksOf } from './bedroom.ts';
import { CLINIC } from './clinic.ts';
import { LAB } from './lab.ts';
import { type BySize, middlesOf, type Modules } from './modules.ts';
import { STORAGE } from './storage.ts';

/** Móvel que avança para a frente: até onde se caminha diante dele. */
export interface Obstacle { x: number; halfWidth: number; freeDepth: number }

const besideBunks = (modules: Modules): Obstacle[] =>
  bunksOf(modules).map((x) => ({ x, halfWidth: BUNK.ladderReach, freeDepth: BUNK.standing }));

/** Metade do corpo de um Red: a folga entre ele e o móvel. */
const BODY = 15;
/** Diante das mesas do depósito e do ambiente clínico, uma por módulo. À cadeira, atrás dela, só se chega por DESK_PATH. */
const offices = (modules: Modules): Obstacle[] => {
  const { x, halfWidth, depth, halfDepth } = STORAGE.desk;
  return middlesOf(modules).map((middle) => ({ x: middle + x, halfWidth: halfWidth + BODY, freeDepth: depth - halfDepth - BODY }));
};

/** Diante da maca do ambiente clínico e dos soros na ponta dela, uma por módulo. */
const gurneys = (modules: Modules): Obstacle[] => {
  const { gurney, drip } = CLINIC;
  const [left, right] = [gurney.x - gurney.halfLength, drip.x + drip.reach];
  const freeDepth = gurney.depth - gurney.halfDepth - gurney.wheelsOut - BODY;
  return middlesOf(modules).map((middle) => ({ x: middle + (left + right) / 2, halfWidth: (right - left) / 2 + BODY, freeDepth }));
};

/** Diante do robô e do drone do laboratório, cada um junto de uma porta. */
const besideLabDoors = (modules: Modules): Obstacle[] => {
  const { drone, robot } = LAB;
  return middlesOf(modules).flatMap((middle) => [
    { x: middle + robot.x + (robot.front - robot.back) / 2, halfWidth: (robot.front + robot.back) / 2 + BODY, freeDepth: robot.depth - robot.halfWidth - BODY },
    { x: middle + drone.x, halfWidth: drone.pad + BODY, freeDepth: drone.depth - drone.pad - BODY },
  ]);
};

const OBSTACLES: Partial<Record<Activity, BySize<Obstacle[]>>> = {
  bedroom: { 1: besideBunks(1), 2: besideBunks(2), 3: besideBunks(3) },
  storage: { 1: offices(1), 2: offices(2), 3: offices(3) },
  clinic: { 1: [...gurneys(1), ...offices(1)], 2: [...gurneys(2), ...offices(2)], 3: [...gurneys(3), ...offices(3)] },
  lab: { 1: besideLabDoors(1), 2: besideLabDoors(2), 3: besideLabDoors(3) },
};

/** O que ninguém atravessa em uma sala deste tipo e tamanho. */
export const obstaclesOf = (activity: Activity, modules: Modules): Obstacle[] =>
  OBSTACLES[activity]?.[modules] ?? [];
