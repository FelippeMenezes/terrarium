// A rotina do quarto. Antes de se deitar, o Red vai ao armário e põe o pijama; ao acordar, volta lá e se veste (regra do
// dono). Cada armário tem a sua fila, e cada cama, um dono só.

import type { Room } from '../aquarium/layout.ts';
import { BUNK, CLOSET, closetsOf, ladderSide, nearestTo } from '../furniture/index.ts';
import { CHANGE, changingDepth } from '../residents/changing.ts';
import { type Outfit, PAJAMAS, pickOutfit } from '../residents/wardrobe.ts';
import type { Resident } from '../types.ts';
import { travel } from './journey.ts';
import { bedsOf, freeSpot } from './occupancy.ts';
import { QUEUE, RUG, RUN_CHANCE } from './settings.ts';
import { between, middleOf, randomX, type WorldState } from './WorldState.ts';

/** Dorme, no beliche ou no tapete. Diante do armário a atividade da sala é dormir, mas ninguém dorme. */
export const isAsleep = ({ state, activity, spot }: Resident): boolean =>
  state === 'doing' && activity === 'sleep' && spot !== 'closet';

/** De que lado do beliche em que está fica a escada. */
export function sideAt({ layout }: WorldState, { x, floor }: Resident): 1 | -1 {
  const room = layout.roomAt(x, floor)!;
  return ladderSide(x - room.left - room.width / 2, room.modules);
}

/** O x, no mapa, do armário mais perto deste ponto do quarto. É assim que se sabe em que fila alguém está. */
function closetNear(room: Room, x: number): number {
  const middle = middleOf(room);
  return middle + nearestTo(x - middle, closetsOf(room.modules));
}

/** Este ponto fica no pedaço do quarto que é deste armário? `closet`: o x dele no mapa. */
const isAtCloset = ({ layout }: WorldState, room: Room, closet: number, x: number, floor: number): boolean =>
  layout.roomAt(x, floor) === room && closetNear(room, x) === closet;

/**
 * Vai para perto do armário com menos gente e, no empate, do mais próximo. Só entra na fila: quem usa o armário, e quando,
 * é com `takeCloset`.
 */
export function goToCloset(world: WorldState, resident: Resident, room: Room, changing: 'nightwear' | 'daywear'): void {
  const closets = closetsOf(room.modules).map((at) => {
    const x = middleOf(room) + at;
    const queue = world.residents.filter((other) => (
      other !== resident && other.changing && isAtCloset(world, room, x, other.targetX, other.targetFloor)));
    return { x, queue: queue.length, away: Math.abs(x - resident.x) };
  }).sort((a, b) => a.queue - b.queue || a.away - b.away);
  const side = world.random() < 0.5 ? -1 : 1;
  const x = closets[0]!.x + side * between(world, QUEUE.from, QUEUE.to);
  resident.changing = changing;
  resident.waited = 0;
  travel(world, resident, room, { x, depth: between(world, QUEUE.near, QUEUE.deep) });
}

/** Se já está no quarto, o armário em que espera está livre e é a vez dele, reserva e vai até as portas. */
export function takeCloset(world: WorldState, resident: Resident): void {
  const { layout, residents } = world;
  const { x, floor, targetX, targetFloor, leavingBed, route } = resident;
  if (leavingBed || route.length > 0 || floor !== targetFloor) return;
  const room = layout.roomAt(targetX, targetFloor)!;
  if (layout.roomAt(x, floor) !== room) return;

  // Cada armário tem a sua fila: a dos vizinhos não conta.
  const closet = closetNear(room, targetX);
  for (const other of residents) {
    if (other === resident || other.floor !== floor) continue;
    // Quem acabou de se trocar ainda está saindo: entre os beliches e o armário não cabem dois.
    const inside = other.depth > BUNK.standing && isAtCloset(world, room, closet, other.x, floor);
    const ahead = other.changing && isAtCloset(world, room, closet, other.targetX, other.targetFloor)
      && (other.spot === 'closet' || other.waited > resident.waited);
    if (inside || ahead) return;
  }

  resident.spot = 'closet';
  resident.targetX = closet;
  resident.targetDepth = CLOSET.reach;
  if (resident.state === 'waiting') {
    // Sai de onde está parado, sem voltar antes para a faixa de travessia.
    resident.state = 'moving';
    resident.lane = resident.depth;
    resident.onLane = true;
  }
}

/** A troca, passo a passo: recua para as portas abrirem e, no alto do salto, já está com a outra roupa. */
export function changeClothes(resident: Resident): void {
  resident.depth = changingDepth(resident.elapsed);
  const outfit = resident.changing === 'nightwear' ? PAJAMAS : resident.dayOutfit;
  // A folga é da soma dos passos de 0,1 s, que não dá um número redondo.
  if (resident.elapsed > CHANGE.dress - 0.01 && resident.look.outfit !== outfit) dress(resident, outfit);
}

/** Um visual novo, em vez de mexer no atual: é assim que o desenho percebe a troca. */
function dress(resident: Resident, outfit: Outfit): void {
  resident.look = { ...resident.look, outfit };
}

/** A cama só é escolhida aqui, já de pijama: quem ainda está a caminho não segura lugar. Sem cama livre, vai para o tapete. */
export function goToBed(world: WorldState, resident: Resident, room: Room): void {
  const bed = freeSpot(world, room, resident, bedsOf(room));
  const x = bed ? bed.x : randomX(world, room);
  const [, deepest] = world.layout.depthRange(x, room.floor);
  resident.changing = null;
  travel(world, resident, room, { x, depth: bed ? deepest : between(world, RUG.from, RUG.to), spot: bed?.kind });
}

/** Acorda, decide se está com pressa, escolhe a roupa do dia e vai ao armário. */
export function wakeUp(world: WorldState, resident: Resident, room: Room): void {
  // Sorteia ao acordar, e vale até dormir de novo, mesmo que faça outras coisas no caminho.
  resident.running = world.random() < RUN_CHANCE;
  // Já escolhe a roupa: o modo de imagens precisa de tempo para fotografá-la antes da troca.
  resident.dayOutfit = pickOutfit(resident.look.gender, resident.dayOutfit, world.random);
  goToCloset(world, resident, room, 'daywear');
}
