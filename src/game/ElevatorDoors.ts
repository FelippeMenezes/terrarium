import { ELEVATORS, FLOORS } from '../sim/map';
import type { Resident } from '../sim/types';
import { NICHE_HALF } from './rooms';

/** O que as portas precisam saber de cada Red: onde está no quadro atual e para onde vai. */
export interface Passenger {
  x: number;
  floor: number;
  resident: Pick<Resident, 'x' | 'previousX' | 'floor' | 'previousFloor' | 'targetX' | 'targetFloor'>;
}

/** A porta começa a abrir quando o Red está a esta distância dela... */
const AHEAD = 66;
/** ...e a fechar quando ele já passou isto. */
const BEHIND = 34;
/** Falta para chegar ao andar, em andares, quando a porta de saída começa a abrir. */
const ARRIVING = 0.25;
const OPEN_MS = 320;
const CLOSE_MS = 450;

/**
 * Portas automáticas dos elevadores: duas por andar, uma para cada sala vizinha. A da parede
 * e a do cano abrem juntas.
 * São só enfeite: a simulação não espera por elas. Por isso abrem com antecedência.
 */
export class ElevatorDoors {
  /** Alguma porta mudou neste quadro. */
  moving = false;
  /** 0 = fechada, 1 = aberta. */
  private readonly opened = new Float32Array(ELEVATORS.length * FLOORS * 2);
  private readonly wanted = new Uint8Array(this.opened.length);

  update(delta: number, passengers: Iterable<Passenger>): void {
    this.wanted.fill(0);
    for (const passenger of passengers) this.serve(passenger);
    this.moving = false;
    for (let i = 0; i < this.opened.length; i++) {
      const before = this.opened[i]!;
      const step = this.wanted[i] ? delta / OPEN_MS : -delta / CLOSE_MS;
      this.opened[i] = Math.min(1, Math.max(0, before + step));
      if (this.opened[i] !== before) this.moving = true;
    }
  }

  /** Quanto a porta está aberta, com partida e chegada suaves. `side`: 0 esquerda, 1 direita. */
  openness(elevator: number, floor: number, side: 0 | 1): number {
    const open = this.opened[doorIndex(elevator, floor, side)]!;
    return open * open * (3 - 2 * open);
  }

  private serve({ x, floor, resident }: Passenger): void {
    const elevator = ELEVATORS.findIndex((center) => Math.abs(center - x) < NICHE_HALF + AHEAD);
    if (elevator < 0) return;
    const center = ELEVATORS[elevator]!;

    if (resident.floor !== resident.previousFloor) {
      // Viajando: só interessa a porta por onde vai sair.
      if (Math.abs(floor - resident.targetFloor) > ARRIVING) return;
      this.wanted[doorIndex(elevator, resident.targetFloor, resident.targetX < center ? 0 : 1)] = 1;
      return;
    }
    const direction = Math.sign(resident.x - resident.previousX);
    if (direction === 0) return;
    for (const side of [0, 1] as const) {
      const door = center + (side ? NICHE_HALF : -NICHE_HALF);
      const left = (door - x) * direction;
      // Quem vai pegar o elevador para no meio dele e não usa a porta do outro lado.
      const boards = resident.floor !== resident.targetFloor && (door - center) * direction > 0;
      if (left < AHEAD && left > -BEHIND && !boards) {
        this.wanted[doorIndex(elevator, Math.round(floor), side)] = 1;
      }
    }
  }
}

const doorIndex = (elevator: number, floor: number, side: 0 | 1) =>
  (elevator * FLOORS + floor) * 2 + side;
