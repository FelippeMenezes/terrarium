// O que todas as salas têm em comum: os ambientes que existem e a conta de módulos.
//
// Um módulo é o menor pedaço de sala que se constrói. Módulos iguais e vizinhos se fundem, até 3: por isso toda
// medida que muda com o tamanho da sala é uma função de `Modules` ou uma tabela `BySize`.

import { MODULE_WIDTH } from '../aquarium/map.ts';
import type { Activity } from '../types.ts';

/** Ambientes que já existem. Para criar outro, comece por aqui. */
export const ROOMS: Activity[] = ['bedroom', 'idle', 'generate', 'glass', 'water', 'cook', 'entrance', 'storage', 'clinic', 'lab', 'radar', 'factory', 'atelier', 'gym', 'range', 'cardio', 'circuit'];

/** Feita só de vidro: sem madeira, canudos, fios, luz nem canetas. */
export const isAllGlass = (activity: Activity): boolean => activity === 'glass' || activity === 'entrance';

/** Quantos módulos vizinhos e iguais formam a sala. */
export type Modules = 1 | 2 | 3;

/** Em que tamanhos um ambiente existe. O de vidro não entra na conta: é um vão de qualquer largura, desenhado por código (glassHall.ts). A entrada, a fábrica e o ateliê são sempre grandes, e a sala de localização, média (regras do dono). */
export const sizesOf = (activity: Activity): Modules[] => (activity === 'glass' ? [] : activity === 'entrance' || activity === 'factory' || activity === 'atelier' ? [3] : activity === 'radar' ? [2] : [1, 2, 3]);

/** Só pode haver uma no aquário inteiro (regra do dono). */
export const isUnique = (activity: Activity): boolean => activity === 'entrance' || activity === 'radar';

/** Uma medida para cada tamanho de sala. */
export type BySize<T> = Record<Modules, T>;

/** Uma peça no meio de cada módulo: ficam sempre simétricas, e só há uma no centro se o número for ímpar. */
export const middlesOf = (modules: Modules): number[] =>
  Array.from({ length: modules }, (_, i) => (i - (modules - 1) / 2) * MODULE_WIDTH);
