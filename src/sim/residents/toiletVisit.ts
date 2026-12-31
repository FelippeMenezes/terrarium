import { TOILET } from '../furniture/index.ts';

// A ida ao banheiro. Tem tempo fixo, como a troca de roupa: a porta, o caminho e a pose seguem este mesmo relógio
// (toilets.ts, em src/game). Tudo em segundos, a partir da chegada diante da porta.
export const VISIT = {
  /** Corre a porta, entra e a fecha atrás de si. */
  open: { from: 0.3, to: 1.1 },
  enter: { from: 1.1, to: 2.1 },
  close: { from: 2.1, to: 2.9 },
  /** Já de lado, senta-se. Depois se levanta. */
  sit: { from: 3.3, to: 4.6 },
  rise: { from: 8.8, to: 10 },
  /** Em seguida, toma banho (a ordem é pedido do dono). `shower`: enquanto a água corre. */
  bathe: { from: 10.3, to: 15.4 },
  shower: { from: 10.6, to: 15 },
  /** Abre a porta e sai. Ela fecha sozinha depois. */
  reopen: { from: 15.8, to: 16.5 },
  leave: { from: 16.5, to: 17.5 },
  seconds: 17.6,
};

const part = (elapsed: number, { from, to }: { from: number; to: number }) =>
  Math.min(1, Math.max(0, (elapsed - from) / (to - from)));

/** A que profundidade está, em cada instante da visita. */
export const toiletDepth = (elapsed: number): number => (
  TOILET.front + (TOILET.depth - TOILET.front) * (part(elapsed, VISIT.enter) - part(elapsed, VISIT.leave)));
