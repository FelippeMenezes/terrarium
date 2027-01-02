// O ciclo de vida de uma atividade: começar (`startNextActivity`), executar passo a passo (`perform`) e, ao terminar,
// decidir o que vem depois (`finish`). Os detalhes de cada lugar ficam nas rotinas (workPosts.ts, kitchenRoutine.ts,
// workRounds.ts, shiftRoutine.ts, rangeRoutine.ts, cardioRoutine.ts, tableRoutine.ts, romanceRoutine.ts e quickStops.ts).

import type { Room } from '../aquarium/layout.ts';
import type { Resident } from '../types.ts';
import { standIn, travel } from './journey.ts';
import { exercise } from './cardioRoutine.ts';
import { goToKitchen, tendStove } from './kitchenRoutine.ts';
import { wheelSpeed } from './pace.ts';
import { firstFreeModule } from './pairs.ts';
import { passTime } from './pastimes.ts';
import { visitToilet } from './quickStops.ts';
import { breakUp, seekPartner, spendRomance } from './romanceRoutine.ts';
import { practise } from './rangeRoutine.ts';
import { RESTING_ROOMS } from './roomChoice.ts';
import { STEP_SECONDS, WORK_SECONDS } from './settings.ts';
import { goToBuffet, goToTable } from './tableRoutine.ts';
import { firstFreePost, isPost, whoLeaves } from './workPosts.ts';
import { finishShift, firstOpenTeam, hasShift, startShift } from './shiftRoutine.ts';
import { throwTire } from './tires.ts';
import { finishTask, hasRound, startRound, stretchTask } from './workRounds.ts';
import { lasting, type WorldState } from './WorldState.ts';

/** Começa outra atividade. `ordered`: a sala que o jogador escolheu. Sem ela, ele fica à toa, e escolhe sozinho. */
export function startNextActivity(world: WorldState, resident: Resident, ordered: Room | null = null): void {
  const { sentTo } = resident;
  if (resident.romance) breakUp(world, resident);
  resident.sentTo = null;
  resident.meal = null;
  resident.cooked = false;
  // A ordem pode ter ficado guardada, enquanto ele saía do banheiro ou da cama.
  const room = ordered ?? (sentTo && world.layout.roomAt(sentTo.x, sentTo.floor));
  if (room) useRoom(world, resident, room);
  else passTime(world, resident);
}

/** Vai fazer o que a sala oferece. Na cozinha, é cozinhar, e não comer. No quarto, é ficar à toa sem sair de lá. */
function useRoom(world: WorldState, resident: Resident, room: Room): void {
  resident.activity = room.activity !== 'bedroom' && RESTING_ROOMS.includes(room.activity) ? 'idle' : room.activity;
  if (room.activity === 'cook' || hasRound(room.activity) || hasShift(room.activity)) joinTeam(world, resident, room);
  else if (world.layout.workSpots(room).length) goToPost(world, resident, room);
  else standIn(world, resident, room);
}

/**
 * Nas salas em que os Reds se revezam: entra na primeira equipe com vaga, da esquerda para a direita. Quase sempre é a dupla de um módulo; na fábrica e
 * no ateliê, a sala toda é uma equipe só. Com todas completas, alguém sai para ele entrar, e ele fica com o módulo de quem saiu.
 */
function joinTeam(world: WorldState, resident: Resident, room: Room): void {
  const free = hasShift(room.activity) ? firstOpenTeam(world, room, resident) : firstFreeModule(world, room, resident);
  const leaving = free === undefined ? whoLeaves(world, room, resident) : undefined;
  resident.moduleAt = free ?? leaving!.moduleAt;
  // Primeiro sai quem dá a vez: assim o lugar em que ele estava já fica livre
  if (leaving) startNextActivity(world, leaving);
  if (room.activity === 'cook') goToKitchen(world, resident, room);
  else if (hasShift(room.activity)) startShift(world, resident, room);
  else startRound(world, resident, room);
}

/** Vai trabalhar no primeiro posto livre. Com todos ocupados, alguém sai para ele entrar. */
function goToPost(world: WorldState, resident: Resident, room: Room): void {
  const post = firstFreePost(world, room, resident);
  if (post) {
    travel(world, resident, room, { x: post.x, depth: post.depth, spot: post.kind });
    return;
  }
  const leaving = whoLeaves(world, room, resident);
  if (!leaving) throw new Error('Sala de trabalho sem posto livre e sem ninguém neles.');
  const { targetX: x, targetDepth: depth, spot } = leaving;
  // Antes de o outro escolher o que fazer: assim o posto já tem dono
  travel(world, resident, room, { x, depth, spot });
  startNextActivity(world, leaving);
}

/** Um passo de quem já chegou e está fazendo alguma coisa. */
export function perform(world: WorldState, resident: Resident): void {
  if (resident.romance) {
    const couple = spendRomance(world, resident);
    const bedroom = world.layout.roomAt(resident.x, resident.floor);
    for (const one of couple ?? []) startNextActivity(world, one, one.sentTo ? null : bedroom);
    return;
  }
  // Na roda e na esteira, corre sem sair do lugar: a distância move as pernas, como em qualquer corrida.
  if (resident.spot === 'wheel' || resident.spot === 'treadmill') resident.walked += wheelSpeed(resident) * STEP_SECONDS;
  resident.remaining -= STEP_SECONDS;
  resident.elapsed += STEP_SECONDS;
  if (resident.spot === 'stove') tendStove(world, resident);
  if (hasRound(resident.activity)) stretchTask(world, resident);
  if (resident.spot === 'toilet') visitToilet(resident);
  if (resident.activity === 'range') practise(resident);
  if (resident.activity === 'cardio') exercise(resident);
  if (resident.spot === 'flip') throwTire(world, resident);
  if (resident.remaining <= 0) finish(world, resident);
  else if (resident.activity === 'bedroom') seekPartner(world, resident);
}

/** Acabou o tempo: segue para a próxima etapa da mesma rotina ou, se não houver, para outra atividade. */
function finish(world: WorldState, resident: Resident): void {
  const room = world.layout.roomAt(resident.x, resident.floor)!;
  if (isPost(resident.spot)) {
    // Só sai do posto por ordem do jogador, ou para dar a vez
    resident.remaining = lasting(world, WORK_SECONDS);
  } else if (resident.activity === 'cook') {
    // Serviu: volta à geladeira, de mãos vazias, e recomeça o ciclo
    if (resident.spot === 'buffet') {
      resident.meal = null;
      resident.cooked = false;
    }
    goToKitchen(world, resident, room);
  } else if (hasRound(resident.activity)) {
    finishTask(world, resident, room);
  } else if (hasShift(resident.activity)) {
    finishShift(world, resident, room);
  } else if (resident.activity === 'bedroom') {
    // À toa, mas sem sair do quarto: só troca de lugar
    standIn(world, resident, room);
  } else if (resident.activity === 'eat' && !resident.stool) {
    if (resident.meal) goToTable(world, resident, room);
    else goToBuffet(world, resident, room);
  } else {
    startNextActivity(world, resident);
  }
}
