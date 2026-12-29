import { describe, expect, it } from 'vitest';
import { CELL_WIDTH, FLOORS } from '../sim/map';
import { PIPE_SIDES, pipeSide } from './pipeBrand';

const pipe = (cell: number) =>
  Array.from({ length: FLOORS }, (_, floor) => pipeSide((cell + 0.5) * CELL_WIDTH, floor));

describe('pipeSide', () => {
  it('é um sorteio fixo: o mesmo lugar mostra sempre o mesmo lado', () => {
    expect(pipe(3)).toEqual(pipe(3));
    expect(pipe(3)).not.toEqual(pipe(7));
  });

  it('usa os três lados e nunca repete o do andar vizinho', () => {
    for (let cell = 0; cell < 29; cell++) {
      const sides = pipe(cell);
      expect(new Set(sides).size).toBe(PIPE_SIDES);
      sides.forEach((side, floor) => { if (floor) expect(side).not.toBe(sides[floor - 1]); });
    }
  });
});
