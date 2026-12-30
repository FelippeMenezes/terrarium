import { hasCloset } from '../sim/furniture';
import type { Layout, Room } from '../sim/layout';
import type { Resident } from '../sim/types';
import { STEP_SECONDS } from '../sim/World';
import { closetOpening } from './closetVisit';

type Visitor = Pick<Resident, 'x' | 'floor' | 'spot' | 'state' | 'elapsed'>;

/** Se quem as abriu for chamado no meio da troca, fecham neste ritmo, em milissegundos. */
const CLOSING = 160;

/**
 * As portas dos armários dos quartos. São só visuais, como as outras portas (Doors): quem troca de roupa, e
 * quando, é com a simulação.
 */
export class ClosetDoors {
  /** Alguma folha se mexeu neste quadro. */
  moving = false;
  private readonly angles = new Map<Room, number>();
  private readonly visits = new Map<Room, number>();

  constructor(private readonly layout: Layout) {
    for (const room of layout.rooms) if (hasCloset(room.activity)) this.angles.set(room, 0);
  }

  /** `progress`: quanto do passo da simulação já passou, de 0 a 1, como no desenho dos Reds. */
  update(delta: number, progress: number, residents: readonly Visitor[]): void {
    this.visits.clear();
    for (const { x, floor, spot, state, elapsed } of residents) {
      if (spot !== 'closet' || state !== 'doing') continue;
      const room = this.layout.roomAt(x, floor);
      if (room) this.visits.set(room, Math.max(0, elapsed - STEP_SECONDS * (1 - progress)));
    }
    this.moving = false;
    for (const [room, angle] of this.angles) {
      const visit = this.visits.get(room);
      const goal = visit === undefined ? 0 : closetOpening(visit);
      if (goal === angle) continue;
      this.moving = true;
      const next = visit === undefined ? angle * Math.exp(-delta / CLOSING) : goal;
      this.angles.set(room, next < 0.01 ? 0 : next);
    }
  }

  /** Giro das folhas para fora, em radianos: 0 = fechadas. */
  angle(room: Room): number {
    return this.angles.get(room) ?? 0;
  }
}
