import { describe, expect, it } from 'vitest';
import { CELL_WIDTH, CELLS } from '../../sim/aquarium/map.ts';
import { boardUnder, FRONT, hallFaces, hallShade } from './glassHall.ts';
import { floorY, ROOM_INNER, WALL_WIDTH } from './rooms.ts';

describe('vão de vidro', () => {
  it.each([1, 3, 4, 13, CELLS])('com %i casa(s), nada sai para fora dele', (cells) => {
    const hall = { left: 5 * CELL_WIDTH, width: cells * CELL_WIDTH, floor: 2 };
    for (const [x, y, depth] of [...hallFaces(hall), ...hallShade(hall, true), ...hallShade(hall, false)].flatMap(({ corners }) => corners)) {
      expect(x).toBeGreaterThanOrEqual(hall.left + WALL_WIDTH - 0.001);
      expect(x).toBeLessThanOrEqual(hall.left + hall.width - WALL_WIDTH + 0.001);
      expect(y).toBeGreaterThanOrEqual(floorY(2) - ROOM_INNER.height - 0.001);
      expect(y).toBeLessThanOrEqual(floorY(2) + 0.001);
      expect(depth >= FRONT && depth <= ROOM_INNER.depth).toBe(true);
    }
  });

  it('quanto mais largo, mais reflexos; no lugar de um elevador, nenhum', () => {
    const shines = (cells: number) => hallFaces({ left: 0, width: cells * CELL_WIDTH, floor: 0 }).filter(({ from }) => from[0] === '#ffffff').length;
    expect(shines(1)).toBe(0);
    expect(shines(9)).toBeGreaterThan(0);
    expect(shines(CELLS)).toBeGreaterThan(shines(9));
  });

  it('fica na penumbra, mais escura no fundo, mas nunca apagada de todo', () => {
    const alphas = hallShade({ left: 0, width: CELL_WIDTH * 3, floor: 0 }, true).flatMap(({ from, to }) => [from[1], to[1]]);
    expect(Math.min(...alphas)).toBeLessThan(Math.max(...alphas));
    expect(Math.max(...alphas)).toBeLessThan(0.6);
  });

  it('a tábua de baixo encosta no teto da sala de baixo', () => {
    const ys = boardUnder({ left: 0, width: CELL_WIDTH, floor: 0 }).corners.map(([, y]) => y);
    expect(Math.max(...ys)).toBeCloseTo(floorY(1) - ROOM_INNER.height);
  });
});
