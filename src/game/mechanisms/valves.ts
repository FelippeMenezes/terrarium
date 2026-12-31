import type { Layout, Room } from '../../sim/aquarium/layout.ts';
import { STATION, WATER_POSTS } from '../../sim/furniture/index.ts';
import type { Resident } from '../../sim/types.ts';
import { VALVE_SWEEP, valvePull } from '../residents/characters.ts';

// Os volantes dos registros da sala de tratamento de água. É só visual, como as rodas: quem trabalha, e por quanto
// tempo, é com a simulação.

/** O volante de um registro e o giro dele. */
export interface Valve {
  room: Room;
  /** Meio do volante no mapa. */
  x: number;
  floor: number;
  /** Quanto está girado, em radianos. Positivo: no sentido contrário ao do relógio. */
  angle: number;
  /** Quem está com as mãos nele, e em que ângulo o volante estava quando pegou. */
  worker: number | null;
  from: number;
}

export type Worker = Pick<Resident, 'id' | 'spot' | 'state' | 'targetX' | 'targetFloor'>;

/** Está no lugar de trabalho dele, na sala de água. */
export const isTreatingWater = ({ spot, state }: Pick<Worker, 'spot' | 'state'>) =>
  state === 'doing' && (spot === 'filter' || spot === 'valve');

/** Segundos de cada puxada, e quantas seguidas ele dá para um lado, e depois para o outro. */
const PULL_SECONDS = 1.5;
const PULLS = 4;

/** Puxar para baixo pelo lado direito gira o volante no sentido do relógio; pelo esquerdo, no contrário. */
const PULL_SIGN = -Math.sign(WATER_POSTS.valve.x);

/**
 * Onde estão as mãos e o volante neste instante. As duas coisas saem da mesma conta: é o que impede a mão de
 * escorregar no aro. `cycle`: ponto da animação `valve`, que anda para trás na volta.
 */
export function valveTurn(id: number, now: number): { cycle: number; angle: number } {
  // O id desencontra os vizinhos
  const pulls = (now / 1000 / PULL_SECONDS + id * 0.37) % (PULLS * 2);
  const done = Math.floor(pulls);
  const going = done < PULLS;
  const cycle = going ? pulls - done : 1 - (pulls - done);
  return { cycle, angle: PULL_SIGN * VALVE_SWEEP * ((going ? done : PULLS * 2 - 1 - done) + valvePull(cycle)) };
}

/** De onde o Red fica até o eixo do volante. */
const HAND_TO_AXLE = -WATER_POSTS.valve.x;

/** Todos os registros do aquário. */
export const valvesOf = (layout: Layout): Valve[] => layout.rooms.flatMap((room) => (
  layout.workSpots(room).filter(({ kind }) => kind === 'valve').map(({ x }) => ({
    room, x: room.left + room.width / 2 + x + HAND_TO_AXLE, floor: room.floor, angle: 0, worker: null, from: 0,
  }))));
/** Gira os volantes de quem está trabalhando. Devolve se algum se mexeu. */
export function turnValves(valves: readonly Valve[], residents: readonly Worker[], now: number): boolean {
  let moving = false;
  for (const valve of valves) {
    const worker = residents.find((resident) => resident.spot === 'valve' && isTreatingWater(resident)
      && resident.targetFloor === valve.floor && Math.abs(resident.targetX + HAND_TO_AXLE - valve.x) < 1);
    if (!worker) {
      valve.worker = null;
      continue;
    }
    moving = true;
    const { angle } = valveTurn(worker.id, now);
    if (valve.worker !== worker.id) {
      valve.worker = worker.id;
      // Continua de onde o outro parou, sem salto
      valve.from = valve.angle - angle;
    }
    valve.angle = valve.from + angle;
  }
  return moving;
}

/**
 * Volante de ferro pintado de vermelho, com a porca de latão no meio (pedido do dono, a partir de uma foto). Igual nos
 * dois modos.
 */
export const VALVE_COLORS = { rim: '#c4101c', light: '#e23a3e', dark: '#5c060c', nut: '#c9b083' };
/** Quantos raios ligam o aro do volante ao meio. */
export const VALVE_SPOKES = 5;
/** Meia largura e meia grossura do aro, meia largura dos raios, e raio do miolo e da porca. */
export const VALVE_SHAPE = { rim: 4.4, thick: 2.8, spoke: 3.1, hub: 6.6, nut: 3 };
/** Do eixo até o meio do aro. */
export const VALVE_TRACK = STATION.valve.radius - 1.5;
/** A beirada de fora é ondulada, para a mão não escorregar: 15 gomos. */
const LOBES = { count: 15, high: 1.1 };
/** Quanto a onda avança naquele ângulo, e a inclinação dela, para a luz. */
export const valveLobe = (angle: number) => ({
  out: LOBES.high * Math.cos(angle * LOBES.count),
  slope: (-LOBES.high * LOBES.count * Math.sin(angle * LOBES.count)) / STATION.valve.radius,
});
