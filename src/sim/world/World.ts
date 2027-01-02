// A porta de entrada da simulação. O World guarda os Reds, a planta e o sorteio, e oferece só o que o resto do jogo
// precisa: criar um Red (`add`), trazê-lo de fora (`bring`), achá-lo (`find`), mandá-lo a uma sala (`send`) e avançar o tempo (`step`).
// As regras ficam nos outros arquivos desta pasta, um por assunto.

import { Layout, type Room } from '../aquarium/layout.ts';
import { FLOORS, WORLD_WIDTH } from '../aquarium/map.ts';
import { randomPlan } from '../aquarium/randomPlan.ts';
import { createRandom } from '../random.ts';
import { FULL_ENERGY } from '../residents/mood.ts';
import { problemWith } from '../residents/newResident.ts';
import type { NewResident, Resident } from '../types.ts';
import { moveHatch } from './arrivals.ts';
import { perform, startNextActivity } from './activities.ts';
import { createResident } from './createResident.ts';
import { move } from './moving.ts';
import { isInsideToilet } from './quickStops.ts';
import { isInBunk } from './romanceRoutine.ts';
import { RESTING_ROOMS } from './roomChoice.ts';
import { ARRIVAL_SECONDS, MAX_RESIDENTS, STEP_SECONDS } from './settings.ts';
import type { Tires } from './tires.ts';
import { middleOf, type WorldState } from './WorldState.ts';

/** O mundo do jogo. Não sabe que existe tela: por isso pode ser testado sozinho e, um dia, rodar em um servidor. */
export class World implements WorldState {
  readonly residents: Resident[] = [];
  readonly layout: Layout;
  readonly random: () => number;
  readonly hatch = { open: 0, previousOpen: 0 };
  readonly tires: Tires = new Map();
  /** Segundos até a próxima chegada. */
  untilArrival = ARRIVAL_SECONDS;
  private nextId = 1;

  /**
   * Sem `layout`, sorteia um aquário a partir da mesma semente. `stranger`: quem é a próxima pessoa encolhida, pela ordem
   * de chegada. Sem ele, ninguém chega sozinho.
   */
  constructor(seed: number, layout?: Layout, private readonly stranger: ((position: number) => NewResident) | null = null) {
    this.layout = layout ?? new Layout(randomPlan(createRandom(seed)));
    this.random = createRandom(seed);
  }

  /**
   * Põe um Red à toa em uma sala aberta, como se já morasse no aquário. Devolve null quando está cheio. `energy`: só os
   * que já estavam aqui podem vir cansados.
   */
  add(data: NewResident, energy = FULL_ENERGY): Resident | null {
    return this.admit(data, energy, null);
  }

  /**
   * Traz de fora alguém que acabou de ser encolhido, com a energia cheia: ele espera a tampa da entrada abrir e entra a
   * pé. Em um aquário sem entrada, já aparece dentro. Devolve null quando está cheio.
   */
  bring(data: NewResident): Resident | null {
    return this.admit(data, FULL_ENERGY, this.layout.entrance);
  }

  private admit(data: NewResident, energy: number, entrance: Room | null): Resident | null {
    if (this.residents.length >= MAX_RESIDENTS) return null;
    // O painel só oferece o que serve. Chegar aqui é erro de programação, não escolha do jogador.
    const problem = problemWith(data);
    if (problem) throw new Error(problem);
    const resident = createResident(this, this.nextId++, data, energy, entrance);
    this.residents.push(resident);
    return resident;
  }

  /** O Red com este número, ou undefined se não existe. */
  find(id: number): Resident | undefined {
    return this.residents.find((resident) => resident.id === id);
  }

  /** Sala neste ponto do mapa em que este Red pode entrar, ou null: trancada, sem caminho ou fora das salas. */
  openRoomAt(id: number, x: number, floor: number): Room | null {
    const resident = this.find(id);
    const { layout } = this;
    if (!resident || x < 0 || x >= WORLD_WIDTH || floor < 0 || floor >= FLOORS) return null;
    const room = layout.roomAt(x, floor);
    if (!room || room.locked) return null;
    return layout.reachable({ x: resident.x, floor: Math.round(resident.floor) }, { x, floor }) ? room : null;
  }

  /**
   * O jogador manda um Red para a sala deste ponto. Ele larga o que está fazendo e vai a pé, fazer o que a
   * sala oferece. Devolve false, sem mudar nada, se ele não puder entrar lá.
   */
  send(id: number, x: number, floor: number): boolean {
    const room = this.openRoomAt(id, x, floor);
    const resident = this.find(id);
    if (!room || !resident) return false;
    // Já faz lá o que a sala oferece, ou está a caminho: não recomeça. Quem só foi beber, comer ou ao banheiro obedece, e
    // vai trabalhar.
    const alreadyGoing = this.layout.roomAt(resident.targetX, resident.targetFloor) === room;
    // No quarto, quem só passava por ali passa a ficar.
    const nothingToDo = room.activity !== 'bedroom' && RESTING_ROOMS.includes(room.activity);
    if (alreadyGoing && (resident.activity === room.activity || nothingToDo)) {
      resident.sentTo = null;
      return true;
    }
    // No banheiro ou na cama, primeiro sai de lá.
    if (isInsideToilet(resident) || isInBunk(resident)) {
      resident.sentTo = { x: middleOf(room), floor: room.floor };
      return true;
    }

    startNextActivity(this, resident, room);
    return true;
  }

  /** A cada ARRIVAL_SECONDS chega mais um. Com o aquário cheio, a vez passa, e o relógio recomeça. */
  private receiveStrangers(): void {
    if (!this.stranger || !this.layout.entrance) return;
    this.untilArrival -= STEP_SECONDS;
    if (this.untilArrival > 0) return;
    this.untilArrival += ARRIVAL_SECONDS;
    this.bring(this.stranger(this.nextId - 1));
  }

  /** Avança a simulação em um passo de STEP_SECONDS. */
  step(): void {
    // Antes de todos se mexerem: no quarto, um Red do casal move os dois
    for (const resident of this.residents) rememberPosition(resident);
    this.receiveStrangers();
    moveHatch(this);
    for (const resident of this.residents) {
      if (resident.state === 'moving') move(this, resident);
      else perform(this, resident);
    }
  }
}

/** Guarda onde o Red estava. O desenho mostra um ponto entre o passo anterior e o atual, e por isso o movimento é liso. */
function rememberPosition(resident: Resident): void {
  resident.previousX = resident.x;
  resident.previousFloor = resident.floor;
  resident.previousDepth = resident.depth;
  resident.previousWalked = resident.walked;
  resident.previousSeated = resident.seated;
}
