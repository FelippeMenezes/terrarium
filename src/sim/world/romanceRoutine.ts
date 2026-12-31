// O casal no quarto. As regras são do dono: quem o jogador manda para lá fica à toa, sem sair. Se houver alguém do gênero
// oposto, os dois conversam, se beijam e vão para a cama de baixo livre mais à esquerda. Ela sai de lá grávida.

import type { Room } from '../aquarium/layout.ts';
import { BESIDE, bedsOf, BUNK } from '../furniture/index.ts';
import { bunkDepth, climbed, pregnant, ROMANCE } from '../residents/romance.ts';
import type { Resident } from '../types.ts';
import { isIn, standIn, travel } from './journey.ts';
import { STEP_SECONDS } from './settings.ts';
import { middleOf, type WorldState } from './WorldState.ts';

/** Está no quarto por ordem do jogador, sem par. A mulher grávida não namora de novo. */
const isSingle = ({ activity, romance, look }: Resident): boolean => activity === 'bedroom' && !romance && !look.pregnant;

/** O par deste Red, se ele tiver um. */
const partnerOf = ({ residents }: WorldState, { romance }: Resident): Resident | undefined =>
  romance ? residents.find(({ id }) => id === romance.partner) : undefined;

/**
 * Procura um par e uma cama livre no quarto em que está. Sem um dos dois, continua à toa e tenta de novo no passo seguinte.
 * A cama é reservada desde já: ninguém começa a namorar para depois esperar por ela.
 */
export function seekPartner(world: WorldState, resident: Resident): void {
  const room = world.layout.roomAt(resident.x, resident.floor);
  if (!room || room.activity !== 'bedroom' || !isSingle(resident)) return;
  const partner = world.residents.find(
    (other) => isSingle(other) && other.look.gender !== resident.look.gender && isIn(world, other, room),
  );
  const bed = partner && freeBed(world, room);
  if (!bed) return;
  // Cada um fica do lado em que já está: ninguém cruza com o outro
  const [left, right] = resident.x <= partner.x ? [resident, partner] : [partner, resident];
  meet(world, room, left, { partner: right.id, bunk: bed.x, side: -1 }, bed.entry);
  meet(world, room, right, { partner: left.id, bunk: bed.x, side: 1 }, bed.entry);
}

/** A primeira cama de baixo sem ninguém, da esquerda para a direita. Os números já são os do mapa. */
function freeBed({ residents }: WorldState, room: Room): { x: number; entry: number } | undefined {
  return bedsOf(room.modules)
    .map(({ x, entry }) => ({ x: middleOf(room) + x, entry: middleOf(room) + entry }))
    .find(({ x }) => !residents.some(({ romance, targetFloor }) => romance?.bunk === x && targetFloor === room.floor));
}

/** Vai para diante da cama, para ficar frente a frente com o par. */
function meet(world: WorldState, room: Room, resident: Resident, romance: NonNullable<Resident['romance']>, entry: number): void {
  resident.romance = romance;
  travel(world, resident, room, { x: entry + romance.side * BESIDE, depth: BUNK.standing, spot: 'bedside' });
}

/** Já está subindo na cama, dentro dela ou descendo: quem o jogador chamar agora precisa sair antes. */
export const isInBunk = ({ spot, state, elapsed }: Resident): boolean =>
  spot === 'bedside' && state === 'doing' && elapsed >= ROMANCE.climbIn.from;

/**
 * Um passo do encontro. O de número menor move os dois, para o relógio ser um só. Devolve o casal quando acaba.
 * Se o jogador chamou um deles, saem assim que a cortina se fecha, e ela não engravida.
 */
export function spendRomance(world: WorldState, resident: Resident): [Resident, Resident] | null {
  const partner = partnerOf(world, resident);
  if (!partner || resident.id > partner.id) return null;
  // O outro ainda está a caminho
  if (partner.state !== 'doing' || partner.spot !== 'bedside') return null;
  const couple: [Resident, Resident] = [resident, partner];
  const { hidden, seconds } = ROMANCE;
  const before = resident.elapsed;
  let elapsed = before + STEP_SECONDS;
  if (elapsed >= hidden.from && before < hidden.to) {
    if (couple.some(({ sentTo }) => sentTo)) elapsed = hidden.to;
    else if (elapsed >= hidden.to) {
      for (const one of couple) if (one.look.gender === 'female') one.look = pregnant(one.look);
    }
  }
  for (const one of couple) {
    const { depth } = one;
    one.elapsed = elapsed;
    one.remaining = seconds - elapsed;
    one.depth = bunkDepth(climbed(elapsed));
    one.walked += Math.abs(one.depth - depth);
  }
  if (elapsed < seconds) return null;
  for (const one of couple) one.romance = null;
  return couple;
}

/** Um dos dois foi embora antes de subir na cama: o outro volta a ficar à toa no quarto. */
export function breakUp(world: WorldState, resident: Resident): void {
  const partner = partnerOf(world, resident);
  resident.romance = null;
  if (!partner) return;
  partner.romance = null;
  standIn(world, partner, world.layout.roomAt(partner.targetX, partner.targetFloor)!);
}
