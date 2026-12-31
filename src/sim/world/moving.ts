// Um passo de quem está a caminho, na ordem em que as coisas acontecem: sair da cama ou da mesa, pegar os elevadores,
// andar até o ponto e, chegando lá, se ajeitar (subir a escada, deitar, entrar na fila) para então começar a atividade.

import { DOOR_DEPTH } from '../aquarium/map.ts';
import { isStool, type SpotKind } from '../furniture/index.ts';
import { approach } from '../math.ts';
import { CHANGE } from '../residents/changing.ts';
import { FOOD_IDS } from '../residents/food.ts';
import { VISIT } from '../residents/toiletVisit.ts';
import type { Resident } from '../types.ts';
import { isAsleep, sideAt } from './bedroomRoutine.ts';
import { walk } from './journey.ts';
import { moveAtTable, reachTable } from './kitchenRoutine.ts';
import {
  COOK_SECONDS,
  DRINK_SECONDS,
  ELEVATOR_SPEED,
  FRIDGE_SECONDS,
  LADDER_SECONDS,
  LIE_SECONDS,
  REST_SECONDS,
  SERVE_SECONDS,
  STEP_SECONDS,
  WORK_SECONDS,
} from './settings.ts';
import { lasting, pick, type WorldState } from './WorldState.ts';

/** Quanto se avança, em um passo, para deitar ou levantar e para subir ou descer a escada. Os dois vão de 0 a 1. */
const LIE_STEP = STEP_SECONDS / LIE_SECONDS;
const CLIMB_STEP = STEP_SECONDS / LADDER_SECONDS;

/** Um passo de quem está a caminho: sair do lugar em que estava, andar, pegar elevadores e se acomodar no destino. */
export function move(world: WorldState, resident: Resident): void {
  if (resident.leavingBed) {
    leaveBed(resident);
    return;
  }
  if (resident.stool) {
    moveAtTable(world, resident, resident.stool);
    return;
  }
  if (rideElevators(world, resident)) return;
  walk(world, resident, resident.targetX, resident.targetDepth);
  if (resident.x === resident.targetX && resident.depth === resident.targetDepth) arrive(world, resident);
}

/** Primeiro senta e fica de pé; depois, se dormiu em cima, desce a escada. */
function leaveBed(resident: Resident): void {
  if (resident.inBed > 0) resident.inBed = approach(resident.inBed, 0, LIE_STEP);
  else resident.climbed = approach(resident.climbed, 0, CLIMB_STEP);
  resident.leavingBed = resident.inBed > 0 || resident.climbed > 0;
}

/** Enquanto houver viagem de elevador pela frente, anda até ele ou muda de andar. Devolve false quando já está no andar certo. */
function rideElevators(world: WorldState, resident: Resident): boolean {
  const { route } = resident;
  if (route[0]?.floor === resident.floor) route.shift();
  const stop = route[0];
  if (!stop) return false;
  if (resident.x !== stop.x) walk(world, resident, stop.x, DOOR_DEPTH);
  else resident.floor = approach(resident.floor, stop.floor, ELEVATOR_SPEED * STEP_SECONDS);
  return true;
}

/** Já está no ponto de destino. Pode levar vários passos: deitar, por exemplo, não é instantâneo. */
function arrive(world: WorldState, resident: Resident): void {
  const { spot } = resident;
  if (isStool(spot)) {
    reachTable(resident, spot);
    return;
  }
  if (resident.changing) {
    resident.state = spot === 'closet' ? 'doing' : 'waiting';
    resident.remaining = CHANGE.seconds;
    resident.elapsed = 0;
    return;
  }
  if (settleInBed(world, resident)) begin(world, resident);
}

/** Sobe a escada, se a cama for a de cima, e se deita. Devolve true quando terminou, ou se o lugar não é uma cama. */
function settleInBed(world: WorldState, resident: Resident): boolean {
  const { spot } = resident;
  const inBunk = spot === 'lower' || spot === 'upper';
  if (inBunk) resident.bedSide = sideAt(world, resident);
  if (spot === 'upper' && resident.climbed < 1) {
    resident.climbed = approach(resident.climbed, 1, CLIMB_STEP);
    return false;
  }
  // Quem dorme no tapete já aparece deitado, e também sorteia.
  if (resident.inBed === 0) resident.onSide = world.random() < 0.5;
  if (inBunk && resident.inBed < 1) {
    resident.inBed = approach(resident.inBed, 1, LIE_STEP);
    return false;
  }
  return true;
}

/** Começa a atividade: pega a comida, se for o caso, e acerta o relógio. */
function begin(world: WorldState, resident: Resident): void {
  const { spot } = resident;
  resident.state = 'doing';
  if (isAsleep(resident)) resident.running = false;
  const helpsHimself = spot === 'buffet' && resident.activity === 'eat';
  if (spot === 'fridge' || helpsHimself) resident.meal = pick(world, FOOD_IDS);
  // No buffet, a comida já vem pronta.
  if (helpsHimself) resident.cooked = true;
  resident.remaining = secondsAt(world, spot);
  resident.elapsed = 0;
}

/** Quanto tempo se fica em cada lugar. Os fixos são os que têm uma animação com começo e fim. */
function secondsAt(world: WorldState, spot: SpotKind | null): number {
  switch (spot) {
    case 'fridge': return FRIDGE_SECONDS;
    case 'buffet': return SERVE_SECONDS;
    case 'fountain': return DRINK_SECONDS;
    case 'toilet': return VISIT.seconds;
    case 'stove': return lasting(world, COOK_SECONDS);
    case 'wheel': case 'filter': case 'valve': return lasting(world, WORK_SECONDS);
    default: return lasting(world, REST_SECONDS);
  }
}
