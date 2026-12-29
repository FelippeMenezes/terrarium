import { describe, expect, it } from 'vitest';
import { CLOSET } from '../sim/furniture';
import { Layout, readPlan } from '../sim/layout';
import { BACK_WALL } from '../sim/map';
import { Curtains, type Visitor } from './Curtains';

const layout = new Layout(readPlan(['s|ss']));
const [small, large] = [layout.rooms[0]!, layout.rooms[1]!];

/** Um Red na linha do closet da sala menor. `inward`: 1 = entrando, -1 = saindo, 0 = parado. */
const visitor = (depth: number, inward: number): Visitor =>
  ({ depth, resident: { x: small.width / 2, floor: 0, depth, previousDepth: depth - inward * 6 } });

/** Um segundo na mesma situação. */
function settle(curtains: Curtains, ...visitors: Visitor[]): number {
  for (let i = 0; i < 20; i++) curtains.update(50, visitors);
  return curtains.openness(small);
}

describe('Curtains', () => {
  it('abre para quem chega, e só a do quarto dele', () => {
    const curtains = new Curtains(layout);
    expect(settle(curtains, visitor(120, 1))).toBe(0);
    expect(settle(curtains, visitor(BACK_WALL - 30, 1))).toBe(1);
    expect(curtains.openness(large)).toBe(0);
  });

  it('fecha atrás de quem entrou, e só então o esconde', () => {
    const curtains = new Curtains(layout);
    settle(curtains, visitor(BACK_WALL, 1));
    const inside = visitor(CLOSET.inside, 0);
    curtains.update(50, [inside]);
    expect(curtains.hides(inside)).toBe(false);
    expect(settle(curtains, inside)).toBe(0);
    expect(curtains.hides(inside)).toBe(true);
  });

  it('abre para quem sai e fecha depois que ele se afasta', () => {
    const curtains = new Curtains(layout);
    expect(settle(curtains, visitor(CLOSET.inside - 6, -1))).toBe(1);
    expect(settle(curtains, visitor(BACK_WALL - 60, -1))).toBe(0);
  });
});
