import { describe, expect, it } from 'vitest';
import { DOOR_HALF, ROOM_INNER } from '../../game/scenery/rooms.ts';
import { BACK_WALL, DOOR_DEPTH, FREE_DEPTH, MODULE_WIDTH, WALL_WIDTH } from '../aquarium/map.ts';
import { DESK_PATH, type Modules, obstaclesOf, pathLength, PILLS_TO_DESK, pointAlong, STORAGE, WATER, workSpotsOf } from './index.ts';

describe('Depósito', () => {
  const { drawers, tins, pills, desk, chair, hooks, peg } = STORAGE;
  const tinsHalf = 2 * tins.halfWidth + tins.gap / 2;
  /** Cada móvel: meio, meia largura, de que altura a que altura, e até onde vem para a frente. */
  const things = [
    { name: 'gaveteiro', x: drawers.x, half: drawers.halfWidth, low: 0, high: drawers.height, front: BACK_WALL - drawers.deep },
    { name: 'latinhas', x: tins.x, half: tinsHalf, low: 0, high: tins.height, front: BACK_WALL - tins.deep },
    { name: 'porta-comprimidos', x: pills.x, half: pills.halfWidth, low: 0, high: pills.strips * pills.strip, front: BACK_WALL - pills.deep },
  ];
  /** Embaixo do cano de água do teto. */
  const ceiling = ROOM_INNER.height - WATER.drop - WATER.joint;

  it('tudo cabe na sala menor, fora do caminho das portas e dos Reds', () => {
    for (const { name, x, half, high, front } of things) {
      expect(Math.abs(x) + half, name).toBeLessThan(MODULE_WIDTH / 2 - WALL_WIDTH);
      expect(high, name).toBeLessThan(ceiling);
      expect(front, name).toBeGreaterThan(DOOR_DEPTH + DOOR_HALF);
      expect(front, name).toBeGreaterThan(FREE_DEPTH.storage! + 15);
    }
  });

  it('nenhum móvel encosta no outro', () => {
    things.forEach((a, i, all) => all.slice(i + 1).forEach((b) => {
      const beside = Math.abs(a.x - b.x) - a.half - b.half;
      const above = Math.max(a.low - b.high, b.low - a.high);
      expect(Math.max(beside, above), `${a.name} e ${b.name}`).toBeGreaterThan(0);
    }));
  });

  it('na sala menor, a mesa encosta na parede da direita, entre a porta e os porta-comprimidos, e a cadeira cabe atrás dela', () => {
    expect(desk.x + desk.halfWidth).toBeCloseTo(MODULE_WIDTH / 2 - WALL_WIDTH);
    expect(desk.depth - desk.halfDepth).toBeGreaterThan(DOOR_DEPTH + DOOR_HALF);
    // Sobra a fundura das tampinhas abertas
    expect(chair.depth + chair.reach).toBeLessThan(BACK_WALL - pills.deep - 25);
    expect(chair.depth).toBeGreaterThan(desk.depth + desk.halfDepth);
    expect(chair.x - chair.reach).toBeGreaterThan(desk.x - desk.halfWidth);
  });

  it('ninguém atravessa a mesa, uma por módulo', () => {
    expect([1, 2, 3].map((modules) => obstaclesOf('storage', modules as Modules).length)).toEqual([1, 2, 3]);
    const [table] = obstaclesOf('storage', 1);
    expect(table!.freeDepth).toBeLessThan(desk.depth - desk.halfDepth);
    expect(table!.freeDepth).toBeGreaterThan(DOOR_DEPTH);
    expect(chair.x - chair.reach).toBeGreaterThan(table!.x - table!.halfWidth);
  });

  it('cada gancho sai de um furo do painel, e os furos se repetem iguais em cada módulo', () => {
    expect((MODULE_WIDTH / 2 / peg) % 1).toBe(0);
    expect(hooks.first / peg % 1).toBeCloseTo(0);
    expect((hooks.y / peg) % 1).toBeCloseTo(0.5);
    expect(hooks.y).toBeGreaterThan(Math.max(drawers.height, tins.height));
    expect(hooks.first + (hooks.count - 1) * 2 * peg).toBeLessThan(pills.x - pills.halfWidth);
  });

  it('cada tarefa tem o seu lugar em cada módulo, longe das paredes, e a cadeira cabe um Red à frente', () => {
    expect([1, 2, 3].map((modules) => workSpotsOf('storage', modules as Modules).length)).toEqual([4, 8, 12]);
    for (const { x, depth } of workSpotsOf('storage', 1)) {
      expect(Math.abs(x)).toBeLessThan(MODULE_WIDTH / 2 - WALL_WIDTH - 15);
      expect(depth).toBeLessThan(BACK_WALL - pills.deep - 10);
    }
    const seat = DESK_PATH.at(-1)!;
    expect(seat.depth - desk.depth - desk.halfDepth).toBeGreaterThan(8);
    expect(chair.depth - 13 - seat.depth).toBeGreaterThan(6);
  });

  it('dos porta-comprimidos à cadeira, passa sem encostar nela nem na mesa', () => {
    const BODY = 10;
    for (let at = 0; at < pathLength(PILLS_TO_DESK) - 14; at += 2) {
      const { x, depth } = pointAlong(PILLS_TO_DESK, at);
      expect(Math.hypot(x - chair.x, depth - chair.depth)).toBeGreaterThan(13 + BODY);
      expect(depth - desk.depth - desk.halfDepth).toBeGreaterThan(BODY);
    }
    // Os dois caminhos acabam no mesmo ponto: é nele que um dá lugar ao outro
    expect(PILLS_TO_DESK.at(-1)).toEqual(DESK_PATH.at(-1));
  });
});
