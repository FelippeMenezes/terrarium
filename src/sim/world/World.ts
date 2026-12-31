// A porta de entrada da simulação. O World guarda os Reds, a planta e o sorteio, e oferece só o que o resto do jogo
// precisa: criar um Red (`add`), achá-lo (`find`), mandá-lo a uma sala (`send`) e avançar o tempo (`step`).
// As regras ficam nos outros arquivos desta pasta, um por assunto.

import { Layout, type Room } from '../aquarium/layout.ts';
import { FLOORS, WORLD_WIDTH } from '../aquarium/map.ts';
import { randomPlan } from '../aquarium/randomPlan.ts';
import { createRandom } from '../random.ts';
import { problemWith } from '../residents/newResident.ts';
import { PAJAMAS } from '../residents/wardrobe.ts';
import type { NewResident, Resident } from '../types.ts';
import { perform, startNextActivity } from './activities.ts';
import { goToBed, takeCloset, wakeUp } from './bedroomRoutine.ts';
import { createResident } from './createResident.ts';
import { move } from './moving.ts';
import { decayNeeds } from './needs.ts';
import { isInsideToilet } from './quickStops.ts';
import { MAX_RESIDENTS, STEP_SECONDS } from './settings.ts';
import { middleOf, type WorldState } from './WorldState.ts';

/** O mundo do jogo. Não sabe que existe tela: por isso pode ser testado sozinho e, um dia, rodar em um servidor. */
export class World implements WorldState {
  readonly residents: Resident[] = [];
  readonly layout: Layout;
  readonly random: () => number;
  private nextId = 1;

  /** Sem `layout`, sorteia um aquário a partir da mesma semente. */
  constructor(seed: number, layout?: Layout) {
    this.layout = layout ?? new Layout(randomPlan(createRandom(seed)));
    this.random = createRandom(seed);
  }

  /** Põe um Red novo em uma sala aberta qualquer. Devolve null quando o aquário está cheio. */
  add(data: NewResident): Resident | null {
    if (this.residents.length >= MAX_RESIDENTS) return null;
    // O painel só oferece o que serve. Chegar aqui é erro de programação, não escolha do jogador.
    const problem = problemWith(data);
    if (problem) throw new Error(problem);
    const resident = createResident(this, this.nextId++, data);
    this.residents.push(resident);
    startNextActivity(this, resident);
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
    const destination = { x: middleOf(room), floor: room.floor };

    // No banheiro, primeiro termina: levanta-se, abre a porta e sai.
    if (isInsideToilet(resident)) {
      resident.sentTo = destination;
      return true;
    }
    const gettingDressed = resident.changing === 'daywear';
    // Já está lá, ou a caminho: não recomeça. Quem só foi beber água ou ao banheiro obedece, e vai trabalhar.
    const onQuickStop = resident.activity === 'drink' || resident.activity === 'toilet';
    const alreadyGoing = this.layout.roomAt(resident.targetX, resident.targetFloor) === room;
    if (alreadyGoing && !gettingDressed && !onQuickStop) return true;

    if (resident.look.outfit !== PAJAMAS) {
      resident.changing = null;
      startNextActivity(this, resident, room);
      return true;
    }
    // De pijama ninguém sai do quarto: antes, o armário.
    const here = this.layout.roomAt(resident.x, resident.floor)!;
    resident.sentTo = here === room ? null : destination;
    if (here === room) goToBed(this, resident, room);
    else if (!gettingDressed) wakeUp(this, resident, here);
    return true;
  }

  /** Avança a simulação em um passo de STEP_SECONDS. */
  step(): void {
    for (const resident of this.residents) {
      rememberPosition(resident);
      decayNeeds(resident);
      if (resident.changing && resident.spot !== 'closet') takeCloset(this, resident);
      if (resident.state === 'moving') move(this, resident);
      else if (resident.state === 'waiting') resident.waited += STEP_SECONDS;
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
  resident.previousClimbed = resident.climbed;
  resident.previousInBed = resident.inBed;
  resident.previousSeated = resident.seated;
}
