import type { Activity } from './types.ts';

// Planta do aquário: andares empilhados, cada um com salas largas separadas por
// elevadores. Medidas em unidades do mundo.

export const FLOORS = 25;
export const ROOMS_PER_FLOOR = 3;
export const ROOM_WIDTH = 920;
export const SHAFT_WIDTH = 100;
/** Grossura das paredes laterais. Fica dentro da largura da sala. */
export const WALL_WIDTH = 20;
/** Distância do vidro até o meio das portas laterais e do elevador. */
export const DOOR_DEPTH = 100;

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

/** A esta distância da borda da sala, o Red já está alinhado com a porta. */
const EDGE = WALL_WIDTH + 20;

/**
 * Entre que profundidades se pode andar em um ponto do andar. Perto das paredes, o espaço se
 * afunila em 45 graus até a porta; perto dos móveis, recua do mesmo jeito. Assim o caminho
 * contorna tudo sem precisar de busca de rota.
 */
export function depthRange(x: number, floor: number): [nearest: number, deepest: number] {
  const column = Math.floor(x / STRIDE);
  const inside = x - column * STRIDE;
  const room = ROOMS[floor * ROOMS_PER_FLOOR + column];
  if (!room || inside > ROOM_WIDTH) return [DOOR_DEPTH, DOOR_DEPTH];

  const slack = Math.max(0, Math.min(inside, ROOM_WIDTH - inside) - EDGE);
  let deepest = Math.min(FREE_DEPTH[room.activity], DOOR_DEPTH + slack);
  for (const { x: center, halfWidth, freeDepth } of OBSTACLES[room.activity]) {
    const away = Math.max(0, Math.abs(inside - ROOM_WIDTH / 2 - center) - halfWidth);
    deepest = Math.min(deepest, freeDepth + away);
  }
  return [Math.max(0, DOOR_DEPTH - slack), deepest];
}
