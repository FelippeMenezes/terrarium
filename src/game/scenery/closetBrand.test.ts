import { describe, expect, it } from 'vitest';
import { CELL_WIDTH, FLOORS } from '../../sim/aquarium/map.ts';
import { World } from '../../sim/world/World.ts';
import { CLOSET_BRANDS, closetBrands } from './closetBrand.ts';

describe('closetBrands', () => {
  // O sorteio depende só do lugar: serve qualquer sala, não só os quartos.
  const rooms = Array.from({ length: 5 }, (_, seed) => new World(seed + 1).layout.rooms).flat();

  it('é um sorteio fixo: o mesmo quarto mostra sempre as mesmas caixas', () => {
    for (const room of rooms) expect(closetBrands(room)).toEqual(closetBrands({ ...room }));
  });

  it('nunca põe a mesma marca nas duas folhas de uma porta', () => {
    for (const room of rooms) expect(new Set(closetBrands(room)).size).toBe(2);
  });

  it('mistura as quatro marcas, perto de um quarto para cada, nos dois lados', () => {
    expect(rooms.length).toBeGreaterThan(100);
    for (const side of [0, 1] as const) {
      for (const brand of CLOSET_BRANDS) {
        const share = rooms.filter((room) => closetBrands(room)[side] === brand).length / rooms.length;
        expect(share).toBeGreaterThan(0.15);
        expect(share).toBeLessThan(0.35);
      }
    }
  });

  it('não repete a caixa do mesmo lado no andar de baixo', () => {
    for (let cell = 0; cell < 29; cell++) {
      for (let floor = 1; floor < FLOORS; floor++) {
        const [above, below] = [floor - 1, floor].map((at) => closetBrands({ left: cell * CELL_WIDTH, floor: at }));
        expect(below![0]).not.toBe(above![0]);
        expect(below![1]).not.toBe(above![1]);
      }
    }
  });
});
