// A rotina da fábrica de armas, do ateliê, da academia e da sala de circuito (regra do dono): um Red em cada posto, 5 segundos em cada um, sempre em ciclo. São seis
// postos nas duas primeiras, e a sala toda é uma equipe só. Nas de treino são dois em cada módulo, e cada módulo tem a sua dupla, como na cozinha.
//
// Com a equipe completa, todo posto está ocupado: se cada um esperasse o seguinte ficar livre, ninguém sairia do lugar. Por isso a troca é em
// grupo, como a troca de turno de uma linha de montagem: quem acabou olha o posto seguinte; se o dono dele também acabou, olha o próximo, e
// assim por diante. Se a fila termina em um posto livre, ou dá a volta e chega a quem perguntou, todos dela andam juntos, no
// mesmo passo. Assim nunca há dois Reds em um posto, nem uma espera sem fim.
//
// Quem anda mais depressa chega antes ao posto seguinte. Os seus 5 segundos acabam antes, e ele continua trabalhando até a vez de trocar.

import type { Room } from '../aquarium/layout.ts';
import { ATELIER_POSTS, ATELIER_TASKS, type AtelierTask, CIRCUIT_POSTS, CIRCUIT_TASKS, type CircuitTask, FACTORY_POSTS, FACTORY_TASKS, type FactoryTask, GYM_POSTS, GYM_TASKS, type GymTask } from '../furniture/index.ts';
import type { AttributeId } from '../residents/attributes.ts';
import { agilityAfterSet, improve, skillAfterSet } from '../residents/training.ts';
import type { Activity, Resident } from '../types.ts';
import { isIn, travel } from './journey.ts';
import { throwFrom } from './tires.ts';
import { between, middleOf, type WorldState } from './WorldState.ts';

type Task = FactoryTask | AtelierTask | GymTask | CircuitTask;
/** O que uma sala de treino desenvolve: a habilidade, onde se contam as séries e quantos pontos ela tem depois de mais uma. */
interface Training { skill: AttributeId; count: 'sets' | 'circuitSets'; after: (points: number, sets: number) => number }
/**
 * O rodízio de uma sala: os postos, na ordem do ciclo, e onde cada um fica, a partir do meio dela. Cabe um Red por posto. `perModule`:
 * os postos se repetem em cada módulo, e ninguém troca de módulo. `trains`: só nas salas de treino.
 */
interface Shift { tasks: readonly Task[]; posts: Partial<Record<Task, { x: number; depth: number }>>; perModule?: true; trains?: Training }
/** As salas em que se trabalha em rodízio. Outra entra com uma linha. */
const SHIFTS: Partial<Record<Activity, Shift>> = {
  factory: { tasks: FACTORY_TASKS, posts: FACTORY_POSTS },
  atelier: { tasks: ATELIER_TASKS, posts: ATELIER_POSTS },
  gym: { tasks: GYM_TASKS, posts: GYM_POSTS, perModule: true, trains: { skill: 'vigor', count: 'sets', after: skillAfterSet } },
  circuit: { tasks: CIRCUIT_TASKS, posts: CIRCUIT_POSTS, perModule: true, trains: { skill: 'agility', count: 'circuitSets', after: agilityAfterSet } },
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

/** Os outros da equipe deste módulo (`at`, no mapa), e quem está a caminho dela. */
const teamOf = ({ residents, layout }: WorldState, room: Room, resident: Resident, at = resident.moduleAt): Resident[] => residents.filter(
  (one) => one !== resident && one.activity === room.activity && one.moduleAt === at && layout.roomAt(one.targetX, one.targetFloor) === room,
);
/** O meio da primeira equipe com vaga, da esquerda para a direita. undefined: a sala está cheia. */
export function firstOpenTeam(world: WorldState, room: Room, resident: Resident): number | undefined {
  const { perModule, tasks } = shiftOf(room);
  const middles = perModule ? world.layout.modulesOf(room) : [middleOf(room)];
  return middles.find((at) => teamOf(world, room, resident, at).length < tasks.length);
}

/** Vai para o primeiro posto que ninguém ocupa nem tem em vista. */
export function startShift(world: WorldState, resident: Resident, room: Room): void {
  const { tasks } = shiftOf(room);
  const wanted = teamOf(world, room, resident).map(taskOf);
  resident.task = tasks.find((task) => !wanted.includes(task)) ?? tasks[0]!;
  takePost(world, resident, room);
}

/** Acabaram os 5 segundos: troca de posto com os outros, se já for a hora. Senão, continua trabalhando e pergunta a cada passo. */
export function finishShift(world: WorldState, resident: Resident, room: Room): void {
  if (!resident.spot) return takePost(world, resident, room);
  for (const one of whoMoves(world, resident, room)) {
    completeSet(one, shiftOf(room));
    one.task = nextTask(shiftOf(room), taskOf(one));
    goTo(world, one, room);
  }
}

/** Em uma sala de treino, mais uma série completa. Quem sai no meio dela não a conta. */
function completeSet(resident: Resident, { trains }: Shift): void {
  if (!trains) return;
  const { skill, count, after } = trains;
  resident[count]++;
  improve(resident, skill, after(resident.attributes[skill], resident[count]));
}

/** Todos os que trocam de posto junto com ele. Vazio: alguém à frente ainda não acabou. */
function whoMoves(world: WorldState, resident: Resident, room: Room): Resident[] {
  const team = teamOf(world, room, resident);
  const shift = shiftOf(room);
  const chain = [resident];
  for (;;) {
    const ahead = team.find(({ spot }) => spot === nextTask(shift, taskOf(chain.at(-1)!)));
    // Ninguém no posto, ou é o de quem perguntou, e a fila deu a volta
    if (!ahead) return chain;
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
    const busy = teamOf(world, room, resident).map(({ spot }) => spot);
    const at = tasks.indexOf(taskOf(resident));
    const order = tasks.map((_, i) => tasks[(at + i) % tasks.length]!);
    // A equipe nunca tem mais Reds que postos: sempre sobra um
    resident.task = order.find((task) => !busy.includes(task))!;
    return goTo(world, resident, room);
  }
  travel(world, resident, room, {
    x: resident.moduleAt + posts[taskOf(resident)]!.x + between(world, QUEUE.x.from, QUEUE.x.to),
    depth: between(world, QUEUE.depth.from, QUEUE.depth.to),
  });
}

/** Reserva o posto da tarefa e vai até ele. */
function goTo(world: WorldState, resident: Resident, room: Room): void {
  const task = taskOf(resident);
  const post = shiftOf(room).posts[task]!;
  // No pneu, do lado em que ele caiu da última vez
  const x = resident.moduleAt + post.x + (task === 'flip' ? throwFrom(world, room.floor, resident.moduleAt) : 0);
  travel(world, resident, room, { x, depth: post.depth, spot: task, lane: x > resident.x ? LANES.right : LANES.left });
}
