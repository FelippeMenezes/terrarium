import type { Activity } from '../types.ts';

// Medidas do aquário, em unidades do mundo. Cada andar é uma fileira de casas: um elevador
// ocupa uma, e um módulo de sala, três. O que há em cada casa fica em layout.ts.

/**
 * A régua do jogo: quantas unidades do mundo valem 1 centímetro. A referência é o Red, com 10 cm
 * de altura em média. Todo objeto novo parte da medida real dele: uma caixa de 16 cm tem 16 * CM.
 */
export const CM = 8.6;
/** Altura média de um Red, em centímetros de verdade. */
export const RED_HEIGHT_CM = 10;

/** Quantos andares o aquário tem. */
export const FLOORS = 25;
/** Cabe o cano do elevador (PVC de 100 mm) entre as metades dos dois vidros que ficam ao lado dele. */
export const CELL_WIDTH = 132;
/** O elevador ocupa uma casa inteira. */
export const SHAFT_WIDTH = CELL_WIDTH;
/** Um módulo, a menor sala possível, ocupa 3 casas. */
export const MODULE_CELLS = 3;
/** O mesmo, em unidades do mundo. */
export const MODULE_WIDTH = CELL_WIDTH * MODULE_CELLS;
/** Casas por andar: 9 módulos e 2 elevadores. */
export const CELLS = 29;
/** Largura do aquário inteiro. */
export const WORLD_WIDTH = CELLS * CELL_WIDTH;

/** Vidro que separa os ambientes, de uns 4 cm, e as tábuas de cada lado dele: piso, teto e paredes. */
export const GLASS_THICKNESS = 34;
/** Grossura das tábuas do piso, do teto e das paredes. */
export const BOARD_THICKNESS = GLASS_THICKNESS / 3;
/**
 * Grossura das paredes laterais: a tábua e metade do vidro, porque a outra metade é da sala vizinha.
 * Fica dentro da largura da sala. Ao lado do elevador, a outra metade avança sobre a casa dele, e nas pontas
 * do aquário, até a moldura.
 */
export const WALL_WIDTH = BOARD_THICKNESS + GLASS_THICKNESS / 2;
/**
 * Distância do vidro até o meio das portas laterais. Entre ele e a beirada delas sobram só 10 unidades, um terço do que
 * já foi (pedido do dono), para deixar mais espaço livre atrás. As portas passam na frente dos móveis, que podem
 * encostar na parede.
 */
export const DOOR_DEPTH = 44;
/** Distância do vidro até a parede do fundo. */
export const BACK_WALL = 244;
/** Corredor livre entre o vidro e os móveis. */
export const AISLE = 80;
/** Até onde se caminha para o fundo, em cada tipo de sala. */
export const FREE_DEPTH: Partial<Record<Activity, number>> = {
  bedroom: 118,
  idle: 200,
  generate: 100,
  glass: 200,
  entrance: 200,
  water: 100,
  cook: 84,
  storage: 118,
  clinic: 100,
  lab: 100,
  radar: 120,
  factory: 100,
  atelier: 100,
  gym: 90,
  range: 85,
  cardio: 82,
  circuit: 90,
};
/** O mesmo, para uma sala que ainda não tem móveis. */
export const UNFURNISHED_DEPTH = 140;
