// A rotina de quem trabalha no depósito e no ambiente clínico (os dois ciclos são regra do dono): passa por alguns lugares, em pé,
// senta-se à mesa para escrever e recomeça, sempre no mesmo módulo.
//
// Cada módulo recebe dois Reds, que se revezam como na cozinha. Aqui, o tempo elástico é o de escrever: quem está à mesa só se
// levanta quando o parceiro chega ao último lugar antes dela. Assim a cadeira já está livre quando ele vem, e nenhum espera o outro.

import type { Room } from '../aquarium/layout.ts';
import { FREE_DEPTH } from '../aquarium/map.ts';
import { arrivalPath, CLINIC_PATHS, type FloorPoint, type SeatKind, STORAGE_POSTS } from '../furniture/index.ts';
import type { Activity, Resident } from '../types.ts';
import { isIn, travel } from './journey.ts';
import { isTaken } from './occupancy.ts';
import { partnerOf } from './pairs.ts';
import { STEP_SECONDS } from './settings.ts';
import { followOwnPath } from './tableRoutine.ts';
import { between, type WorldState } from './WorldState.ts';

type Task = Resident['task'];
/** Cada tarefa e o ponto do corredor, ou diante do móvel, a que se vai para fazê-la. */
interface Round {
  order: readonly Task[];
  /** Por que profundidade cruzar a sala. */
  lane: number;
  posts: Partial<Record<Task, FloorPoint>>;
}
/** As tarefas de cada sala, em ordem. A mesa é sempre a última. */
const ROUNDS: Partial<Record<Activity, Round>> = {
  storage: { order: ['drawer', 'tin', 'pills', 'desk'], lane: FREE_DEPTH.storage!, posts: STORAGE_POSTS },
  clinic: {
    order: ['blisters', 'watch', 'desk'],
    // À frente da maca e da mesa, em linha reta: mais para o fundo, ele daria um salto para desviar delas
    lane: 60,
    posts: { blisters: CLINIC_PATHS.blisters[0], watch: CLINIC_PATHS.watch[0], desk: CLINIC_PATHS.desk[0] },
  },
};
/** Nesta sala se trabalha em ciclo, com a mesa no fim? */
export const hasRound = (activity: Activity): boolean => activity in ROUNDS;
/** A tarefa que vem antes desta. */
const before = ({ order }: Round, task: Task): Task => order.at(order.indexOf(task) - 1)!;

/** Onde se espera a vez, no corredor, perto do lugar que ainda está ocupado: `x` a partir dele. */
const QUEUE = { x: { from: -25, to: 25 }, depth: { from: 40, to: 65 } };

/** Quem acabou de se sentar escreve pelo menos por estes segundos, mesmo com o parceiro à espera. */
const SHORTEST_NOTE = 3;

/** Alguém ainda está neste lugar, ou no caminho entre ele e o corredor? Quem sai já reservou outro. */
const isSeatBusy = ({ residents }: WorldState, resident: Resident, floor: number, at: number, task: Task): boolean =>
  residents.some((other) => other !== resident && other.stool === task && other.tableAt === at && other.floor === floor);

/** Começa o ciclo, da primeira tarefa. */
export function startRound(world: WorldState, resident: Resident, room: Room): void {
  resident.task = ROUNDS[room.activity]!.order[0]!;
  goToTask(world, resident, room);
}

/** Acabou esta tarefa: passa à seguinte. */
export function finishTask(world: WorldState, resident: Resident, room: Room): void {
  const { order } = ROUNDS[room.activity]!;
  if (resident.spot) resident.task = order[(order.indexOf(resident.task) + 1) % order.length]!;
  goToTask(world, resident, room);
}

/** Vai fazer a tarefa da vez. Só reserva o lugar quem já está na sala. Se estiver ocupado, espera e pergunta a cada passo. */
function goToTask(world: WorldState, resident: Resident, room: Room): void {
  const { task, moduleAt } = resident;
  const round = ROUNDS[room.activity]!;
  const post = round.posts[task]!;
  const x = moduleAt + post.x;
  const here = isIn(world, resident, room);
  const free = !isTaken(world, room, resident, x) && !isSeatBusy(world, resident, room.floor, moduleAt, task);
  if (here && free) {
    const direct = resident.spot === before(round, task) && arrivalPath(room.activity, task as SeatKind) !== undefined;
    travel(world, resident, room, { x, depth: post.depth, spot: task, lane: round.lane });
    if (direct) followOwnPath(resident, task as SeatKind, true);
  } else if (here && resident.state === 'doing' && !resident.spot && resident.activity === room.activity) {
    resident.remaining = 0;
  } else {
    travel(world, resident, room, {
      x: x + between(world, QUEUE.x.from, QUEUE.x.to), depth: between(world, QUEUE.depth.from, QUEUE.depth.to),
    });
  }
}

/** Um passo à mesa. Sozinho, escreve pelo tempo sorteado; com parceiro, até ele chegar ao último lugar antes dela. */
export function keepWriting(world: WorldState, resident: Resident): void {
  const room = world.layout.roomAt(resident.x, resident.floor)!;
  const partner = partnerOf(world, resident, room);
  if (!partner) return;
  // Se o parceiro foi mais rápido, já espera a cadeira. Só acontece quando a dupla se forma
  const isComing = partner.task === 'desk' || (partner.spot === before(ROUNDS[room.activity]!, 'desk') && partner.state === 'doing');
  resident.remaining = isComing && resident.elapsed >= SHORTEST_NOTE ? 0 : Math.max(resident.remaining, STEP_SECONDS);
}
