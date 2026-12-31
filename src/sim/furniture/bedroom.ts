// O quarto (`bedroom`): beliches de caixa de smartphone e armários entreabertos. Os armários são enfeite; a cama de baixo é
// do casal (world/romanceRoutine.ts).

import { CM } from '../aquarium/map.ts';
import type { Activity } from '../types.ts';
import { middlesOf, type Modules } from './modules.ts';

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

/** Medidas de um beliche. Em profundidade: o meio, a ponta da frente, até onde se anda diante dele e o travesseiro. */
export const BUNK = {
  depth: BED_DEPTH,
  front: BED_DEPTH - PHONE_BOX.length / 2,
  standing: 88,
  pillow: 193,
  /** Altura do colchão da cama de baixo. */
  mattress: 22.5,
  /** Quanto a cama de cima está acima da de baixo. */
  rise: 95,
  /** Meio da escada, a partir do meio do beliche. Fica do lado do armário. */
  ladder: 30,
  /** Degraus até a cama de cima. O último fica na altura `rise`. */
  rungs: 7,
  /** Do meio até a beirada: do lado da parede, com os lápis; do outro, com a escada. */
  halfWidth: 43,
  ladderReach: 50,
};

/** Quanto cada um do casal fica para o lado, a partir do meio dos dois. */
export const BESIDE = 16;

/**
 * As camas de baixo, da esquerda para a direita. `x`: o meio do beliche. `entry`: o meio do casal, um pouco para o lado
 * oposto ao da escada, que ocupa parte da ponta da cama.
 */
export const bedsOf = (modules: Modules): { x: number; entry: number }[] =>
  middlesOf(modules).flatMap((middle) => [-1, 1].map((side) => ({
    x: middle + side * BUNK_SPREAD,
    entry: middle + side * (BUNK_SPREAD + 13),
  })));

/**
 * Armário do quarto: um por módulo (closetsOf), encostado na parede do fundo e feito de caixas
 * de creme dental achatadas. As duas portas ficam entreabertas (scenery/closets.ts). Medidas a partir do meio do
 * módulo e do piso.
 */
export const CLOSET = {
  halfWidth: PHONE_BOX.width / 2, height: PHONE_BOX.length, deep: 5 * CM,
  /** Grossura de cada caixa achatada, uns 3 mm: a mesma nas portas e no resto. */
  thick: PHONE_BOX.height / 8,
  /** Puxador, uma cabeça de alfinete: distância da ponta da folha, altura e quanto sai dela. */
  knob: { inset: 4, height: 54, radius: 2, out: 4.5 },
};

/** Este ambiente tem armário? */
export const hasCloset = (activity: Activity) => activity === 'bedroom';
