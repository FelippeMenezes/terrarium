// A rotina de quem trabalha no depósito (o ciclo é regra do dono): abre e fecha uma gaveta, um armário de lata e uma tampinha
// do porta-comprimidos, senta-se à mesa para escrever e recomeça, sempre no mesmo módulo.
//
// Cada módulo recebe dois Reds, que se revezam como na cozinha. Aqui, o tempo elástico é o de escrever: quem está à mesa só se
// levanta quando o parceiro chega ao último móvel. Assim a cadeira já está livre quando ele vem, e nenhum espera o outro.

import type { Room } from '../aquarium/layout.ts';
import { FREE_DEPTH } from '../aquarium/map.ts';
import { STORAGE_POSTS, type StorageTask } from '../furniture/index.ts';
import type { Resident } from '../types.ts';
import { isIn, travel } from './journey.ts';
import { isTaken } from './occupancy.ts';
import { partnerOf } from './pairs.ts';
import { STEP_SECONDS } from './settings.ts';
import { approachDesk } from './tableRoutine.ts';
import { between, type WorldState } from './WorldState.ts';

/** O que vem depois de cada tarefa. */
const NEXT: Record<StorageTask, StorageTask> = { drawer: 'tin', tin: 'pills', pills: 'desk', desk: 'drawer' };

/** Onde se espera a vez, no corredor, perto do lugar que ainda está ocupado: `x` a partir dele. */
const QUEUE = { x: { from: -25, to: 25 }, depth: { from: 40, to: 65 } };

/** Quem acabou de se sentar escreve pelo menos por estes segundos, mesmo com o parceiro à espera. */
const SHORTEST_NOTE = 3;

/** Alguém ainda está na cadeira, ou no caminho entre ela e o corredor? Quem se levanta já reservou outro lugar. */
const isDeskBusy = ({ residents }: WorldState, resident: Resident, floor: number, at: number): boolean =>
  residents.some((other) => other !== resident && other.stool === 'desk' && other.tableAt === at && other.floor === floor);

/** Acabou esta tarefa: passa à seguinte. */
export function finishTask(world: WorldState, resident: Resident, room: Room): void {
  if (resident.spot) resident.task = NEXT[resident.task];
  goToTask(world, resident, room);
}

/** Vai fazer a tarefa da vez. Só reserva o lugar quem já está na sala. Se estiver ocupado, espera e pergunta a cada passo. */
export function goToTask(world: WorldState, resident: Resident, room: Room): void {
  const { task, moduleAt } = resident;
  const post = STORAGE_POSTS[task];
  const x = moduleAt + post.x;
  const here = isIn(world, resident, room);
  const free = !isTaken(world, room, resident, x) && !(task === 'desk' && isDeskBusy(world, resident, room.floor, moduleAt));
  if (here && free) {
    const direct = task === 'desk' && resident.spot === 'pills';
    travel(world, resident, room, { x, depth: post.depth, spot: task, lane: FREE_DEPTH.storage });
    if (direct) approachDesk(resident, true);
  } else if (here && resident.state === 'doing' && !resident.spot && resident.activity === 'storage') {
    resident.remaining = 0;
  } else {
    travel(world, resident, room, {
      x: x + between(world, QUEUE.x.from, QUEUE.x.to), depth: between(world, QUEUE.depth.from, QUEUE.depth.to),
    });
  }
}

/** Um passo à mesa. Sozinho, escreve pelo tempo sorteado; com parceiro, até ele chegar aos porta-comprimidos. */
export function keepWriting(world: WorldState, resident: Resident): void {
  const partner = partnerOf(world, resident, world.layout.roomAt(resident.x, resident.floor)!);
  if (!partner) return;
  // Se o parceiro foi mais rápido, já espera a cadeira. Só acontece quando a dupla se forma
  const isComing = partner.task === 'desk' || (partner.spot === 'pills' && partner.state === 'doing');
  resident.remaining = isComing && resident.elapsed >= SHORTEST_NOTE ? 0 : Math.max(resident.remaining, STEP_SECONDS);
}
