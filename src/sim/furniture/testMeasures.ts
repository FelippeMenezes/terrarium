import { closetsOf } from './bedroom.ts';
import type { Modules } from './modules.ts';

/** Largura de um Red, com os braços soltos. */
export const RED_WIDTH = 54;

/**
 * Para que lado do beliche fica a escada, sempre o do armário do módulo: 1 = direita, -1 = esquerda. `x`: a partir do
 * meio da sala.
 */
export const ladderSide = (x: number, modules: Modules): 1 | -1 => {
  const [nearest] = closetsOf(modules).sort((a, b) => Math.abs(a - x) - Math.abs(b - x));
  return x < nearest! ? 1 : -1;
};
