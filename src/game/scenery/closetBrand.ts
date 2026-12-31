import type { Room } from '../../sim/aquarium/layout.ts';
import { CELL_WIDTH, MODULE_WIDTH } from '../../sim/aquarium/map.ts';
import { createRandom } from '../../sim/random.ts';

/** Caixas de creme dental que servem de porta do closet, na ordem das colunas de CLOSET_SHEET. */
export const CLOSET_BRANDS = ['oral-r', 'cowgate', 'dentodyne', 'sorria'] as const;
export type ClosetBrand = (typeof CLOSET_BRANDS)[number];

/** As caixas em pé, lado a lado, em public/rooms. Uma imagem só: trocar de imagem a cada folha custa caro. */
export const CLOSET_SHEET = 'closet-boxes';

/**
 * A caixa de cada folha de um armário, da esquerda para a direita. `left`: onde começa o módulo dele. É um sorteio fixo
 * por lugar, só de aparência,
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

/** As caixas de cada armário de um quarto: um por módulo, da esquerda para a direita. */
export const brandsOf = ({
  left,
  floor,
  modules,
}: Pick<Room, 'left' | 'floor' | 'modules'>): [left: ClosetBrand, right: ClosetBrand][] =>
  Array.from({ length: modules }, (_, i) => closetBrands({ left: left + i * MODULE_WIDTH, floor }));
