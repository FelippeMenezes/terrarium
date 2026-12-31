// A rotina de quem come (fluxo pedido pelo dono): buffet, cadeira e, depois da refeição, o caminho de volta contornando a mesa.
// Quem come se serve pelo lado do buffet, e nunca atrapalha os cozinheiros, que usam a frente (BUFFET_SIDE).

import type { Room } from '../aquarium/layout.ts';
import { arrivalPath, BUFFET_SIDE, type FloorPoint, pathLength, pointAlong, SEAT_PATHS, type SeatKind, type SpotKind, STOOL_PATHS, STOOLS } from '../furniture/index.ts';
import { approach } from '../math.ts';
import type { Resident } from '../types.ts';
import { isIn, travel } from './journey.ts';
import { nearestFree } from './occupancy.ts';
import { walkSpeed } from './pace.ts';
import { BROWSE_SECONDS, EAT_SECONDS, LANES, PONDER_SECONDS, SIT_SECONDS, STEP_SECONDS, WRITE_SECONDS } from './settings.ts';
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

/** Neste lugar se fica em pé, e por quantos segundos. Nos outros, senta-se. */
const STANDING: Partial<Record<SeatKind, number>> = { blisters: BROWSE_SECONDS, watch: PONDER_SECONDS };

/** Chegou ao corredor diante de um lugar com caminho próprio? As cadeiras da cozinha se reservam antes, em goToTable. */
export const hasOwnPath = (spot: SpotKind | null): spot is SeatKind => spot === 'desk' || spot === 'blisters' || spot === 'watch';

/** No depósito e no ambiente clínico, começa o caminho até o lugar. `direct`: vem do lugar anterior, por um atalho; senão, do corredor. */
export function followOwnPath(resident: Resident, seat: SeatKind, direct = false): void {
  resident.stool = seat;
  // O destino é o começo do caminho: dele sai o módulo, em qualquer sala
  resident.tableAt = resident.targetX - SEAT_PATHS[seat][0]!.x;
  resident.served = direct;
  resident.tucked = 0;
}

/** Um passo de quem já está junto da mesa: vai para o lugar que reservou ou, se já é outro o destino, sai dele. */
export function moveAtTable(world: WorldState, resident: Resident, stool: SeatKind): void {
  if (stool === resident.spot) takeSeat(world, resident, stool);
  else leaveTable(world, resident, stool);
}

/** O caminho em que está. O tipo vem da sala, e não da atividade, que muda assim que o jogador o chama. */
const pathOf = ({ layout }: WorldState, { served, x, floor }: Resident, stool: SeatKind): FloorPoint[] =>
  (served && arrivalPath(layout.roomAt(x, floor)!.activity, stool)) || SEAT_PATHS[stool];

/** Contorna a mesa, até ficar entre ela e a cadeira, e se senta. Nos lugares em pé, só chega. */
function takeSeat(world: WorldState, resident: Resident, stool: SeatKind): void {
  if (resident.served) {
    endShortcut(world, resident, stool);
    return;
  }
  // No depósito, quem esperou a vez no corredor chega pelo caminho da saída
  const length = pathLength(SEAT_PATHS[stool]);
  if (resident.tucked < length) {
    followPath(world, resident, stool, length);
    return;
  }
  const standing = STANDING[stool];
  if (standing === undefined) resident.seated = approach(resident.seated, 1, STEP_SECONDS / SIT_SECONDS);
  if (standing === undefined && resident.seated < 1) return;
  resident.state = 'doing';
  resident.remaining = standing ?? lasting(world, stool === 'desk' ? WRITE_SECONDS : EAT_SECONDS);
  resident.elapsed = 0;
}

/** Segue o atalho até o fim. Ele e o caminho da saída acabam no mesmo ponto: dali em diante, vale o da saída. */
function endShortcut(world: WorldState, resident: Resident, stool: SeatKind): void {
  const length = pathLength(pathOf(world, resident, stool));
  followPath(world, resident, stool, length);
  if (resident.tucked < length) return;
  resident.served = false;
  resident.tucked = pathLength(SEAT_PATHS[stool]);
}

/**
 * Levanta e vai para o corredor da sala, sem atravessar a mesa. Só depois segue viagem. Quem é chamado antes de chegar à
 * cadeira volta por onde veio.
 */
function leaveTable(world: WorldState, resident: Resident, stool: SeatKind): void {
  if (resident.seated > 0) {
    resident.seated = approach(resident.seated, 0, STEP_SECONDS / SIT_SECONDS);
    return;
  }
  // Este atalho começa atrás da maca, de onde não há como seguir reto: acaba de chegar e sai pelo corredor
  if (resident.served && stool === 'watch') {
    endShortcut(world, resident, stool);
    return;
  }
  followPath(world, resident, stool, 0);
  if (resident.tucked === 0) resident.stool = null;
}

/** Anda um passo pelo caminho em que está, até a distância `to` do começo dele. */
function followPath(world: WorldState, resident: Resident, stool: SeatKind, to: number): void {
  const { x, depth } = resident;
  resident.tucked = approach(resident.tucked, to, walkSpeed(resident) * STEP_SECONDS);
  const point = pointAlong(pathOf(world, resident, stool), resident.tucked);
  resident.x = resident.tableAt + point.x;
  resident.depth = point.depth;
  resident.walked += Math.hypot(resident.x - x, resident.depth - depth);
}
