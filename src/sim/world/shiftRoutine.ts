// A rotina da fábrica de armas e do ateliê (regra do dono): seis Reds em seis postos, 5 segundos em cada um, sempre em ciclo.
//
// Com a sala cheia, todo posto está ocupado: se cada um esperasse o seguinte ficar livre, ninguém sairia do lugar. Por isso a troca é em
// grupo, como a troca de turno de uma linha de montagem: quem acabou olha o posto seguinte; se o dono dele também acabou, olha o próximo, e
// assim por diante. Se a fila termina em um posto livre, ou dá a volta e chega a quem perguntou, todos dela andam juntos, no
// mesmo passo. Assim nunca há dois Reds em um posto, nem uma espera sem fim.
//
// Quem anda mais depressa chega antes ao posto seguinte. Os seus 5 segundos acabam antes, e ele continua trabalhando até a vez de trocar.

import type { Room } from '../aquarium/layout.ts';
import { ATELIER_POSTS, ATELIER_TASKS, type AtelierTask, FACTORY_POSTS, FACTORY_TASKS, type FactoryTask } from '../furniture/index.ts';
import type { Activity, Resident } from '../types.ts';
import { isIn, travel } from './journey.ts';
import { between, middleOf, type WorldState } from './WorldState.ts';

type Task = FactoryTask | AtelierTask;
/** O rodízio de uma sala: os postos, na ordem do ciclo, e onde cada um fica, a partir do meio dela. Cabe um Red por posto. */
interface Shift { tasks: readonly Task[]; posts: Partial<Record<Task, { x: number; depth: number }>> }
/** As salas em que se trabalha em rodízio. Outra entra com uma linha. */
const SHIFTS: Partial<Record<Activity, Shift>> = {
  factory: { tasks: FACTORY_TASKS, posts: FACTORY_POSTS },
  atelier: { tasks: ATELIER_TASKS, posts: ATELIER_POSTS },
};
/** Nesta sala se trabalha em rodízio? */
export const hasShift = (activity: Activity): boolean => SHIFTS[activity] !== undefined;
const shiftOf = ({ activity }: Room): Shift => SHIFTS[activity]!;

/** A mão de cada sentido: quem vai para a direita passa mais perto dos postos, e quem volta, mais perto do vidro. */
const LANES = { right: 56, left: 32 };
/** Onde espera quem acabou de chegar à sala: `x` a partir do posto. */
const QUEUE = { x: { from: -25, to: 25 }, depth: { from: 32, to: 56 } };

const nextTask = ({ tasks }: Shift, task: Task): Task => tasks[(tasks.indexOf(task) + 1) % tasks.length]!;
/** Nesta rotina, a tarefa é sempre uma das da sala: startShift a escolhe. */
const taskOf = ({ task }: Resident) => task as Task;

/** Quem trabalha nesta sala, ou está a caminho dela. */
const teamOf = ({ residents, layout }: WorldState, room: Room): Resident[] => residents.filter(
  (one) => one.activity === room.activity && layout.roomAt(one.targetX, one.targetFloor) === room,
);
/** Ainda cabe mais um? */
export const isTeamFull = (world: WorldState, room: Room, resident: Resident): boolean =>
  teamOf(world, room).filter((one) => one !== resident).length >= shiftOf(room).tasks.length;

/** Vai para o primeiro posto que ninguém ocupa nem tem em vista. */
export function startShift(world: WorldState, resident: Resident, room: Room): void {
  const { tasks } = shiftOf(room);
  const wanted = teamOf(world, room).filter((one) => one !== resident).map(taskOf);
  resident.task = tasks.find((task) => !wanted.includes(task)) ?? tasks[0]!;
  takePost(world, resident, room);
}

/** Acabaram os 5 segundos: troca de posto com os outros, se já for a hora. Senão, continua trabalhando e pergunta a cada passo. */
export function finishShift(world: WorldState, resident: Resident, room: Room): void {
  if (!resident.spot) return takePost(world, resident, room);
  for (const one of whoMoves(world, resident, room)) {
    one.task = nextTask(shiftOf(room), taskOf(one));
    goTo(world, one, room);
  }
}

/** Todos os que trocam de posto junto com ele. Vazio: alguém à frente ainda não acabou. */
function whoMoves(world: WorldState, resident: Resident, room: Room): Resident[] {
  const team = teamOf(world, room);
  const shift = shiftOf(room);
  const chain = [resident];
  for (;;) {
    const ahead = team.find(({ spot }) => spot === nextTask(shift, taskOf(chain.at(-1)!)));
    if (!ahead || ahead === resident) return chain;
    if (ahead.state !== 'doing' || ahead.remaining > 0) return [];
    chain.push(ahead);
  }
}

/**
 * Só reserva um posto quem já está na sala: senão, quem vem de longe faria todos os outros esperarem. Até lá, vai para perto do posto que
 * tem em vista; ao chegar, pega o que estiver livre.
 */
function takePost(world: WorldState, resident: Resident, room: Room): void {
  const { tasks, posts } = shiftOf(room);
  if (isIn(world, resident, room)) {
    const busy = teamOf(world, room).filter((one) => one !== resident).map(({ spot }) => spot);
    const at = tasks.indexOf(taskOf(resident));
    const order = tasks.map((_, i) => tasks[(at + i) % tasks.length]!);
    // Com no máximo seis na sala, sempre sobra um
    resident.task = order.find((task) => !busy.includes(task))!;
    return goTo(world, resident, room);
  }
  travel(world, resident, room, {
    x: middleOf(room) + posts[taskOf(resident)]!.x + between(world, QUEUE.x.from, QUEUE.x.to),
    depth: between(world, QUEUE.depth.from, QUEUE.depth.to),
  });
}

/** Reserva o posto da tarefa e vai até ele. */
function goTo(world: WorldState, resident: Resident, room: Room): void {
  const task = taskOf(resident);
  const post = shiftOf(room).posts[task]!;
  const x = middleOf(room) + post.x;
  travel(world, resident, room, { x, depth: post.depth, spot: task, lane: x > resident.x ? LANES.right : LANES.left });
}
