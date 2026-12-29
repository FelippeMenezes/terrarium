import type { Room } from '../sim/layout.ts';
import { CELL_WIDTH } from '../sim/map.ts';
import { createRandom } from '../sim/random.ts';

/** Caixas de creme dental que servem de porta do closet, na ordem das colunas de CLOSET_SHEET. */
export const CLOSET_BRANDS = ['oral-r', 'cowgate', 'dentodyne', 'sorria'] as const;
export type ClosetBrand = (typeof CLOSET_BRANDS)[number];

/** As caixas em pé, lado a lado, em public/rooms. Uma imagem só: trocar de imagem a cada folha custa caro. */
export const CLOSET_SHEET = 'closet-boxes';

/**
 * A caixa de cada folha, da esquerda para a direita. É um sorteio fixo por lugar, só de aparência,
 * como o dos canos (pipeSide): não muda ao reabrir o jogo. As duas folhas são sempre de marcas
 * diferentes, e nenhuma repete a que está no mesmo lado do andar de cima.
 */
export function closetBrands({ left, floor }: Pick<Room, 'left' | 'floor'>): [left: ClosetBrand, right: ClosetBrand] {
  const random = createRandom(Math.round(left / CELL_WIDTH) + 211);
  const draw = (...taken: (ClosetBrand | undefined)[]): ClosetBrand => {
    const options = CLOSET_BRANDS.filter((brand) => !taken.includes(brand));
    return options[Math.floor(random() * options.length)]!;
  };
  let pair: [ClosetBrand, ClosetBrand] | undefined;
  for (let i = 0; i <= floor; i++) {
    const first: ClosetBrand = draw(pair?.[0]);
    pair = [first, draw(first, pair?.[1])];
  }
  return pair!;
}
