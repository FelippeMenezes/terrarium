// A rotina de quem cozinha (regras do dono): geladeira, chapa, buffet e geladeira de novo, sem parar, sempre no mesmo módulo.
// Cada módulo recebe dois Reds, que ficam em lados opostos do ciclo: enquanto um cozinha, o outro serve e busca mais comida.
//
// O segredo para nenhum esperar o outro é o tempo na chapa ser elástico. Cada Red anda em uma velocidade: com tempos fixos, o
// mais rápido alcançaria o mais lento. Por isso, quem cozinha só tira a comida quando o parceiro está acabando na geladeira.

import type { Room } from '../aquarium/layout.ts';
import { KITCHEN_POSTS } from '../furniture/index.ts';
import type { Resident } from '../types.ts';
import { isIn, travel } from './journey.ts';
import { isTaken } from './occupancy.ts';
import { COOKS_PER_MODULE, LANES, PAN_SECONDS, STEP_SECONDS } from './settings.ts';
import { between, middleOf, type WorldState } from './WorldState.ts';

type Station = keyof typeof KITCHEN_POSTS;

/** Onde se espera a geladeira, perto dela e fora do caminho: `x` a partir do lugar de quem a usa. */
const QUEUE = { x: { from: -5, to: 25 }, depth: { from: 40, to: 60 } };

/** Os Reds que cozinham neste módulo, ou estão a caminho dele. `at`: o meio do módulo, no mapa. */
const cooksAt = ({ residents }: WorldState, { floor }: Room, at: number): Resident[] =>
  residents.filter(({ activity, kitchenAt, targetFloor }) => activity === 'cook' && kitchenAt === at && targetFloor === floor);

/** O primeiro módulo que ainda não tem dois cozinheiros, da esquerda para a direita. undefined: a cozinha está cheia. */
export const firstFreeModule = (world: WorldState, room: Room, resident: Resident): number | undefined =>
  world.layout.modulesOf(room).find(
    (at) => cooksAt(world, room, at).filter((cook) => cook !== resident).length < COOKS_PER_MODULE,
  );

/**
 * O próximo passo do ciclo. Só reserva o lugar quem já está na sala: senão, quem viesse de longe travaria a geladeira para o
 * parceiro. Com o lugar ocupado, espera e pergunta de novo a cada passo. Não trava, porque o buffet sempre desocupa.
 */
export function goToKitchen(world: WorldState, resident: Resident, room: Room): void {
  const { meal, cooked, kitchenAt } = resident;
  const next: Station = !meal ? 'fridge' : cooked ? 'buffet' : 'stove';
  const here = isIn(world, resident, room);
  const post = world.layout.workSpots(room)
    .map((spot) => ({ ...spot, x: middleOf(room) + spot.x }))
    .find(({ kind, x }) => kind === next && Math.abs(x - kitchenAt - KITCHEN_POSTS[next].x) < 1)!;
  const atFridge = kitchenAt + KITCHEN_POSTS.fridge.x;
  if (here && !isTaken(world, room, resident, post.x)) {
    travel(world, resident, room, { x: post.x, depth: post.depth, spot: next, lane: LANES.to });
  } else if (meal || (here && resident.state === 'doing' && !resident.spot && Math.abs(resident.x - atFridge) < QUEUE.x.to + 1)) {
    resident.remaining = 0;
  } else {
    travel(world, resident, room, {
      x: atFridge + between(world, QUEUE.x.from, QUEUE.x.to), depth: between(world, QUEUE.depth.from, QUEUE.depth.to),
    });
  }
}

/** O outro cozinheiro do módulo, se já chegou à sala. */
const partnerOf = (world: WorldState, resident: Resident, room: Room): Resident | undefined =>
  cooksAt(world, room, resident.kitchenAt).find((other) => other !== resident && isIn(world, other, room));

/** Um passo na chapa. Sozinho, cozinha pelo tempo sorteado; com parceiro, até ele estar acabando na geladeira. */
export function tendStove(world: WorldState, resident: Resident): void {
  const room = world.layout.roomAt(resident.x, resident.floor)!;
  const partner = partnerOf(world, resident, room);
  // Já começou a tirar a comida da frigideira? `remaining` acabou de perder um passo.
  const takingOut = resident.remaining + STEP_SECONDS < PAN_SECONDS - STEP_SECONDS / 2;
  if (partner && !takingOut) {
    // Dois passos de folga: a chapa precisa estar livre quando ele sair da geladeira
    const almostDone = partner.spot === 'fridge' && partner.state === 'doing'
      && partner.remaining <= PAN_SECONDS + STEP_SECONDS * 2;
    // Antes disso, ele ainda está pondo a comida na frigideira
    const canStop = resident.elapsed >= PAN_SECONDS;
    resident.remaining = almostDone && canStop ? Math.min(resident.remaining, PAN_SECONDS) : Math.max(resident.remaining, PAN_SECONDS);
  }
  // Na metade do tempo, a comida fica pronta.
  if (resident.elapsed >= resident.remaining) resident.cooked = true;
}
