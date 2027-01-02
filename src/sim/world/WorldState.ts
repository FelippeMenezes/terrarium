// O que todas as regras precisam enxergar. O World (World.ts) é quem guarda isto; os outros arquivos desta pasta são
// funções que recebem o estado como primeiro argumento, leem e mudam os Reds. Assim nenhuma regra precisa conhecer a
// classe, e cada assunto (cozinha, postos de trabalho, caminhada...) fica no seu arquivo.

import type { Layout, Room } from '../aquarium/layout.ts';
import type { Resident } from '../types.ts';
import { type Duration, WALL_MARGIN } from './settings.ts';
import type { Tires } from './tires.ts';

/** A tampa da sala de entrada: 0 = fechada, 1 = fora do lugar. O valor de antes serve ao desenho, para suavizar. */
export interface Hatch { open: number; previousOpen: number }

/** O que as regras podem ver e mudar do mundo. Elas recebem isto, e não a classe World, para não dependerem dela. */
export interface WorldState {
  readonly residents: Resident[];
  readonly layout: Layout;
  readonly hatch: Hatch;
  /** De que lado está cada pneu da sala de circuito. */
  readonly tires: Tires;
  /** Sorteio de 0 a 1, com semente. A ORDEM das chamadas faz parte do resultado: trocá-la muda a história do jogo. */
  readonly random: () => number;
}

/** Um número sorteado entre dois. */
export const between = ({ random }: WorldState, from: number, to: number): number => from + random() * (to - from);

/** Uma duração sorteada, em segundos. */
export const lasting = ({ random }: WorldState, { least, extra }: Duration): number => least + random() * extra;

/** Um item qualquer de uma lista que não está vazia. */
export const pick = <T>({ random }: WorldState, list: readonly T[]): T => list[Math.floor(random() * list.length)]!;

/** O x do meio de uma sala, no mapa. Os lugares dos móveis são contados a partir dele. */
export const middleOf = ({ left, width }: Room): number => left + width / 2;

/** Um ponto qualquer da sala, longe das paredes. */
export const randomX = ({ random }: WorldState, { left, width }: Room): number =>
  left + WALL_MARGIN + random() * (width - WALL_MARGIN * 2);
