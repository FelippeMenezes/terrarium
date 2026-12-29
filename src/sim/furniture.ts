import { BACK_WALL, CM, MODULE_WIDTH } from './map.ts';
import type { Activity } from './types.ts';

// O tamanho e o lugar de cada móvel, em cada tamanho de sala. A simulação (camas e obstáculos),
// a luz dos Reds e a ferramenta que gera a arte (tools/bake) leem este mesmo arquivo.
// Tudo em `x` a partir do meio da sala. Mudou algo? Rode "npm run bake:rooms".

/** Ambientes que já existem. Para criar outro, comece por aqui. */
export const ROOMS: Activity[] = ['sleep', 'idle'];

/** Quantos módulos vizinhos e iguais formam a sala. */
export type Modules = 1 | 2 | 3;
type BySize<T> = Record<Modules, T>;

/**
 * Caixa de smartphone, no tamanho real: 16 x 8,7 x 2,6 cm. Cada uma dá um beliche: o fundo é a
 * cama de baixo, e a tampa, a de cima.
 */
export const PHONE_BOX = { length: 16 * CM, width: 8.7 * CM, height: 2.6 * CM };

/**
 * Os beliches ficam com a ponta virada para o vidro: o primeiro encostado na parede lateral, e
 * os outros com um vão entre eles, por onde um Red passa. No meio da parede do fundo, o closet.
 */
export const DORMITORY: BySize<{ bunks: number[]; stamps?: number; photo?: number }> = {
  1: { bunks: [-116, 116] },
  2: { bunks: [-296, -131, 131, 296], stamps: -210, photo: 210 },
  3: { bunks: [-476, -316, -156, 156, 316, 476], stamps: -392, photo: 392 },
};

/**
 * Onde ficam os furos do canudo de ar (AIR). No quarto, em cima de cada beliche; nas outras salas,
 * nos mesmos lugares, para o encanamento ser igual no aquário todo.
 */
export const airHolesOf = (modules: Modules): number[] => DORMITORY[modules].bunks;

const BED_DEPTH = 173;
/** Medidas de um beliche. Em profundidade: a ponta da frente, o meio e onde se fica de pé. */
export const BUNK = {
  depth: BED_DEPTH,
  front: BED_DEPTH - PHONE_BOX.length / 2,
  standing: 88,
  /** Onde fica o quadril de quem está deitado. */
  hip: 159,
  /** Altura do colchão de baixo, e quanto o de cima está acima dele. */
  height: 22,
  rise: 95,
  /** Meio da escada, a partir do meio do beliche. Fica do lado do meio da sala: ver ladderSide. */
  ladder: 30,
  /** Degraus até a cama de cima. O último fica na altura `rise`. */
  rungs: 7,
  /** Do meio até a beirada: do lado da parede, com os lápis; do outro, com a escada. */
  halfWidth: 43,
  ladderReach: 50,
};

/**
 * Closet, que para quem joga é o banheiro, onde os Reds trocam de roupa: um vão na parede do fundo, no meio da sala, fechado por uma porta de
 * saloon. As duas folhas são caixas de creme dental em pé, e o vão tem o tamanho de uma caixa de
 * smartphone. `inside`: a profundidade em que o Red fica lá dentro, já longe do
 * giro das folhas.
 */
export const CLOSET = {
  halfWidth: PHONE_BOX.width / 2, height: PHONE_BOX.length, deep: 92, inside: BACK_WALL + 64,
};
export const hasCloset = (activity: Activity) => activity === 'sleep';

/**
 * Canos de ar, iguais em todas as salas: canudos dobráveis, no tamanho real. O principal segue a quina entre o teto e
 * a parede do fundo, de uma parede lateral à outra; do meio dele sai outro, que termina aberto no meio
 * do teto. O principal tem furos, por onde sai o ar: ver airHolesOf.
 */
export const AIR = {
  /** Raio dos canudos, de bubble tea (12 mm de grossura), e dos furos, onde caberia um de milk-shake (8 mm). */
  main: 0.6 * CM,
  hole: 0.4 * CM,
  /** Do meio do canudo principal até o teto e até a parede. */
  inset: 9,
  /** Profundidade da saída do meio do teto. */
  middle: BACK_WALL / 2,
};

/**
 * Eletricidade, igual em todas as salas: dois fios vermelhos por cima dos canudos de ar, pelo mesmo
 * caminho, de onde sai um ramal pelo teto até cada lâmpada de LED. Onde o fio está desencapado, aparece o cobre.
 */
export const POWER = {
  /** Raio do fio de casa, com a capa (3 mm de grossura), e do cobre de dentro. */
  wire: 0.15 * CM,
  copper: 0.09 * CM,
  /** Do meio do fio até o teto. */
  inset: 1.5,
  /** LED redonda de 10 mm, com a ponta para baixo: raio, altura e profundidade. Fica entre o vidro e a saída de ar. */
  led: { radius: 0.5 * CM, height: 1.2 * CM, depth: 70 },
};
/** Uma lâmpada no meio de cada módulo: ficam sempre simétricas, e só há uma no centro se o número for ímpar. */
export const ledsOf = (modules: Modules): number[] =>
  Array.from({ length: modules }, (_, i) => (i - (modules - 1) / 2) * MODULE_WIDTH);

/** Para que lado do beliche fica a escada: 1 = direita, -1 = esquerda. `x`: a partir do meio da sala. */
export const ladderSide = (x: number): 1 | -1 => (x < 0 ? 1 : -1);

/** Lugar que um Red reserva só para si: a cama de baixo, a de cima ou o closet. */
export type SpotKind = 'lower' | 'upper' | 'closet';
export interface Spot { kind: SpotKind; /** Onde se para para usá-lo. */ x: number }

/** Lugares de um quarto, a partir do meio dele. */
export const spotsOf = (modules: Modules): Spot[] => [
  ...DORMITORY[modules].bunks.flatMap((x): Spot[] => [
    { kind: 'lower', x },
    { kind: 'upper', x: x + ladderSide(x) * BUNK.ladder },
  ]),
  { kind: 'closet', x: 0 },
];

/** Móvel que avança para a frente: até onde se caminha diante dele. */
export interface Obstacle { x: number; halfWidth: number; freeDepth: number }

const besideBunks = (modules: Modules): Obstacle[] =>
  DORMITORY[modules].bunks.map((x) => ({ x, halfWidth: BUNK.ladderReach, freeDepth: BUNK.standing }));

const OBSTACLES: Partial<Record<Activity, BySize<Obstacle[]>>> = {
  sleep: { 1: besideBunks(1), 2: besideBunks(2), 3: besideBunks(3) },
};

export const obstaclesOf = (activity: Activity, modules: Modules): Obstacle[] =>
  OBSTACLES[activity]?.[modules] ?? [];
