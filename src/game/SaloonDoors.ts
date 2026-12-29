import { CLOSET, hasCloset } from '../sim/furniture';
import type { Layout, Room } from '../sim/layout';
import { BACK_WALL } from '../sim/map';
import type { Resident } from '../sim/types';

/** O que as portas precisam saber de cada Red. */
export interface Visitor {
  depth: number;
  resident: Pick<Resident, 'x' | 'floor' | 'depth' | 'previousDepth'>;
}

/** Trecho em que o Red empurra a porta, contado da parede do fundo: para dentro e para fora. */
const ENTERING = { from: -36, to: 50 };
const LEAVING = { from: 36, to: -64 };
/** Abertura enquanto alguém passa, em radianos: quase de lado. */
const OPEN = 1.35;
/** Empurrada, a folha acompanha a mão. Solta, balança para os dois lados até parar. */
const PUSHED = { pull: 13, drag: 1 };
const LOOSE = { pull: 7, drag: 0.2 };
/** Passo da conta da mola, em segundos: curto, para não depender do FPS. */
const STEP = 1 / 120;

interface Swing { angle: number; speed: number }

/**
 * Portas de saloon dos closets: duas folhas que abrem para os dois lados e voltam sozinhas. São
 * só visuais, como as outras portas (Doors): a simulação não espera por elas.
 */
export class SaloonDoors {
  /** Alguma folha se mexeu neste quadro. */
  moving = false;
  private readonly swings = new Map<Room, Swing>();
  /** 1 = empurrada para dentro; -1 = para fora. */
  private readonly pushes = new Map<Room, 1 | -1>();

  constructor(private readonly layout: Layout) {
    for (const room of layout.rooms) if (hasCloset(room.activity)) this.swings.set(room, { angle: 0, speed: 0 });
  }

  update(delta: number, visitors: Iterable<Visitor>): void {
    this.pushes.clear();
    for (const { depth, resident } of visitors) {
      const inward = resident.depth - resident.previousDepth;
      if (inward === 0) continue;
      const past = depth - BACK_WALL;
      const pushes = inward > 0
        ? past > ENTERING.from && past < ENTERING.to : past < LEAVING.from && past > LEAVING.to;
      if (!pushes) continue;
      const room = this.layout.roomAt(resident.x, resident.floor);
      if (room) this.pushes.set(room, inward > 0 ? 1 : -1);
    }
    this.moving = false;
    // Depois de uma travada longa, não tenta recuperar tudo.
    const seconds = Math.min(delta, 250) / 1000;
    for (const [room, swing] of this.swings) {
      const push = this.pushes.get(room);
      if (!push && swing.angle === 0 && swing.speed === 0) continue;
      this.moving = true;
      const { pull, drag } = push ? PUSHED : LOOSE;
      const goal = (push ?? 0) * OPEN;
      for (let left = seconds; left > 0; left -= STEP) {
        const step = Math.min(STEP, left);
        swing.speed += ((goal - swing.angle) * pull * pull - swing.speed * 2 * drag * pull) * step;
        swing.angle += swing.speed * step;
      }
      if (!push && Math.abs(swing.angle) < 0.015 && Math.abs(swing.speed) < 0.08) swing.angle = swing.speed = 0;
    }
  }

  /** Giro das folhas, em radianos: 0 = fechada, positivo = para dentro do closet. */
  angle(room: Room): number {
    return this.swings.get(room)?.angle ?? 0;
  }

  /** Atrás da porta parada, o Red nem precisa ser desenhado. */
  hides({ depth, resident }: Visitor): boolean {
    if (depth < CLOSET.inside - 8) return false;
    const room = this.layout.roomAt(resident.x, resident.floor);
    return !!room && this.angle(room) === 0;
  }
}
