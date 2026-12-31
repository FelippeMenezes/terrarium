// O aquário de demonstração, até o jogador poder construir o dele.

import { addGlassFloor } from '../sim/aquarium/glassFloor.ts';
import { Layout } from '../sim/aquarium/layout.ts';
import { addWorkRooms, randomPlan } from '../sim/aquarium/randomPlan.ts';
import { createRandom } from '../sim/random.ts';

/**
 * A semente do sorteio, isto é, o número de que todos os outros saem. Enquanto ela não mudar, as salas e os elevadores são
 * sempre os mesmos.
 */
const SEED = 2;

/** Sorteia o aquário e põe nele o andar de vidro, as salas de água e as cozinhas. */
export function createDemoAquarium(): Layout {
  const random = createRandom(SEED);
  const rooms = addGlassFloor(randomPlan(random));
  // As salas de água e as cozinhas entram no fim, no lugar de salas vazias: assim o resto do sorteio continua igual.
  const withWater = addWorkRooms(rooms, random, 'water');
  return new Layout(addWorkRooms(withWater, random, 'cook'));
}
