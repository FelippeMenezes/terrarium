import { describe, expect, it } from 'vitest';
import { hasCloset } from '../sim/furniture';
import { World } from '../sim/World';
import { CELL_WIDTH, FLOORS } from '../sim/map';
import { closetBrand, MAX_REPEATS } from './closetBrand';

describe('closetBrand', () => {
  const rooms = Array.from({ length: 5 }, (_, seed) => new World(seed + 1).layout.rooms).flat().filter(({ activity }) => hasCloset(activity));

  it('é um sorteio fixo: o mesmo quarto mostra sempre a mesma marca', () => {
    for (const room of rooms) expect(closetBrand(room)).toBe(closetBrand({ ...room }));
  });

  it('mistura as duas marcas, perto de meio a meio', () => {
    const share = rooms.filter((room) => closetBrand(room) === 'peach').length / rooms.length;
    expect(rooms.length).toBeGreaterThan(100);
    expect(share).toBeGreaterThan(0.4);
    expect(share).toBeLessThan(0.6);
  });

  it('reveza: nunca empilha mais de duas portas iguais', () => {
    for (let cell = 0; cell < 29; cell++) {
      const column = Array.from({ length: FLOORS }, (_, floor) => closetBrand({ left: cell * CELL_WIDTH, floor }));
      for (let floor = MAX_REPEATS; floor < FLOORS; floor++) {
        expect(new Set(column.slice(floor - MAX_REPEATS, floor + 1)).size).toBe(2);
      }
    }
  });
});
