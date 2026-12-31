import { BUNK } from '../furniture/index.ts';
import { clamp, smooth } from '../math.ts';
import type { Look } from '../types.ts';

// O encontro de um casal no quarto (pedido do dono). Tem tempo fixo, e os dois seguem o mesmo relógio: a pose, a cortina e
// os corações leem daqui (curtains.ts, em src/game). Tudo em segundos, a partir da hora em que os dois estão frente a frente.
export const ROMANCE = {
  chat: { from: 0, to: 5 },
  kiss: { from: 5, to: 7.4 },
  /** Sentam-se na ponta da cama de baixo e escorregam para dentro. */
  climbIn: { from: 7.6, to: 10 },
  /** Com a cortina fechada, só se veem os corações. Ela desce antes disto e sobe logo depois. */
  hidden: { from: 10.9, to: 15.9 },
  climbOut: { from: 16.7, to: 19.1 },
  seconds: 19.2,
};

/** Da ponta da cama até onde cada um se senta, lá dentro. */
const INSIDE = 58;

/** Quanto já subiu na cama, em cada instante: 0 = em pé diante dela; 1 = sentado lá dentro. */
export function climbed(elapsed: number): number {
  const { climbIn, climbOut } = ROMANCE;
  const part = ({ from, to }: { from: number; to: number }) => clamp((elapsed - from) / (to - from), 0, 1);
  return part(climbIn) - part(climbOut);
}
/** A que profundidade está quem subiu tanto assim. Primeiro ele se senta na ponta, e só depois escorrega. */
export const bunkDepth = (climb: number): number => BUNK.standing + INSIDE * smooth(climb, 0.5, 1);
/** E a que altura do piso: a do colchão, depois de erguer as pernas. */
export const bunkHeight = (climb: number): number => BUNK.mattress * smooth(climb, 0.42, 0.62);

/** O mesmo visual, com a barriga de grávida. */
export const pregnant = (look: Look): Look => ({ ...look, pregnant: true });
