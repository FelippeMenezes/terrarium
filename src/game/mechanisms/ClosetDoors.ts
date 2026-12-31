import type { Layout, Room } from '../../sim/aquarium/layout.ts';
import { closetsOf, hasCloset } from '../../sim/furniture/index.ts';
import type { Resident } from '../../sim/types.ts';
import { STEP_SECONDS } from '../../sim/world/settings.ts';
import { brandsOf, type ClosetBrand } from '../scenery/closetBrand.ts';
import { closetOpening } from './closetVisit.ts';

type Visitor = Pick<Resident, 'x' | 'floor' | 'spot' | 'state' | 'elapsed'>;

/** Um armário: há um em cada módulo do quarto. */
export interface Closet {
  room: Room;
  /** Meio dele, a partir do meio da sala. */
  x: number;
  brands: [left: ClosetBrand, right: ClosetBrand];
}

/** Se quem as abriu for chamado no meio da troca, fecham neste ritmo, em milissegundos. */
const CLOSING = 160;

/**
 * As portas dos armários dos quartos. São só visuais, como as outras portas (Doors): quem troca de roupa, e
 * quando, é com a simulação.
 */
export class ClosetDoors {
  /** Alguma folha se mexeu neste quadro. */
  moving = false;
  readonly closets: readonly Closet[];
  private readonly angles = new Map<Closet, number>();
  private readonly visits = new Map<Closet, number>();

  constructor(layout: Layout) {
    this.closets = layout.rooms.filter(({ activity }) => hasCloset(activity)).flatMap((room) => {
      const places = closetsOf(room.modules);
      return brandsOf(room).map((brands, i) => ({ room, x: places[i]!, brands }));
    });
    for (const closet of this.closets) this.angles.set(closet, 0);
  }

  /** `progress`: quanto do passo da simulação já passou, de 0 a 1, como no desenho dos Reds. */
  update(delta: number, progress: number, residents: readonly Visitor[]): void {
    this.visits.clear();
    for (const { x, floor, spot, state, elapsed } of residents) {
      if (spot !== 'closet' || state !== 'doing') continue;
      const closet = this.closets.find(
        ({ room, x: at }) => room.floor === floor && Math.abs(room.left + room.width / 2 + at - x) < 1,
      );
      if (closet) this.visits.set(closet, Math.max(0, elapsed - STEP_SECONDS * (1 - progress)));
    }
    this.moving = false;
    for (const [closet, angle] of this.angles) {
      const visit = this.visits.get(closet);
      const goal = visit === undefined ? 0 : closetOpening(visit);
      if (goal === angle) continue;
      this.moving = true;
      const next = visit === undefined ? angle * Math.exp(-delta / CLOSING) : goal;
      this.angles.set(closet, next < 0.01 ? 0 : next);
    }
  }

  /** Giro das folhas para fora, em radianos: 0 = fechadas. */
  angle(closet: Closet): number {
    return this.angles.get(closet) ?? 0;
  }
}
