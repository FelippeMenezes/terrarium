// O aquário de demonstração, até o jogador poder construir o dele.

import { addEntrance } from '../sim/aquarium/entrance.ts';
import { addGlassFloor } from '../sim/aquarium/glassFloor.ts';
import { Layout } from '../sim/aquarium/layout.ts';
import { clearLockedRooms, removeIdleElevators } from '../sim/aquarium/openSpace.ts';
import { addWorkRooms, randomPlan } from '../sim/aquarium/randomPlan.ts';
import { createRandom } from '../sim/random.ts';

/**
 * A semente do sorteio, isto é, o número de que todos os outros saem. Enquanto ela não mudar, as salas e os elevadores são
 * sempre os mesmos.
 */
const SEED = 2;

/** Sorteia o aquário e põe nele o andar de vidro, as salas de água, as cozinhas, a entrada, os depósitos, os ambientes clínicos, os laboratórios, a sala de localização, a fábrica de armas, o ateliê, a academia, o estande de tiro, a sala de cardio e a de circuito. */
export function createDemoAquarium(): Layout {
  const random = createRandom(SEED);
  const rooms = addGlassFloor(randomPlan(random));
  // As salas de água e as cozinhas entram no fim, no lugar de salas vazias: assim o resto do sorteio continua igual.
  const withWater = addWorkRooms(rooms, random, 'water');
  const withEntrance = addEntrance(addWorkRooms(withWater, random, 'cook'));
  // Depois da entrada, que só aceita salas vazias no lugar dela
  const withStorage = addWorkRooms(withEntrance, random, 'storage');
  // A pequena primeiro: ela já existia antes das outras duas, e assim continua no mesmo lugar
  const withClinic = addWorkRooms(withStorage, random, 'clinic', [1]);
  const withClinics = addWorkRooms(withClinic, random, 'clinic', [3, 2]);
  // Idem
  const withLab = addWorkRooms(withClinics, random, 'lab', [1]);
  const withLabs = addWorkRooms(withLab, random, 'lab', [3, 2]);
  const withRadar = addWorkRooms(withLabs, random, 'radar');
  const withFactory = addWorkRooms(withRadar, random, 'factory');
  const withAtelier = addWorkRooms(withFactory, random, 'atelier');
  // A pequena primeiro, como no ambiente clínico
  const withGym = addWorkRooms(withAtelier, random, 'gym', [1]);
  const withGyms = addWorkRooms(withGym, random, 'gym', [3, 2]);
  const withRange = addWorkRooms(withGyms, random, 'range', [1]);
  const withRanges = addWorkRooms(withRange, random, 'range', [3, 2]);
  const withCardio = addWorkRooms(withRanges, random, 'cardio', [1]);
  const withCardios = addWorkRooms(withCardio, random, 'cardio', [3, 2]);
  const withCircuit = addWorkRooms(withCardios, random, 'circuit', [1]);
  const withCircuits = addWorkRooms(withCircuit, random, 'circuit', [3, 2]);
  // Por último: só agora se sabe que salas estão em uso e, com isso, que elevadores fazem falta
  return new Layout(removeIdleElevators(clearLockedRooms(withCircuits)));
}
