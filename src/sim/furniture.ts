import type { Activity } from './types.ts';

// Onde fica cada móvel, em cada tamanho de sala. A simulação (camas e obstáculos), a luz
// dos Reds e a ferramenta que gera a arte (tools/bake) leem este mesmo arquivo.
// Tudo em `x` a partir do meio da sala. Mudou algo? Rode "npm run bake:rooms".

/** Quantos módulos vizinhos e iguais formam a sala. */
export type Modules = 1 | 2 | 3;
type BySize<T> = Record<Modules, T>;

export const DORMITORY: BySize<{
  beds: number[]; candles: number[]; window: number; stamps: number; shelf?: number; picture?: number;
}> = {
  1: { beds: [-84, 84], candles: [0], window: -95, stamps: 85 },
  2: { beds: [-245, -85, 85, 245], candles: [-165, 165], window: -215, stamps: 195, shelf: 25, picture: -110 },
  3: {
    beds: [-420, -275, -75, 75, 275, 420], candles: [-175, 175], window: -340, stamps: 320, shelf: 110, picture: -130,
  },
};

export const PARTY: BySize<{
  /** Caixas de som: a primeira é virada para a direita, e a segunda, para a esquerda. */
  speakers: number[];
  balls: number[]; discs: number[]; phone: number; cup: number; buttons: number;
}> = {
  1: { speakers: [-112], balls: [-30], discs: [30], phone: 42, cup: 128, buttons: -48 },
  2: { speakers: [-280, 280], balls: [-130, 130], discs: [-125, 125], phone: 0, cup: 190, buttons: -100 },
  3: { speakers: [-450, 450], balls: [-210, 210], discs: [-230, 230], phone: 0, cup: 335, buttons: -112 },
};

export const KITCHEN: BySize<{
  fridge: number; counter?: number; tables: number[]; cutlery: number; plant: number;
}> = {
  1: { fridge: -118, tables: [40], cutlery: -50, plant: 136 },
  2: { fridge: -290, counter: -152, tables: [40, 200], cutlery: 104, plant: 310 },
  3: { fridge: -455, counter: -300, tables: [-60, 185], cutlery: 350, plant: 470 },
};

/**
 * Meio e beirada do colchão, em profundidade, e a altura dele. Os valores vêm do modelo 3D
 * (matchboxBed, em tools/bake/rooms.glsl).
 */
export const BEDS = { depth: 194, front: 167, height: 27 };

/** Móvel que avança para a frente: até onde se caminha diante dele. */
export interface Obstacle { x: number; halfWidth: number; freeDepth: number }

export function obstaclesOf(activity: Activity, modules: Modules): Obstacle[] {
  if (activity === 'sleep') return [];
  if (activity === 'party') {
    return PARTY[modules].speakers.map((x) => ({ x, halfWidth: 65, freeDepth: 122 }));
  }
  const { fridge, tables } = KITCHEN[modules];
  return [
    { x: fridge, halfWidth: 60, freeDepth: 122 },
    ...tables.map((x) => ({ x, halfWidth: 88, freeDepth: 88 })),
  ];
}
