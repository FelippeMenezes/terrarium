// Os postos das salas de energia (rodas), de água (registros e filtros) e de cardio (aparelhos) e do estande de tiro (raias), e quem dá a vez em
// qualquer sala de trabalho cheia. As regras são do dono. Na cozinha, no depósito, no ambiente clínico e no laboratório não há posto fixo: os Reds se revezam
// (pairs.ts), e na fábrica e no ateliê, também (shiftRoutine.ts).

import type { Room } from '../aquarium/layout.ts';
import type { PlacedSpot, SpotKind } from '../furniture/index.ts';
import { pointsOf } from '../residents/attributes.ts';
import { WORK_ATTRIBUTE } from '../residents/mood.ts';
import type { Resident } from '../types.ts';
import { isTaken } from './occupancy.ts';
import { middleOf, pick, type WorldState } from './WorldState.ts';

const POSTS: ReadonlySet<SpotKind> = new Set<SpotKind>(['wheel', 'valve', 'filter', 'rifle', 'bow', 'treadmill', 'bike']);
/** Este lugar é um posto, em que o Red fica até o jogador o tirar? O bebedouro e o banheiro da sala de água não são. */
export const isPost = (spot: SpotKind | null): boolean => spot !== null && POSTS.has(spot);

/**
 * O primeiro posto livre, da esquerda para a direita. Na sala de água, isso dá registro, filtro, registro, filtro... O `x`
 * já é o do mapa.
 */
export const firstFreePost = (world: WorldState, room: Room, resident: Resident): PlacedSpot | undefined =>
  world.layout.workSpots(room)
    .map((post) => ({ ...post, x: middleOf(room) + post.x }))
    .sort((a, b) => a.x - b.x)
    .find(({ x }) => !isTaken(world, room, resident, x));

/**
 * Quem sai da sala cheia para outro entrar: o que tem menos da habilidade daquele trabalho (WORK_ATTRIBUTE: Vigor na
 * energia, Observação na água, Agilidade na cozinha). No depósito, no ambiente clínico, no laboratório, na fábrica, no ateliê, na academia, no estande de tiro, na sala de cardio e na de circuito, que ainda não têm a sua, e no empate, o de menos pontos somando todos os VALORES. Se ainda houver empate, um deles, por
 * sorteio. Quem ainda está a caminho também conta, menos quem está chegando agora (`newcomer`).
 */
export function whoLeaves(world: WorldState, room: Room, newcomer: Resident): Resident | undefined {
  const workers = world.residents.filter(
    (one) => one !== newcomer && one.activity === room.activity && world.layout.roomAt(one.targetX, one.targetFloor) === room,
  );
  const lowestBy = (group: Resident[], score: (one: Resident) => number) => {
    const lowest = Math.min(...group.map(score));
    return group.filter((one) => score(one) === lowest);
  };
  const skill = WORK_ATTRIBUTE[room.activity];
  const weakest = skill ? lowestBy(workers, ({ attributes }) => attributes[skill]) : workers;
  const tied = lowestBy(weakest, ({ attributes }) => pointsOf(attributes));
  return tied.length > 1 ? pick(world, tied) : tied[0];
}
