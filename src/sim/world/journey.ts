// Ir de um lugar a outro: escolher o destino (`travel`), o caminho de elevadores (`routeTo`) e dar cada passo (`walk`).

import type { Room } from '../aquarium/layout.ts';
import { FREE_DEPTH } from '../aquarium/map.ts';
import type { SpotKind } from '../furniture/index.ts';
import { approach, clamp } from '../math.ts';
import type { Resident, Stop } from '../types.ts';
import { isRunning, runSpeed, walkSpeed } from './pace.ts';
import { LANES, STEP_SECONDS } from './settings.ts';
import { between, randomX, type WorldState } from './WorldState.ts';

/** Aonde ir: o ponto do mapa e, se for um lugar reservável, qual. A reserva vale desde já, com o Red ainda a caminho. */
interface Destination {
  x: number;
  depth: number;
  spot?: SpotKind | null;
  /** Por que profundidade cruzar a sala. Sem ela, um sorteio, para nem todos andarem na mesma linha. */
  lane?: number;
  /** Em linha reta. Só para um lugar da mesma sala, sem nada no meio. */
  direct?: boolean;
}

/** Manda o Red a um ponto de uma sala. Ele larga o lugar em que estava e reserva o novo. */
export function travel(world: WorldState, resident: Resident, room: Room, { x, depth, spot = null, lane, direct = false }: Destination): void {
  resident.spot = spot;
  resident.targetX = x;
  resident.targetFloor = room.floor;
  resident.targetDepth = depth;
  resident.lane = lane ?? between(world, LANES.from, LANES.to);
  resident.direct = direct;
  resident.onLane = false;
  resident.route = routeTo(world, resident, { x, floor: room.floor });
  resident.state = 'moving';
}

/** Já está dentro desta sala? */
export const isIn = ({ layout }: WorldState, { x, floor }: Resident, room: Room): boolean => layout.roomAt(x, floor) === room;

/** Vai para um ponto qualquer da sala, sem reservar lugar nenhum. */
export function standIn(world: WorldState, resident: Resident, room: Room): void {
  travel(world, resident, room, anyPoint(world, room));
}

/** Um ponto qualquer da sala, livre de móveis. */
export function anyPoint(world: WorldState, room: Room): { x: number; depth: number } {
  const x = randomX(world, room);
  const [nearest, deepest] = world.layout.depthRange(x, room.floor);
  return { x, depth: between(world, Math.max(LANES.from, nearest), Math.min(deepest, FREE_DEPTH[room.activity] ?? deepest)) };
}

/** Viagens de elevador até lá. Quem está entre dois andares segue até um deles, a não ser que continue no mesmo elevador. */
function routeTo({ layout }: WorldState, { x, floor }: Resident, to: Stop): Stop[] {
  const near = { x, floor: Math.round(floor) };
  const route = layout.route(near, to) ?? [];
  return floor === near.floor || route[0]?.x === x ? route : [near, ...route];
}

/** Quanto ele anda em um passo da simulação. */
export const strideOf = (resident: Resident): number =>
  (isRunning(resident) ? runSpeed(resident) : walkSpeed(resident)) * STEP_SECONDS;

/**
 * Dá um passo em direção a um ponto do andar. O trajeto tem três partes: vai de frente (ou de costas) até a faixa de
 * travessia (`lane`), cruza a sala de lado e, chegando ao ponto, entra até a profundidade final. Com `direct`, é uma reta só.
 */
export function walk({ layout }: WorldState, resident: Resident, x: number, finalDepth: number): void {
  const stride = strideOf(resident);
  const { x: fromX, depth: fromDepth, floor, lane } = resident;
  /** A profundidade mais perto da desejada em que se pode andar neste ponto, sem entrar em móvel nem parede. */
  const allowed = (depth: number, at: number) => clamp(depth, ...layout.depthRange(at, floor));

  if (resident.direct) {
    const far = Math.hypot(x - fromX, finalDepth - fromDepth);
    const part = far <= stride ? 1 : stride / far;
    resident.x = part === 1 ? x : fromX + (x - fromX) * part;
    resident.depth = part === 1 ? finalDepth : fromDepth + (finalDepth - fromDepth) * part;
  } else if (!resident.onLane) {
    const goal = allowed(lane, fromX);
    resident.depth = approach(fromDepth, goal, stride);
    resident.onLane = resident.depth === goal;
  } else if (fromX !== x) {
    const next = allowed(lane, approach(fromX, x, stride));
    // Na diagonal, anda menos de lado, para não acelerar.
    const step = next === fromDepth ? stride : stride * Math.SQRT1_2;
    resident.x = approach(fromX, x, step);
    resident.depth = allowed(approach(fromDepth, lane, step), resident.x);
  } else {
    resident.depth = approach(fromDepth, finalDepth, stride);
  }
  resident.walked += Math.hypot(resident.x - fromX, resident.depth - fromDepth);
}
