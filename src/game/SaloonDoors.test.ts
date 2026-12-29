import { describe, expect, it } from 'vitest';
import { CLOSET } from '../sim/furniture';
import { Layout, readPlan } from '../sim/layout';
import { BACK_WALL } from '../sim/map';
import { SaloonDoors, type Visitor } from './SaloonDoors';

const layout = new Layout(readPlan(['s|ss']));
const [small, large] = [layout.rooms[0]!, layout.rooms[1]!];

/** Um Red na linha do closet do quarto menor. `inward`: 1 = entrando, -1 = saindo, 0 = parado. */
const visitor = (depth: number, inward: number): Visitor =>
  ({ depth, resident: { x: small.width / 2, floor: 0, depth, previousDepth: depth - inward * 6 } });

/** `seconds` na mesma situação. Devolve o giro da porta em cada quadro. */
function run(doors: SaloonDoors, seconds: number, ...visitors: Visitor[]): number[] {
  return Array.from({ length: Math.round(seconds * 20) }, () => {
    doors.update(50, visitors);
    return doors.angle(small);
  });
}

describe('SaloonDoors', () => {
  it('só abre com alguém passando, e só a do quarto dele', () => {
    const doors = new SaloonDoors(layout);
    expect(run(doors, 1, visitor(120, 1)).at(-1)).toBe(0);
    expect(run(doors, 1, visitor(BACK_WALL, 1)).at(-1)).toBeGreaterThan(1.2);
    expect(doors.angle(large)).toBe(0);
  });

  it('abre para dentro com quem entra e para fora com quem sai', () => {
    expect(run(new SaloonDoors(layout), 1, visitor(BACK_WALL, 1)).at(-1)).toBeGreaterThan(0);
    expect(run(new SaloonDoors(layout), 1, visitor(BACK_WALL, -1)).at(-1)).toBeLessThan(0);
  });

  it('solta, balança para os dois lados, cada vez menos, até parar', () => {
    const doors = new SaloonDoors(layout);
    run(doors, 1, visitor(BACK_WALL, 1));
    const swing = run(doors, 5);
    const outward = Math.min(...swing);
    expect(outward).toBeLessThan(-0.3);
    expect(Math.max(...swing.slice(swing.indexOf(outward)))).toBeGreaterThan(0.1);
    expect(swing.at(-1)).toBe(0);
    doors.update(50, []);
    expect(doors.moving).toBe(false);
  });

  it('o Red lá dentro só deixa de ser desenhado com a porta parada', () => {
    const doors = new SaloonDoors(layout);
    const inside = visitor(CLOSET.inside, 0);
    run(doors, 1, visitor(BACK_WALL, 1));
    run(doors, 0.1, inside);
    expect(doors.hides(inside)).toBe(false);
    run(doors, 5, inside);
    expect(doors.hides(inside)).toBe(true);
  });
});
