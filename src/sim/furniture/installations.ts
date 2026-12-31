// Instalações que se repetem em todas as salas, junto ao teto: canudos de ar, fios elétricos, lâmpadas e a água contra
// incêndio. São só visuais: nenhuma delas é regra de jogo.

import { BACK_WALL, CM, MODULE_WIDTH } from '../aquarium/map.ts';
import { bunksOf } from './bedroom.ts';
import { type BySize, middlesOf } from './modules.ts';

/**
 * Onde ficam os furos do canudo de ar (AIR). No quarto, em cima de cada beliche; nas outras salas,
 * nos mesmos lugares, para o encanamento ser igual no aquário todo.
 */
export const airHolesOf = bunksOf;

/**
 * Canos de ar, iguais em todas as salas: canudos dobráveis, no tamanho real. O principal segue a quina entre o teto e
 * a parede do fundo, de uma parede lateral à outra; dele sai outro, que termina aberto no teto
 * (AIR_OUTLET). O principal tem furos, por onde sai o ar: ver airHolesOf.
 */
export const AIR = {
  /** Raio dos canudos, de bubble tea (12 mm de grossura), e dos furos, onde caberia um de milk-shake (8 mm). */
  main: 0.6 * CM,
  hole: 0.4 * CM,
  /** Do meio do canudo principal até o teto e até a parede. */
  inset: 9,
  /** Profundidade da saída do teto. */
  middle: BACK_WALL / 2,
};

/**
 * x da saída de ar do teto. Na sala menor, o centro é da LED: a saída fica de um lado, e o sprinkler, do outro (escolha
 * do dono). O meio exato até a parede daria na escada do beliche, e quem sobe bateria a cabeça.
 */
export const AIR_OUTLET: BySize<number> = { 1: -60, 2: 0, 3: 0 };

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

/** Uma lâmpada no meio de cada módulo. */
export const ledsOf = middlesOf;

/**
 * Encanamento contra incêndio, igual em todas as salas: tubos de caneta sextavada transparente, cheios de água, emendados
 * com pedaços de tampa azul. O principal corre pela parede do fundo, embaixo do canudo de ar. De cada ramal, no teto,
 * pende um sprinkler: a tampa borrifadora de um perfume, de cabeça para baixo. Por enquanto é só visual.
 */
export const WATER = {
  /** Do meio até as faces do tubo (8 mm de grossura), e raio das emendas. */
  pipe: 0.4 * CM,
  joint: 0.55 * CM,
  /** O principal: do teto até o meio dele, e da parede do fundo até o meio dele. */
  drop: 24,
  gap: 8,
  /** Onde o ramal sobe, a partir da parede, já na frente do canudo de ar; e do teto até o meio dele. */
  rise: 21,
  inset: 7.3,
  sprinkler: {
    /** Do teto até a ponta. */
    height: 28,
    /** Anel de metal (15 mm) e botão (11 mm). */
    ring: 0.75 * CM,
    button: 0.55 * CM,
  },
};

/**
 * Onde ficam os sprinklers (escolha do dono): na sala menor, do outro lado da LED, espelhando a saída de ar; na média, um
 * entre cada LED e a saída de ar; na maior, um entre cada duas LEDs, alinhado com elas. Na média, o meio exato também
 * daria na escada do beliche: ficam à mesma distância da LED que o da sala menor. `tube`: de uma emenda do cano
 * principal à outra. Uma caneta tem uns 14 cm.
 */
export const SPRINKLERS: BySize<{ at: number[]; depth: number; tube: number }> = {
  1: { at: [-AIR_OUTLET[1]], depth: 88, tube: 99 },
  2: { at: [-138, 138], depth: 88, tube: 92 },
  3: { at: [-MODULE_WIDTH / 2, MODULE_WIDTH / 2], depth: POWER.led.depth, tube: MODULE_WIDTH / 4 },
};
