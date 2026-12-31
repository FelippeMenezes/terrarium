// A rotina de quem trabalha no depósito, no ambiente clínico e no laboratório (os três ciclos são regra do dono): passa por alguns
// lugares, em ordem, e recomeça, sempre no mesmo módulo.
//
// Cada módulo recebe dois Reds, que se revezam como na cozinha. Em cada sala, uma das tarefas tem
// tempo elástico: à mesa, escrever; no laboratório, pensar diante do telão. Quem está nela só sai quando o parceiro começa a tarefa
// anterior. Assim o lugar já está livre quando ele vem, e nenhum espera o outro.

import type { Room } from '../aquarium/layout.ts';
import { FREE_DEPTH } from '../aquarium/map.ts';
import { arrivalPath, CLINIC_PATHS, type FloorPoint, LAB_POSTS, type SeatKind, STORAGE_POSTS } from '../furniture/index.ts';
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
  /** A de tempo elástico. */
  flexible: Task;
  /** Por que profundidade cruzar a sala. */
  lane: number;
  /** De uma tarefa à seguinte, vai em linha reta: não há nada no meio. */
  direct?: boolean;
  posts: Partial<Record<Task, FloorPoint>>;
}
/** As tarefas de cada sala, em ordem. */
const ROUNDS: Partial<Record<Activity, Round>> = {
  storage: { order: ['drawer', 'tin', 'pills', 'desk'], flexible: 'desk', lane: FREE_DEPTH.storage!, posts: STORAGE_POSTS },
  clinic: {
    order: ['blisters', 'watch', 'desk'],
    flexible: 'desk',
    // À frente da maca e da mesa, em linha reta: mais para o fundo, ele daria um salto para desviar delas
    lane: 60,
    posts: { blisters: CLINIC_PATHS.blisters[0], watch: CLINIC_PATHS.watch[0], desk: CLINIC_PATHS.desk[0] },
  },
  // Quem chega passa à frente do robô e do drone. De uma tarefa à outra, vai em linha reta (pedido do dono)
  lab: { order: ['spar', 'compute', 'fly'], flexible: 'compute', lane: 60, direct: true, posts: LAB_POSTS },
};
/** Nesta sala se trabalha em ciclo? */
export const hasRound = (activity: Activity): boolean => activity in ROUNDS;
/** A tarefa que vem antes desta. */
const before = ({ order }: Round, task: Task): Task => order.at(order.indexOf(task) - 1)!;

/** Onde se espera a vez, no corredor, perto do lugar que ainda está ocupado: `x` a partir dele. */
const QUEUE = { x: { from: -25, to: 25 }, depth: { from: 40, to: 65 } };

/** Quem acabou de começar a tarefa elástica fica nela pelo menos por estes segundos, mesmo com o parceiro à espera. */
const SHORTEST_STAY = 3;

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
    const inSequence = resident.spot === before(round, task);
    travel(world, resident, room, { x, depth: post.depth, spot: task, lane: round.lane, direct: inSequence && round.direct });
    if (inSequence && arrivalPath(room.activity, task as SeatKind)) followOwnPath(resident, task as SeatKind, true);
  } else if (here && resident.state === 'doing' && !resident.spot && resident.activity === room.activity) {
    resident.remaining = 0;
  } else {
    travel(world, resident, room, {
      x: x + between(world, QUEUE.x.from, QUEUE.x.to), depth: between(world, QUEUE.depth.from, QUEUE.depth.to),
    });
  }
}

/** Um passo na tarefa elástica. Sozinho, dura o tempo sorteado; com parceiro, até ele começar a tarefa anterior. */
export function stretchTask(world: WorldState, resident: Resident): void {
  const round = ROUNDS[resident.activity];
  if (!round || resident.spot !== round.flexible) return;
  const room = world.layout.roomAt(resident.x, resident.floor)!;
  const partner = partnerOf(world, resident, room);
  if (!partner) return;
  // Se o parceiro foi mais rápido, já espera o lugar. Só acontece quando a dupla se forma
  const isComing = partner.task === round.flexible || (partner.spot === before(round, round.flexible) && partner.state === 'doing');
  resident.remaining = isComing && resident.elapsed >= SHORTEST_STAY ? 0 : Math.max(resident.remaining, STEP_SECONDS);
}
