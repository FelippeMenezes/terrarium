// A parede em volta do buraco redondo da tampa da entrada. A ferramenta de arte e o jogo usam a mesma conta.

import { HATCH } from '../../sim/furniture/index.ts';
import { BACK_WALL, ROOM_INNER } from './rooms.ts';

type Corner = [depth: number, height: number];

/** Lados do buraco. */
const SIDES = 48;

/**
 * Cobre a parede inteira, menos o buraco, com quadriláteros: cada um vai de um trecho do círculo até a beirada da parede,
 * na mesma direção. O meio do buraco fica à altura do raio dele.
 */
export function aroundHole(): [Corner, Corner, Corner, Corner][] {
  const { depth: middle, radius } = HATCH;
  const wall = { height: ROOM_INNER.height, depth: BACK_WALL };
  const toward = (depth: number, height: number) => Math.atan2(height - radius, depth - middle);
  // Os cantos da parede também viram direções: senão, ficariam cortados
  const angles = [
    ...Array.from({ length: SIDES }, (_, i) => (i / SIDES) * Math.PI * 2 - Math.PI),
    toward(0, 0), toward(wall.depth, 0), toward(0, wall.height), toward(wall.depth, wall.height),
  ].sort((a, b) => a - b);
  const ring = angles.map((angle): [inner: Corner, outer: Corner] => {
    const [aside, up] = [Math.cos(angle), Math.sin(angle)];
    const reach = Math.min(
      (aside > 0 ? wall.depth - middle : middle) / Math.max(Math.abs(aside), 1e-9),
      (up > 0 ? wall.height - radius : radius) / Math.max(Math.abs(up), 1e-9),
    );
    return [[middle + aside * radius, radius + up * radius], [middle + aside * reach, radius + up * reach]];
  });
  return ring.map(([inner, outer], i) => {
    const [nextInner, nextOuter] = ring[(i + 1) % ring.length]!;
    return [inner, outer, nextOuter, nextInner];
  });
}
