// O exaustor, uma ventoinha de aço presa na parede. Fica em um arquivo próprio porque o da cozinha depende do lugar da
// sanduicheira.

import { CM, DOOR_DEPTH } from '../aquarium/map.ts';
import type { Activity } from '../types.ts';
import { STOVE_X } from './kitchen.ts';
import { isAllGlass } from './modules.ts';

/**
 * Exaustor de 4 cm, do tamanho de uma ventoinha pequena de computador, em todas as salas, menos as de vidro (pedido do
 * dono): um em cada parede lateral, em cima da porta; na cozinha, também um por módulo, na parede do fundo. `y`: o meio dele, que
 * na cozinha é o meio da terceira fileira de azulejos (6,5 cm cada). `frame`: moldura, em relação ao lado. Só enfeite.
 * `x` só vale nos do fundo da cozinha: em cima do meio da sanduicheira (pedido do dono).
 */
export const EXHAUST = { x: STOVE_X, y: 2.5 * 6.5 * CM, half: 2 * CM, thick: 0.8 * CM, frame: 0.1, depth: DOOR_DEPTH };

/** Em que paredes há exaustor: na do fundo (`back`) e nas duas laterais (`sides`). */
export const exhaustWalls = (activity: Activity): ('back' | 'sides')[] => (
  isAllGlass(activity) ? [] : activity === 'cook' ? ['back', 'sides'] : ['sides']);
