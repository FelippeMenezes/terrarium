import { CLOSET } from '../furniture/index.ts';

// A troca de roupa diante do armário. Tem tempo fixo, como a visita à geladeira: a pose, as portas e o salto seguem
// este mesmo relógio (closetVisit.ts). Tudo em segundos, a partir da chegada ao armário.
export const CHANGE = {
  seconds: 3.6,
  /** Recua, puxando as portas, para elas terem onde abrir. */
  back: { from: 0.4, to: 1 },
  /** Fora do chão. */
  jump: { from: 1.85, to: 2.65 },
  /** A roupa muda no ponto mais alto do salto. */
  dress: 2.25,
};

/** A que profundidade está, em cada instante da troca. */
export function changingDepth(elapsed: number): number {
  const { from, to } = CHANGE.back;
  const part = Math.min(1, Math.max(0, (elapsed - from) / (to - from)));
  return CLOSET.reach + (CLOSET.clear - CLOSET.reach) * part;
}
