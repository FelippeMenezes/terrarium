import type { Layout } from '../../sim/aquarium/layout.ts';
import type { Resident } from '../../sim/types.ts';

/** O que as portas precisam saber de cada Red: onde está no quadro atual e para onde vai. */
export interface Passenger {
  x: number;
  floor: number;
  resident: Pick<Resident, 'x' | 'previousX' | 'floor' | 'previousFloor' | 'targetX' | 'route'>;
}

/** A porta começa a abrir quando o Red está a esta distância dela... */
const AHEAD = 72;
/** ...e a fechar quando ele já passou isto. */
const BEHIND = 34;
/** Falta para chegar ao andar, em andares, quando a porta de saída começa a abrir. */
const ARRIVING = 0.25;
const OPEN_MS = 320;
const CLOSE_MS = 450;

/**
 * Portas automáticas das salas. As que dão para um elevador abrem junto com a do cano.
 * São só enfeite: a simulação não espera por elas. Por isso abrem com antecedência.
 */
export class Doors {
  /** Alguma porta mudou neste quadro. */
  moving = false;
  /** Uma por porta de Layout.doors: 0 = fechada, 1 = aberta. */
  private readonly opened: Float32Array;
  private readonly wanted: Uint8Array;
  private readonly indices: Map<object, number>;

  constructor(private readonly layout: Layout) {
    this.opened = new Float32Array(layout.doors.length);
    this.wanted = new Uint8Array(layout.doors.length);
    this.indices = new Map(layout.doors.map((door, i) => [door, i]));
  }

  /** Abre as portas de que alguém se aproxima e fecha as outras. */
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

  /** Quanto a porta está aberta, com partida e chegada suaves. null = não há porta. */
  openness(door: number | null): number {
    if (door === null) return 0;
    const open = this.opened[door]!;
    return open * open * (3 - 2 * open);
  }

  /** Pede que se abram as portas no caminho deste Red. */
  private serve({ x, floor, resident }: Passenger): void {
    const { route, targetX } = resident;
    const stop = route[0];
    if (resident.floor !== resident.previousFloor) {
      // Viajando: só interessa a porta por onde vai sair.
      if (!stop || Math.abs(floor - stop.floor) > ARRIVING) return;
      const side = (route[1]?.x ?? targetX) < stop.x ? 0 : 1;
      const door = this.layout.elevatorAt(stop.x, stop.floor)?.doors[side] ?? null;
      if (door !== null) this.wanted[door] = 1;
      return;
    }
    const direction = Math.sign(resident.x - resident.previousX);
    if (direction === 0) return;
    for (const door of this.layout.doorsOf(resident.floor)) {
      const left = (door.x - x) * direction;
      // Quem vai pegar o elevador para no meio dele e não usa a porta do outro lado.
      const boards = stop !== undefined && (door.x - stop.x) * direction > 0;
      if (!door.locked && left < AHEAD && left > -BEHIND && !boards) this.wanted[this.indices.get(door)!] = 1;
    }
  }
}
