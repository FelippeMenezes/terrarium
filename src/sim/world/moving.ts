// Um passo de quem está a caminho, na ordem em que as coisas acontecem: sair da mesa, pegar os elevadores,
// andar até o ponto e, chegando lá, sentar-se, se for o caso, para então começar a atividade.

import { DOOR_DEPTH } from '../aquarium/map.ts';
import { approach } from '../math.ts';
import { FOOD_IDS } from '../residents/food.ts';
import { VISIT } from '../residents/toiletVisit.ts';
import type { Resident } from '../types.ts';
import { passHatch } from './arrivals.ts';
import { walk } from './journey.ts';
import { followOwnPath, hasOwnPath, moveAtTable } from './tableRoutine.ts';
import {
  COMPUTE_SECONDS,
  COOK_SECONDS,
  DRINK_SECONDS,
  ELEVATOR_SPEED,
  QUANTUM_SECONDS,
  RAY_SECONDS,
  FRIDGE_SECONDS,
  REST_SECONDS,
  SEARCH_SECONDS,
  SERVE_SECONDS,
  SHIFT_SECONDS,
  STEP_SECONDS,
  WORK_SECONDS,
} from './settings.ts';
import { hasShift } from './shiftRoutine.ts';
import { hasRound } from './workRounds.ts';
import { lasting, pick, type WorldState } from './WorldState.ts';

/** Um passo de quem está a caminho: sair do lugar em que estava, andar, pegar elevadores e se acomodar no destino. */
export function move(world: WorldState, resident: Resident): void {
  if (resident.entering) {
    passHatch(world, resident);
    return;
  }
  if (resident.stool) {
    moveAtTable(world, resident, resident.stool);
    return;
  }
  if (rideElevators(world, resident)) return;
  walk(world, resident, resident.targetX, resident.targetDepth);
  if (resident.x !== resident.targetX || resident.depth !== resident.targetDepth) return;
  // A cadeira de escritório fica atrás da mesa, e as cartelas, atrás da maca: daqui em diante, contorna o móvel
  if (hasOwnPath(resident.spot)) followOwnPath(resident, resident.spot);
  else begin(world, resident);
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

/** Começa a atividade: pega a comida, se for o caso, e acerta o relógio. */
function begin(world: WorldState, resident: Resident): void {
  const { spot } = resident;
  resident.state = 'doing';
  const helpsHimself = spot === 'buffetSide';
  if (spot === 'fridge' || helpsHimself) resident.meal = pick(world, FOOD_IDS);
  // No buffet, a comida já vem pronta.
  if (helpsHimself) resident.cooked = true;
  resident.remaining = secondsAt(world, resident);
  resident.elapsed = 0;
}

/** Quanto tempo se fica em cada lugar. Os fixos são os que têm uma animação com começo e fim. */
function secondsAt(world: WorldState, { spot, activity }: Resident): number {
  // Onde se trabalha em dupla ou em rodízio, à espera da vez: pergunta de novo a cada passo
  if (!spot && (activity === 'cook' || activity === 'eat' || hasRound(activity) || hasShift(activity))) return 0;
  switch (spot) {
    case 'fridge': return FRIDGE_SECONDS;
    case 'buffet': case 'buffetSide': return SERVE_SECONDS;
    case 'drawer': case 'tin': case 'pills': return SEARCH_SECONDS;
    case 'compute': return lasting(world, COMPUTE_SECONDS);
    case 'quantum': return QUANTUM_SECONDS;
    case 'ray': return RAY_SECONDS;
    case 'bench': case 'panel': case 'belt': case 'spar': case 'print': case 'fly':
    case 'cut': case 'sew': case 'forge': case 'wire': case 'design': case 'fit':
    case 'lift': case 'pull': case 'ropes': case 'flip': return SHIFT_SECONDS;
    case 'fountain': return DRINK_SECONDS;
    case 'toilet': return VISIT.seconds;
    case 'stove': return lasting(world, COOK_SECONDS);
    case 'wheel': case 'filter': case 'valve': case 'rifle': case 'bow': case 'treadmill': case 'bike': return lasting(world, WORK_SECONDS);
    default: return lasting(world, REST_SECONDS);
  }
}
