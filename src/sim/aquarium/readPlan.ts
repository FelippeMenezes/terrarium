// Plantas escritas como texto, uma letra por módulo: `readPlan(['s|i', '.|g'])` é um aquário de dois andares. É o jeito mais
// curto de montar, nos testes, exatamente as salas de que se precisa.

import type { Placement } from './layout.ts';
import { MODULE_CELLS } from './map.ts';

/** O que cada letra constrói. `x` é uma sala vazia trancada, e um ponto (.) é uma casa vazia. */
const LETTERS: Record<string, Placement['kind']> = {
  s: 'bedroom', e: 'eat', i: 'idle', g: 'generate', x: 'idle', v: 'glass', n: 'entrance', w: 'water', c: 'cook', d: 'storage', h: 'clinic', l: 'lab', r: 'radar', f: 'factory', a: 'atelier', m: 'gym', t: 'range', k: 'cardio', q: 'circuit', '|': 'elevator',
};

/** Lê uma planta, da esquerda para a direita, com um texto por andar. */
export function readPlan(floors: string[]): Placement[] {
  return floors.flatMap((text, floor) => {
    let cell = 0;
    return [...text].flatMap((letter): Placement[] => {
      const kind = LETTERS[letter];
      if (!kind && letter !== '.') throw new Error(`Letra desconhecida na planta: ${letter}`);
      const at = cell;
      cell += kind && kind !== 'elevator' ? MODULE_CELLS : 1;
      if (!kind) return [];
      return [letter === 'x' ? { kind, floor, cell: at, locked: true } : { kind, floor, cell: at }];
    });
  });
}
