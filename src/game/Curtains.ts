import { CLOSET, hasCloset } from '../sim/furniture';
import type { Layout, Room } from '../sim/layout';
import { BACK_WALL } from '../sim/map';
import type { Resident } from '../sim/types';

/** O que as cortinas precisam saber de cada Red. */
export interface Visitor {
  depth: number;
  resident: Pick<Resident, 'x' | 'floor' | 'depth' | 'previousDepth'>;
}

/** Quem entra: a cortina abre a esta distância da parede, e fecha quando ele já passou isto. */
const ENTERING = { before: 62, after: 24 };
/** Quem sai: ela só fecha depois de ele se afastar. */
const LEAVING = 40;
const OPEN_MS = 340;
const CLOSE_MS = 420;

/**
 * Cortinas dos closets. São só visuais, como as portas (Doors): a simulação não espera por elas.
 */
export class Curtains {
  /** Alguma cortina mudou neste quadro. */
  moving = false;
  private readonly opened = new Map<Room, number>();
  private readonly wanted = new Set<Room>();

  constructor(private readonly layout: Layout) {
    for (const room of layout.rooms) if (hasCloset(room.activity)) this.opened.set(room, 0);
  }

  update(delta: number, visitors: Iterable<Visitor>): void {
    this.wanted.clear();
    for (const { depth, resident } of visitors) {
      const inward = resident.depth - resident.previousDepth;
      if (inward === 0) continue;
      const past = depth - BACK_WALL;
      if (inward > 0 ? past < -ENTERING.before || past > ENTERING.after : past < -LEAVING) continue;
      const room = this.layout.roomAt(resident.x, resident.floor);
      if (room) this.wanted.add(room);
    }
    this.moving = false;
    for (const [room, before] of this.opened) {
      const step = this.wanted.has(room) ? delta / OPEN_MS : -delta / CLOSE_MS;
      const after = Math.min(1, Math.max(0, before + step));
      if (after === before) continue;
      this.opened.set(room, after);
      this.moving = true;
    }
  }

  /** Quanto a cortina está aberta, com partida e chegada suaves. */
  openness(room: Room): number {
    const open = this.opened.get(room) ?? 0;
    return open * open * (3 - 2 * open);
  }

  /** Atrás da cortina fechada, o Red nem precisa ser desenhado. */
  hides({ depth, resident }: Visitor): boolean {
    if (depth < CLOSET.inside - 20) return false;
    const room = this.layout.roomAt(resident.x, resident.floor);
    return !!room && this.opened.get(room) === 0;
  }
}
