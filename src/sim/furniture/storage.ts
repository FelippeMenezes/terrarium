// O depósito (`storage`): onde vão ficar os itens dos Reds. Por enquanto é só enfeite, e está tudo vazio: quais itens existem
// e o que fazem, o dono ainda vai definir. Roupas, armas e bugigangas já têm o seu móvel, feito de
// um objeto de tamanho normal; os pets ainda não.

import { CM, MODULE_WIDTH, WALL_WIDTH } from '../aquarium/map.ts';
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
/** Camadas de caixas de fósforo do gaveteiro. */
const ROWS = 4;
/** Medidas de verdade dos blocos de montar: de um pino ao outro, a altura do bloco e a da placa. */
const STUD = 0.8 * CM;
const BLOCK = 0.96 * CM;
const PLATE = 0.32 * CM;
/** A mesa: 12 por 6 pinos (9,6 x 4,8 cm), com quatro blocos de altura e uma placa por cima. */
const DESK = { halfWidth: 6 * STUD, halfDepth: 3 * STUD, height: 4 * BLOCK + PLATE };

/** Os móveis de um módulo. `x`: a partir do meio dele; `y`, do piso; `depth`, do vidro. `deep`: quanto sai da parede do fundo. */
export const STORAGE = {
  /** Roupas: gaveteiro de caixas de fósforo de cozinha, com a ponta para o vidro. Cada gaveta é a da própria caixa. */
  drawers: { x: DRAWERS_X, halfWidth: DRAWERS_HALF, rows: ROWS, height: ROWS * MATCHBOX.height, deep: MATCHBOX.length },
  /** Armas: duas latas de sardinha pequenas (9,4 x 6 x 2,1 cm) em pé, como um armário de aço. `lid`: a tampa, que é a porta. */
  tins: { x: DRAWERS_X + DRAWERS_HALF + 8 + 2 * TIN_HALF + TIN_GAP / 2, gap: TIN_GAP, halfWidth: TIN_HALF, height: 9.4 * CM, deep: 2.1 * CM, lid: 0.8 * CM },
  /** Bugigangas: três porta-comprimidos semanais (15 x 3,4 x 2,4 cm), um em cima do outro, no chão, encostados na parede. */
  pills: { x: PILLS_X, halfWidth: PILLS_HALF, strip: 3.4 * CM, strips: 3, deep: 2.4 * CM },
  /**
   * Escritório: mesa de blocos de montar, diante dos porta-comprimidos. No módulo da ponta, a lateral encosta na parede da
   * direita, junto da porta. `depth`: do vidro até o meio dela.
   */
  desk: { ...DESK, x: INNER - DESK.halfWidth, depth: 106 },
  /** Cadeira de palitos de picolé cortados, atrás da mesa, de frente para o vidro e um pouco virada (`turn`; em 0, ela fica de costas). `reach`: do meio até a quina. */
  chair: { x: INNER - 7 * STUD, depth: 142, turn: Math.PI + 0.35, reach: 18, height: 62 },
  /** Painel perfurado de oficina, com um furo a cada 2,56 cm (o de verdade tem 2,54): assim, 18 furos dão um módulo exato. */
  peg: MODULE_WIDTH / 18,
  /** Ganchos do painel, ainda sem nada: um a cada dois furos. */
  hooks: { y: 6.5 * (MODULE_WIDTH / 18), first: -7 * (MODULE_WIDTH / 18), count: 5, reach: 24 },
};
