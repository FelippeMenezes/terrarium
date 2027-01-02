// Quando um pé toca o chão, e como soa a pisada de cada Red.

import type { Look } from '../../sim/types.ts';
import { isOnTreadmill } from '../mechanisms/cardioMachines.ts';
import { isRunningInWheel } from '../mechanisms/wheels.ts';
import { isTravelling } from '../residents/characters.ts';
import type { ResidentMotion } from '../residents/ResidentMotion.ts';

/** Só o que é preciso para saber se ele pisa. */
export type Walker = Pick<ResidentMotion, 'clip' | 'cycle' | 'visible'> & {
  resident: Pick<ResidentMotion['resident'], 'id' | 'spot' | 'state'>;
};

/** Quem corre na roda de hamster pisa em arame, e na esteira, em borracha, e não em madeira. */
const isOnFloor = ({ clip, resident }: Walker): boolean => isTravelling(clip) && !isRunningInWheel(resident) && !isOnTreadmill(resident);

/**
 * Percebe cada pisada pela animação, e não por um relógio: assim o som cai no instante em que o pé toca o chão, seja qual
 * for a velocidade do Red ou o FPS.
 */
export class Footsteps {
  /** Quantas pisadas cada Red já tinha dado no último quadro. */
  private readonly counts = new Map<number, number>();

  /** Ele pisou neste quadro? Chame uma vez por quadro para cada Red. */
  landed(walker: Walker): boolean {
    if (!walker.visible) return false;
    const { id } = walker.resident;
    // Um ciclo tem dois passos: um pé toca o chão no começo dele, e o outro, na metade.
    const count = Math.floor(walker.cycle * 2);
    const before = this.counts.get(id);
    this.counts.set(id, count);
    // Um salto maior que 1 não é passo: ele voltou à tela, mudou de animação ou passou de andar para correr.
    return isOnFloor(walker) && before !== undefined && count === before + 1;
  }
}

const BUILD_PITCH: Record<Look['build'], number> = { slim: 1.08, athletic: 1, heavy: 0.88 };

/** Velocidade em que a gravação toca: mais rápida, mais aguda. O corpo pesado pisa mais grave. */
export const pitchOf = ({ build, gender }: Pick<Look, 'build' | 'gender'>): number =>
  BUILD_PITCH[build] * (gender === 'female' ? 1.05 : 0.97);

/** Quem corre bate o pé com mais força. */
export const forceOf = (clip: Walker['clip']): number =>
  (clip === 'run' || clip === 'runAway' || clip === 'runToward' ? 1 : 0.75);
