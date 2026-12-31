// O depósito (`storage`): onde vão ficar os itens dos Reds. Por enquanto é só enfeite, e está tudo vazio: quais itens existem
// e o que fazem, o dono ainda vai definir. Roupas, armas e bugigangas já têm o seu móvel, feito de
// um objeto de tamanho normal; os pets ainda não.

import { BACK_WALL, CM, MODULE_WIDTH, WALL_WIDTH } from '../aquarium/map.ts';
import { MATCHBOX } from './kitchen.ts';

/** Do meio do módulo até a parede, na sala pequena. Os módulos são iguais, e por isso vale para todas. */
const INNER = MODULE_WIDTH / 2 - WALL_WIDTH;
/** Folga entre um móvel e a parede lateral. */
const SNUG = 2;

const DRAWERS_HALF = 1.5 * MATCHBOX.width;
const DRAWERS_X = -INNER + SNUG + DRAWERS_HALF;
const TIN_HALF = 3 * CM;
/** Entre uma latinha e a outra. */
const TIN_GAP = 1.6;
const PILLS_HALF = 7.5 * CM;
const PILLS_X = INNER - SNUG - PILLS_HALF;
const STEP = { length: 3.2 * CM, width: 1.6 * CM, height: 0.96 * CM, count: 3 };

/** Os móveis de um módulo. `x`: a partir do meio dele; `y`, do piso; `depth`, do vidro. `deep`: quanto sai da parede do fundo. */
export const STORAGE = {
  /** Roupas: gaveteiro de caixas de fósforo de cozinha, com a ponta para o vidro. Cada gaveta é a da própria caixa. */
  drawers: { x: DRAWERS_X, halfWidth: DRAWERS_HALF, height: 7 * MATCHBOX.height, deep: MATCHBOX.length },
  /** Armas: duas latas de sardinha pequenas (9,4 x 6 x 2,1 cm) em pé, como um armário de aço. `lid`: a tampa, que é a porta. */
  tins: { x: DRAWERS_X + DRAWERS_HALF + 8 + 2 * TIN_HALF + TIN_GAP / 2, gap: TIN_GAP, halfWidth: TIN_HALF, height: 9.4 * CM, deep: 2.1 * CM, lid: 0.8 * CM },
  /** Bugigangas: três porta-comprimidos semanais (15 x 3,4 x 2,4 cm), um em cima do outro, no chão, encostados na parede. */
  pills: { x: PILLS_X, halfWidth: PILLS_HALF, strip: 3.4 * CM, strips: 3, deep: 2.4 * CM },
  /** Escadinha de blocos de montar (3,2 x 1,6 x 0,96 cm), encostada no gaveteiro. `depth`: a ponta de trás. */
  steps: { ...STEP, x: DRAWERS_X, depth: BACK_WALL - MATCHBOX.length - SNUG },
  /** Painel perfurado de oficina, com um furo a cada 2,56 cm (o de verdade tem 2,54): assim, 18 furos dão um módulo exato. */
  peg: MODULE_WIDTH / 18,
  /** Ganchos do painel, ainda sem nada: um a cada dois furos. */
  hooks: { y: 6.5 * (MODULE_WIDTH / 18), first: -7 * (MODULE_WIDTH / 18), count: 5, reach: 24 },
  /** Fita de rotulador, de 18 mm. */
  tape: 1.8 * CM,
};

/** Os rótulos, colados na parede, em cima de cada móvel. `half`: metade do comprimento. */
export const STORAGE_LABELS = [
  { text: 'ROUPAS', x: STORAGE.drawers.x, y: 104, half: 26 },
  { text: 'ARMAS', x: STORAGE.tins.x, y: 104, half: 23 },
  { text: 'BUGIGANGAS', x: STORAGE.pills.x, y: 104, half: 38 },
];
