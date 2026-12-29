import type { Activity } from './types.ts';

// Medidas do aquário, em unidades do mundo. Cada andar é uma fileira de casas: um elevador
// ocupa uma, e um módulo de sala, três. O que há em cada casa fica em layout.ts.

/**
 * A régua do jogo: quantas unidades do mundo valem 1 centímetro. A referência é o Red, com 10 cm
 * de altura em média. Todo objeto novo parte da medida real dele: uma caixa de 16 cm tem 16 * CM.
 */
export const CM = 8.6;
export const RED_HEIGHT_CM = 10;

export const FLOORS = 25;
export const CELL_WIDTH = 120;
export const SHAFT_WIDTH = CELL_WIDTH;
export const MODULE_CELLS = 3;
export const MODULE_WIDTH = CELL_WIDTH * MODULE_CELLS;
/** Casas por andar: 9 módulos e 2 elevadores. */
export const CELLS = 29;
export const WORLD_WIDTH = CELLS * CELL_WIDTH;

/** Grossura das paredes laterais. Fica dentro da largura da sala. */
export const WALL_WIDTH = 20;
/**
 * Distância do vidro até o meio das portas laterais e do elevador. As portas passam na frente
 * dos móveis, que podem encostar na parede.
 */
export const DOOR_DEPTH = 64;
/** Distância do vidro até a parede do fundo. */
export const BACK_WALL = 244;
/** Corredor livre entre o vidro e os móveis. */
export const AISLE = 80;
/** Até onde se caminha para o fundo, em cada tipo de sala. */
export const FREE_DEPTH: Partial<Record<Activity, number>> = { sleep: 118, idle: 200 };
/** O mesmo, para uma sala que ainda não tem móveis. */
export const UNFURNISHED_DEPTH = 140;
