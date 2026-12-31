// O quarto (`sleep`): beliches de caixa de smartphone e o armário em que os Reds trocam de roupa.

import { BACK_WALL, CM } from '../aquarium/map.ts';
import type { Activity } from '../types.ts';
import { middlesOf, type Modules, nearestTo } from './modules.ts';
import type { Spot } from './spots.ts';

/**
 * Caixa de smartphone, no tamanho real: 16 x 8,7 x 2,6 cm. Cada uma dá um beliche: o fundo é a
 * cama de baixo, e a tampa, a de cima.
 */
export const PHONE_BOX = { length: 16 * CM, width: 8.7 * CM, height: 2.6 * CM };

/** Do meio do módulo até o meio de cada beliche: assim, os das pontas da sala encostam na parede lateral. */
const BUNK_SPREAD = 126;

/**
 * O quarto é o mesmo módulo, repetido 1, 2 ou 3 vezes (pedido do dono): um armário no meio da parede do fundo e um
 * beliche de cada lado, com a ponta virada para o vidro. Entre dois módulos sobra um vão, por onde um Red passa.
 */
export const bunksOf = (modules: Modules): number[] =>
  middlesOf(modules).flatMap((middle) => [middle - BUNK_SPREAD, middle + BUNK_SPREAD]);

export const closetsOf = middlesOf;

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
  /** Meio da escada, a partir do meio do beliche. Fica do lado do armário: ver ladderSide. */
  ladder: 30,
  /** Degraus até a cama de cima. O último fica na altura `rise`. */
  rungs: 7,
  /** Do meio até a beirada: do lado da parede, com os lápis; do outro, com a escada. */
  halfWidth: 43,
  ladderReach: 50,
};

/**
 * Armário do quarto, onde os Reds trocam de roupa: um por módulo (closetsOf), encostado na parede do fundo e feito de caixas
 * de creme dental achatadas. As duas portas abrem para fora. Medidas a partir do meio do módulo, do piso e, em `reach`
 * e `clear`, do vidro.
 */
export const CLOSET = {
  halfWidth: PHONE_BOX.width / 2, height: PHONE_BOX.length, deep: 5 * CM,
  /** Grossura de cada caixa achatada, uns 3 mm: a mesma nas portas e no resto. */
  thick: PHONE_BOX.height / 8,
  /** Puxador, uma cabeça de alfinete: distância da ponta da folha, altura e quanto sai dela. */
  knob: { inset: 4, height: 54, radius: 2, out: 4.5 },
  /** Onde o Red alcança os puxadores, e onde fica com as portas abertas, fora do caminho delas. */
  reach: BACK_WALL - 5 * CM - 24,
  clear: BACK_WALL - 5 * CM - 56,
};

/** Este ambiente tem armário? */
export const hasCloset = (activity: Activity) => activity === 'sleep';

/**
 * Para que lado do beliche fica a escada, sempre o do armário do módulo: 1 = direita, -1 = esquerda. `x`: a partir do
 * meio da sala.
 */
export const ladderSide = (x: number, modules: Modules): 1 | -1 => (x < nearestTo(x, closetsOf(modules)) ? 1 : -1);

/** Lugares de um quarto, a partir do meio dele. */
export const spotsOf = (modules: Modules): Spot[] => [
  ...bunksOf(modules).flatMap((x): Spot[] => [
    { kind: 'lower', x },
    { kind: 'upper', x: x + ladderSide(x, modules) * BUNK.ladder },
  ]),
  ...closetsOf(modules).map((x): Spot => ({ kind: 'closet', x })),
];
