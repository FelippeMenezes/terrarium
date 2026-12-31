// Apoio dos testes desta pasta: um Red qualquer e um aquário movimentado. Não vai para o jogo.

import { Layout } from '../aquarium/layout.ts';
import { randomPlan } from '../aquarium/randomPlan.ts';
import { createRandom } from '../random.ts';
import type { NewResident } from '../types.ts';
import { World } from './World.ts';

export const someone: NewResident = {
  name: 'Teste',
  personality: 'lazy',
  attributes: { vigor: 2, agility: 1, charm: 1, observation: 1, reasoning: 1, stamina: 1, luck: 1 },
  look: {
    gender: 'female', build: 'slim', skin: '#ffffff', hair: '#000000', hairStyle: 'short',
    outfit: {
      top: { item: 'tee-basic', color: '#f00' }, bottom: { item: 'pants', color: '#00f' },
      shoes: { item: 'flats', color: '#000' },
    },
  },
};

/** Um aquário só de quartos, para camas e armários terem bastante movimento. */
export const crowded = (seed: number) => new World(seed, new Layout(
  randomPlan(createRandom(seed)).map((piece) => (piece.kind === 'elevator' ? piece : { ...piece, kind: 'sleep', locked: false })),
));

/** Avança o tempo em tantos passos de 0,1 s. */
export function run(world: World, steps: number) {
  for (let i = 0; i < steps; i++) world.step();
}
