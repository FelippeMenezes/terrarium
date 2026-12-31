// A rotina de quem come (fluxo pedido pelo dono): buffet, cadeira e, depois da refeição, o caminho de volta contornando a mesa.
// Quem come se serve pelo lado do buffet, e nunca atrapalha os cozinheiros, que usam a frente (BUFFET_SIDE).

import type { Room } from '../aquarium/layout.ts';
import { ARRIVAL_PATHS, BUFFET_SIDE, pathLength, pointAlong, SEAT_PATHS, type SeatKind, STOOL_PATHS, STOOLS } from '../furniture/index.ts';
import { approach } from '../math.ts';
import type { Resident } from '../types.ts';
import { isIn, travel } from './journey.ts';
import { nearestFree } from './occupancy.ts';
import { walkSpeed } from './pace.ts';
import { EAT_SECONDS, LANES, SIT_SECONDS, STEP_SECONDS, WRITE_SECONDS } from './settings.ts';
import { between, lasting, type WorldState } from './WorldState.ts';

/** Onde se espera a vez, perto do buffet e fora do caminho dos cozinheiros: `x` a partir do meio do módulo. */
const QUEUE = { x: { from: 85, to: 125 }, depth: { from: 50, to: LANES.to } };

/** Quem come ou vai comer na mesa deste módulo, ou ainda se levanta dela. Quem só espera a vez não conta. */
const atTable = ({ residents }: WorldState, resident: Resident, { floor }: Room, middle: number): Resident[] =>
  residents.filter((other) => other !== resident && other.tableAt === middle
    && (other.stool ? other.floor === floor : other.activity === 'eat' && other.spot !== null && other.targetFloor === floor));

/**
 * Quem veio comer: primeiro, o buffet de um módulo com cadeira livre, que já fica garantida: a comida e a cadeira são do
 * mesmo módulo (regra do dono). Só reserva quando já está na sala: senão, quem viesse de longe seguraria a fila. Até lá,
 * espera por perto e pergunta de novo a cada passo.
 */
export function goToBuffet(world: WorldState, resident: Resident, room: Room): void {
  const here = isIn(world, resident, room);
  const open = here ? world.layout.modulesOf(room).filter((middle) => atTable(world, resident, room, middle).length < STOOLS.length) : [];
  const buffet = nearestFree(world, room, resident,
    ({ kind, x }) => kind === 'buffetSide' && open.some((middle) => Math.abs(x - middle - BUFFET_SIDE.x) < 1));
  if (buffet) {
    travel(world, resident, room, { ...buffet, spot: buffet.kind, lane: LANES.to });
    resident.tableAt = open.find((middle) => Math.abs(buffet.x - middle - BUFFET_SIDE.x) < 1)!;
  } else if (here && resident.state === 'doing' && resident.activity === 'eat' && !resident.spot) resident.remaining = 0;
  else waitForBuffet(world, resident, room);
}

/** Vai para perto do buffet em que há menos gente comendo ou esperando. */
function waitForBuffet(world: WorldState, resident: Resident, room: Room): void {
  const middles = world.layout.modulesOf(room);
  const near = (middle: number) => world.residents.filter(
    (other) => other !== resident && other.activity === 'eat' && other.targetFloor === room.floor
      && Math.abs(other.targetX - middle) < room.width / middles.length / 2,
  ).length;
  const [middle] = middles.sort((a, b) => near(a) - near(b));
  travel(world, resident, room, {
    x: middle! + between(world, QUEUE.x.from, QUEUE.x.to), depth: between(world, QUEUE.depth.from, QUEUE.depth.to),
  });
}

/** Com a comida na mão, vai direto do buffet à cadeira livre deste módulo. Sempre há uma: só se serve quem tem onde se sentar. */
export function goToTable(world: WorldState, resident: Resident, room: Room): void {
  const others = atTable(world, resident, room, resident.tableAt);
  // A de trás primeiro: é a mais perto do buffet
  const stool = [...STOOLS].reverse().find((kind) => !others.some((other) => other.stool === kind || other.spot === kind))!;
  const [aisle] = STOOL_PATHS[stool];
  travel(world, resident, room, { x: resident.tableAt + aisle!.x, depth: aisle!.depth, spot: stool });
  resident.stool = stool;
  resident.served = true;
  resident.tucked = 0;
}

/**
 * No depósito, começa o caminho até a cadeira. `direct`: vem dos porta-comprimidos, por trás da mesa; senão, chegou ao corredor
 * e a contorna.
 */
export function approachDesk(resident: Resident, direct = false): void {
  resident.stool = 'desk';
  resident.tableAt = resident.moduleAt;
  resident.served = direct;
  resident.tucked = 0;
}

/** Um passo de quem já está junto da mesa: vai para a cadeira que reservou ou, se já é outro o destino, sai dela. */
export function moveAtTable(world: WorldState, resident: Resident, stool: SeatKind): void {
  if (stool === resident.spot) takeSeat(world, resident, stool);
  else leaveTable(resident, stool);
}

/** Contorna a mesa, até ficar entre ela e a cadeira, e se senta. */
function takeSeat(world: WorldState, resident: Resident, stool: SeatKind): void {
  if (resident.served) {
    const length = pathLength(ARRIVAL_PATHS[stool]);
    followPath(resident, stool, length);
    if (resident.tucked < length) return;
    // Os dois caminhos acabam no mesmo ponto: daqui em diante, vale o da saída
    resident.served = false;
    resident.tucked = pathLength(SEAT_PATHS[stool]);
    return;
  }
  // No depósito, quem esperou a vez no corredor chega pelo caminho da saída
  const length = pathLength(SEAT_PATHS[stool]);
  if (resident.tucked < length) {
    followPath(resident, stool, length);
    return;
  }
  resident.seated = approach(resident.seated, 1, STEP_SECONDS / SIT_SECONDS);
  if (resident.seated < 1) return;
  resident.state = 'doing';
  resident.remaining = lasting(world, stool === 'desk' ? WRITE_SECONDS : EAT_SECONDS);
  resident.elapsed = 0;
}

/**
 * Levanta e vai para o corredor da sala, sem atravessar a mesa. Só depois segue viagem. Quem é chamado antes de chegar à
 * cadeira volta por onde veio.
 */
function leaveTable(resident: Resident, stool: SeatKind): void {
  if (resident.seated > 0) {
    resident.seated = approach(resident.seated, 0, STEP_SECONDS / SIT_SECONDS);
    return;
  }
  followPath(resident, stool, 0);
  if (resident.tucked === 0) resident.stool = null;
}

/** Anda um passo pelo caminho em que está, até a distância `to` do começo dele. */
function followPath(resident: Resident, stool: SeatKind, to: number): void {
  const { x, depth } = resident;
  resident.tucked = approach(resident.tucked, to, walkSpeed(resident) * STEP_SECONDS);
  const path = (resident.served ? ARRIVAL_PATHS : SEAT_PATHS)[stool];
  const point = pointAlong(path, resident.tucked);
  resident.x = resident.tableAt + point.x;
  resident.depth = point.depth;
  resident.walked += Math.hypot(resident.x - x, resident.depth - depth);
}
