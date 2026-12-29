import type { Room } from '../sim/layout.ts';
import { CELL_WIDTH } from '../sim/map.ts';
import { createRandom } from '../sim/random.ts';

/** De que caixa de smartphone é a porta do closet: a preta, com um pêssego, ou a branca, da SungSam. */
export const CLOSET_BRANDS = ['peach', 'sungsam'] as const;
export type ClosetBrand = (typeof CLOSET_BRANDS)[number];

/** Estampa das duas folhas juntas, em public/. */
export const closetImage = (brand: ClosetBrand) => `closet-doors-${brand}`;

/** Quantas portas iguais podem aparecer empilhadas. Um sorteio puro faria filas bem maiores. */
export const MAX_REPEATS = 2;

/**
 * Sorteio fixo por lugar, só de aparência, como o dos canos (pipeSide): não muda ao reabrir o jogo.
 * Cada coluna do aquário tem o seu, de cima para baixo.
 */
export function closetBrand({ left, floor }: Pick<Room, 'left' | 'floor'>): ClosetBrand {
  const random = createRandom(Math.round(left / CELL_WIDTH) + 211);
  let brand = 0;
  let repeats = 0;
  for (let i = 0; i <= floor; i++) {
    let next = random() < 0.5 ? 0 : 1;
    if (next === brand && repeats === MAX_REPEATS) next = 1 - next;
    repeats = next === brand ? repeats + 1 : 1;
    brand = next;
  }
  return CLOSET_BRANDS[brand]!;
}
