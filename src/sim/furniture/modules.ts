// O que todas as salas têm em comum: os ambientes que existem e a conta de módulos.
//
// Um módulo é o menor pedaço de sala que se constrói. Módulos iguais e vizinhos se fundem, até 3: por isso toda
// medida que muda com o tamanho da sala é uma função de `Modules` ou uma tabela `BySize`.

import { MODULE_WIDTH } from '../aquarium/map.ts';
import type { Activity } from '../types.ts';

/** Ambientes que já existem. Para criar outro, comece por aqui. */
export const ROOMS: Activity[] = ['sleep', 'idle', 'generate', 'glass', 'water', 'cook'];

/** Quantos módulos vizinhos e iguais formam a sala. */
export type Modules = 1 | 2 | 3;

/** Uma medida para cada tamanho de sala. */
export type BySize<T> = Record<Modules, T>;

/** Uma peça no meio de cada módulo: ficam sempre simétricas, e só há uma no centro se o número for ímpar. */
export const middlesOf = (modules: Modules): number[] =>
  Array.from({ length: modules }, (_, i) => (i - (modules - 1) / 2) * MODULE_WIDTH);

/** O mais próximo de `x`, entre estes lugares. */
export const nearestTo = (x: number, places: number[]): number =>
  places.reduce((near, place) => (Math.abs(place - x) < Math.abs(near - x) ? place : near));
