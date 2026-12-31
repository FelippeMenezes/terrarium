import { describe, expect, it } from 'vitest';
import { Layout } from '../../sim/aquarium/layout.ts';
import { FREE_DEPTH } from '../../sim/aquarium/map.ts';
import { readPlan } from '../../sim/aquarium/readPlan.ts';
import { CLOSET } from '../../sim/furniture/index.ts';
import { closetsIn, leafPoint } from './closets.ts';

describe('Portas dos armários', () => {
  it('há um armário por módulo de quarto, e nenhum nas outras salas', () => {
    const closets = closetsIn(new Layout(readPlan(['s|ss|i'])));
    expect(closets.map(({ room }) => room.modules)).toEqual([1, 2, 2]);
  });

  it('ficam a 45 graus, longe de quem anda na frente', () => {
    const [hinge, tip] = [leafPoint(0, 0), leafPoint(CLOSET.halfWidth, 0)];
    expect(hinge.x - tip.x).toBeCloseTo(hinge.depth - tip.depth);
    // O corpo tem uns 11 para trás
    expect(tip.depth).toBeGreaterThan(FREE_DEPTH.bedroom! + 11);
  });
});
