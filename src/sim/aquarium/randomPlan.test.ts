import { describe, expect, it } from 'vitest';
import { ROOMS } from '../furniture/index.ts';
import { createRandom } from '../random.ts';
import { Layout } from './layout.ts';
import { CELL_WIDTH, CELLS, FLOORS } from './map.ts';
import { randomPlan } from './randomPlan.ts';

const planOf = (seed: number) => randomPlan(createRandom(seed));
/** Muitos aquários diferentes: um sorteio só não provaria nada. */
const layouts = Array.from({ length: 100 }, (_, seed) => new Layout(planOf(seed)));

describe('randomPlan', () => {
  it('a mesma semente dá o mesmo aquário, e outra semente, um diferente', () => {
    expect(planOf(4)).toEqual(planOf(4));
    expect(planOf(4)).not.toEqual(planOf(5));
  });

  it('não deixa casas vazias', () => {
    for (const { rooms, elevators } of layouts) {
      const filled = rooms.reduce((sum, { width }) => sum + width / CELL_WIDTH, elevators.length);
      expect(filled).toBe(CELLS * FLOORS);
    }
  });

  it('sempre há caminho até os quartos e todas as outras salas abertas', () => {
    for (const layout of layouts) {
      const bedroom = layout.rooms.find(({ activity }) => activity === 'bedroom')!;
      const start = { x: bedroom.left, floor: bedroom.floor };
      const open = layout.rooms.filter(({ locked }) => !locked);
      expect(open.every(({ left, floor }) => layout.reachable(start, { x: left, floor }))).toBe(true);
    }
  });

  it('todo elevador atende pelo menos dois andares e fica entre duas salas', () => {
    for (const { elevators } of layouts) {
      const floors = new Map<number, number>();
      for (const { shaft, doors } of elevators) {
        floors.set(shaft, (floors.get(shaft) ?? 0) + 1);
        expect(doors).not.toContain(null);
      }
      expect(Math.min(...floors.values())).toBeGreaterThanOrEqual(2);
    }
  });

  it('só há três quartos e três salas de energia, um de cada tamanho; o resto são salas vazias', () => {
    for (const { rooms } of layouts) {
      const bedrooms = rooms.filter(({ activity }) => activity === 'bedroom');
      expect(bedrooms.map(({ modules }) => modules).sort()).toEqual([1, 2, 3]);
      const generators = rooms.filter(({ activity }) => activity === 'generate');
      expect(generators.map(({ modules }) => modules).sort()).toEqual([1, 2, 3]);
      expect(generators.some(({ locked }) => locked)).toBe(false);
      expect(rooms.filter(({ activity }) => activity === 'idle').length).toBe(rooms.length - 6);
    }
  });

  it('metade das salas sem quarto fica trancada, só entre as vazias', () => {
    for (const { rooms } of layouts) {
      const idle = rooms.filter(({ activity }) => activity === 'idle');
      const locked = rooms.filter((room) => room.locked);
      expect(locked.every(({ activity }) => activity === 'idle')).toBe(true);
      expect(Math.abs(locked.length - (idle.length + 3) / 2)).toBeLessThanOrEqual(1);
    }
  });

  it('cada quarto fica perto de um canto diferente do aquário', () => {
    for (const { rooms } of layouts) {
      const corners = rooms.filter(({ activity }) => activity === 'bedroom').map(({ left, width, floor }) => {
        const [right, bottom] = [left + width / 2 > (CELLS * CELL_WIDTH) / 2, floor > FLOORS / 2];
        // Sempre encosta na parede de fora. Quase sempre no andar do canto; se não couber, perto dele
        expect(right ? left + width : left).toBe(right ? CELLS * CELL_WIDTH : 0);
        expect(bottom ? FLOORS - 1 - floor : floor).toBeLessThan(8);
        return `${right} ${bottom}`;
      });
      expect(new Set(corners).size).toBe(3);
    }
  });

  it('todo aquário tem salas dos três tamanhos, só de ambientes que já existem', () => {
    for (const { rooms } of layouts) {
      expect(rooms.every(({ activity }) => ROOMS.includes(activity))).toBe(true);
      expect(new Set(rooms.map(({ modules }) => modules)).size).toBe(3);
    }
  });
});
