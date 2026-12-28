import type { Activity } from './types.ts';

// Planta do aquário: andares empilhados, cada um com salas largas separadas por
// elevadores. Medidas em unidades do mundo.

export const FLOORS = 25;
export const ROOMS_PER_FLOOR = 3;
export const ROOM_WIDTH = 920;
export const SHAFT_WIDTH = 100;

const STRIDE = ROOM_WIDTH + SHAFT_WIDTH;
export const WORLD_WIDTH = STRIDE * ROOMS_PER_FLOOR - SHAFT_WIDTH;

/** Centro de cada elevador. Todos atendem todos os andares. */
export const ELEVATORS = Array.from(
  { length: ROOMS_PER_FLOOR - 1 }, (_, i) => STRIDE * i + ROOM_WIDTH + SHAFT_WIDTH / 2,
);

export interface Room {
  activity: Activity;
  floor: number;
  /** Borda esquerda. */
  left: number;
}

// Disposição variada, que se repete de 5 em 5 andares.
const PATTERN: Activity[][] = [
  ['party', 'sleep', 'eat'],
  ['eat', 'party', 'sleep'],
  ['sleep', 'eat', 'party'],
  ['party', 'eat', 'sleep'],
  ['eat', 'sleep', 'party'],
];

export const ROOMS: Room[] = Array.from({ length: FLOORS }, (_, floor) =>
  PATTERN[floor % PATTERN.length]!.map((activity, column) => ({
    activity, floor, left: column * STRIDE,
  })),
).flat();

/** Elevador que dá o menor caminho entre duas posições. */
export function bestElevator(from: number, to: number): number {
  const cost = (x: number) => Math.abs(from - x) + Math.abs(to - x);
  return ELEVATORS.reduce((best, x) => (cost(x) < cost(best) ? x : best));
}

/** Corredor livre entre o vidro e os móveis. */
export const AISLE = 80;

/** Até onde se caminha para o fundo, em cada tipo de sala. */
const FREE_DEPTH: Record<Activity, number> = { eat: 138, sleep: 145, party: 150 };

/** Móveis que avançam para a frente. `x` conta a partir do meio da sala. */
const OBSTACLES: Record<Activity, { x: number; halfWidth: number; freeDepth: number }[]> = {
  eat: [
    { x: -30, halfWidth: 88, freeDepth: 88 }, // mesas de carretel
    { x: 190, halfWidth: 88, freeDepth: 88 },
    { x: -368, halfWidth: 60, freeDepth: 122 }, // geladeira
  ],
  sleep: [],
  party: [
    { x: -372, halfWidth: 65, freeDepth: 122 }, // caixas de som
    { x: 372, halfWidth: 65, freeDepth: 122 },
  ],
};

/**
 * Camas de cada dormitório: `x` a partir do meio da sala; meio e beirada do colchão, em
 * profundidade; e a altura dele.
 * Os valores vêm do modelo 3D (matchboxBed, em tools/bake/rooms.glsl).
 */
export const BEDS = { x: [-325, -135, 0, 135, 325], depth: 194, front: 167, height: 27 };

/** Trecho rente às paredes laterais em que se anda só na frente. */
const EDGE = 30;

/**
 * Profundidade máxima em um ponto do andar. Perto dos móveis e dos elevadores ela cai
 * em 45 graus, e assim o caminho os contorna sem precisar de busca de rota.
 */
export function maxDepth(x: number, floor: number): number {
  const column = Math.floor(x / STRIDE);
  const inside = x - column * STRIDE;
  const room = ROOMS[floor * ROOMS_PER_FLOOR + column];
  if (!room || inside > ROOM_WIDTH) return 0;

  const toWall = Math.min(inside, ROOM_WIDTH - inside) - EDGE;
  let limit = Math.min(FREE_DEPTH[room.activity], Math.max(0, toWall));
  for (const { x: center, halfWidth, freeDepth } of OBSTACLES[room.activity]) {
    const away = Math.max(0, Math.abs(inside - ROOM_WIDTH / 2 - center) - halfWidth);
    limit = Math.min(limit, freeDepth + away);
  }
  return limit;
}
