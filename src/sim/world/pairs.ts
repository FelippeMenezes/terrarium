// As salas em que se trabalha em dupla, dois Reds por módulo: a cozinha, o depósito, o ambiente clínico e o laboratório (regra do dono). Aqui se vê quem divide
// cada módulo; o que cada dupla faz, e em que ordem, está em kitchenRoutine.ts e workRounds.ts.

import type { Room } from '../aquarium/layout.ts';
import type { Resident } from '../types.ts';
import { isIn } from './journey.ts';
import { WORKERS_PER_MODULE } from './settings.ts';
import type { WorldState } from './WorldState.ts';

/** Os Reds que trabalham neste módulo, ou estão a caminho dele. `at`: o meio do módulo, no mapa. */
const workersAt = ({ residents }: WorldState, room: Room, at: number): Resident[] => residents.filter(
  ({ activity, moduleAt, targetFloor }) => activity === room.activity && moduleAt === at && targetFloor === room.floor,
);

/** O primeiro módulo que ainda não tem dupla, da esquerda para a direita. undefined: a sala está cheia. */
export const firstFreeModule = (world: WorldState, room: Room, resident: Resident): number | undefined =>
  world.layout.modulesOf(room).find(
    (at) => workersAt(world, room, at).filter((worker) => worker !== resident).length < WORKERS_PER_MODULE,
  );

/** O outro Red do módulo, se já chegou à sala. */
export const partnerOf = (world: WorldState, resident: Resident, room: Room): Resident | undefined =>
  workersAt(world, room, resident.moduleAt).find((other) => other !== resident && isIn(world, other, room));
