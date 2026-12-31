import type { Layout, Room } from '../../sim/aquarium/layout.ts';
import { BACK_WALL } from '../../sim/aquarium/map.ts';
import { CLOSET, closetsOf, hasCloset } from '../../sim/furniture/index.ts';
import { brandsOf, type ClosetBrand } from './closetBrand.ts';

// As portas dos armários do quarto: duas caixas de creme dental achatadas, sempre entreabertas, só de enfeite. O armário e
// as roupas fazem parte da arte da sala (tools/bake).

/** Quanto as portas estão abertas, em radianos: 45 graus (pedido do dono). */
export const AJAR = Math.PI / 4;
/** Profundidade da dobradiça: a folha fechada encostaria na frente do armário. */
const CLOSET_FRONT = BACK_WALL - CLOSET.deep - CLOSET.thick / 2;

/** Um armário: há um em cada módulo do quarto. */
export interface Closet {
  room: Room;
  /** Meio dele, a partir do meio da sala. */
  x: number;
  brands: [left: ClosetBrand, right: ClosetBrand];
}

/** Os armários de todos os quartos. */
export const closetsIn = (layout: Layout): Closet[] =>
  layout.rooms.filter(({ activity }) => hasCloset(activity)).flatMap((room) => {
    const places = closetsOf(room.modules);
    return brandsOf(room).map((brands, i) => ({ room, x: places[i]!, brands }));
  });

/** Um ponto de uma folha: `along`, a partir da dobradiça; `out`, para a frente dela. `x` é a distância do meio. */
export function leafPoint(along: number, out: number): { x: number; depth: number } {
  const [cos, sin] = [Math.cos(AJAR), Math.sin(AJAR)];
  return { x: CLOSET.halfWidth - along * cos + out * sin, depth: CLOSET_FRONT - along * sin - out * cos };
}
