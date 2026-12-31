// O ciclo de vida de uma atividade: começar (`startNextActivity`), executar passo a passo (`perform`) e, ao terminar,
// decidir o que vem depois (`finish`). Os detalhes de cada lugar ficam nas rotinas (bedroomRoutine.ts, kitchenRoutine.ts e
// quickStops.ts).

import type { Room } from '../aquarium/layout.ts';
import { hasCloset } from '../furniture/index.ts';
import type { Resident } from '../types.ts';
import { changeClothes, goToBed, goToCloset, isAsleep, wakeUp } from './bedroomRoutine.ts';
import { standIn, travel } from './journey.ts';
import { goToBuffet, goToKitchen, goToTable } from './kitchenRoutine.ts';
import { recoverNeed } from './needs.ts';
import { freeSpot } from './occupancy.ts';
import { takeQuickStop, visitToilet } from './quickStops.ts';
import { chooseRoom } from './roomChoice.ts';
import { RUN_SPEED, STEP_SECONDS } from './settings.ts';
import type { WorldState } from './WorldState.ts';

/** Começa outra atividade. `ordered`: a sala que o jogador escolheu. Sem ela, quem escolhe é o próprio Red. */
export function startNextActivity(world: WorldState, resident: Resident, ordered: Room | null = null): void {
  const { sentTo } = resident;
  resident.sentTo = null;
  resident.meal = null;
  resident.cooked = false;
  // A ordem pode ter ficado guardada, enquanto ele se vestia ou saía do banheiro.
  const told = ordered ?? (sentTo && world.layout.roomAt(sentTo.x, sentTo.floor)) ?? null;
  if (!told && takeQuickStop(world, resident)) return;
  const room = told ?? chooseRoom(world, resident);
  // Só come quem decidiu comer: quem o jogador manda para a cozinha vai cozinhar.
  if (!told && resident.activity === 'eat') goToBuffet(world, resident, room);
  else useRoom(world, resident, room);
}

/** Vai fazer o que a sala oferece. */
function useRoom(world: WorldState, resident: Resident, room: Room): void {
  resident.activity = room.activity === 'glass' ? 'idle' : room.activity;
  // Ninguém se deita com a roupa do dia: antes da cama, o armário do mesmo quarto.
  if (hasCloset(room.activity)) {
    goToCloset(world, resident, room, 'nightwear');
    return;
  }
  if (room.activity === 'cook') {
    goToKitchen(world, resident, room);
    return;
  }
  const work = world.layout.workSpots(room);
  if (work.length) {
    const free = freeSpot(world, room, resident, work);
    if (free) {
      travel(world, resident, room, { x: free.x, depth: free.depth, spot: free.kind });
      return;
    }
    // O jogador o mandou para cá com todos os lugares ocupados: fica por perto, em pé.
    resident.activity = 'idle';
  }
  standIn(world, resident, room);
}

/** Um passo de quem já chegou e está fazendo alguma coisa. */
export function perform(world: WorldState, resident: Resident): void {
  // Na roda, corre sem sair do lugar: a distância move as pernas, como em qualquer corrida.
  if (resident.spot === 'wheel') resident.walked += RUN_SPEED * STEP_SECONDS;
  recoverNeed(resident);
  resident.remaining -= STEP_SECONDS;
  resident.elapsed += STEP_SECONDS;
  // Na metade do tempo na chapa, a comida fica pronta.
  if (resident.spot === 'stove' && resident.elapsed >= resident.remaining) resident.cooked = true;
  if (resident.changing) changeClothes(resident);
  if (resident.spot === 'toilet') visitToilet(resident);
  if (resident.remaining <= 0) finish(world, resident);
}

/** Acabou o tempo: segue para a próxima etapa da mesma rotina ou, se não houver, para outra atividade. */
function finish(world: WorldState, resident: Resident): void {
  const room = world.layout.roomAt(resident.x, resident.floor)!;
  if (resident.changing === 'nightwear') {
    goToBed(world, resident, room);
  } else if (isAsleep(resident)) {
    wakeUp(world, resident, room);
  } else if (resident.activity === 'cook' && !resident.changing && resident.spot !== 'buffet') {
    goToKitchen(world, resident, room);
  } else if (resident.activity === 'eat' && !resident.stool) {
    if (resident.meal) goToTable(world, resident, room);
    else goToBuffet(world, resident, room);
  } else {
    resident.changing = null;
    startNextActivity(world, resident);
  }
}
