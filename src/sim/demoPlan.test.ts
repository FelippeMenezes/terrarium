import { describe, expect, it } from 'vitest';
import { demoPlan } from './demoPlan';
import { FLOOR_COST, Layout, type Room } from './layout';
import { CELL_WIDTH, CELLS, FLOORS } from './map';
import type { Activity } from './types';

const layout = new Layout(demoPlan());
const roomsOf = (activity: Activity) => layout.rooms.filter((room) => room.activity === activity);
const middle = ({ left, width, floor }: Room) => ({ x: left + width / 2, floor });

/** Tamanho do caminho entre o meio de duas salas, ou infinito se não houver caminho. */
function distance(plan: Layout, from: Room, to: Room): number {
  const stops = plan.route(middle(from), middle(to));
  if (!stops) return Infinity;
  let { x, floor } = middle(from);
  let total = 0;
  for (const stop of [...stops, middle(to)]) {
    total += Math.abs(stop.x - x) + Math.abs(stop.floor - floor) * FLOOR_COST;
    ({ x, floor } = stop);
  }
  return total;
}

describe('demoPlan', () => {
  it('preenche o aquário inteiro', () => {
    const filled = layout.rooms.reduce((sum, { width }) => sum + width / CELL_WIDTH, layout.elevators.length);
    expect(filled).toBe(CELLS * FLOORS);
  });

  it.each([['sleep', FLOORS - 1], ['generate', 0]] as const)(
    '%s: uma sala grande, uma média e uma pequena, a partir da esquerda do andar %i', (activity, floor) => {
      const rooms = roomsOf(activity);
      expect(rooms.map(({ modules }) => modules)).toEqual([3, 2, 1]);
      expect(rooms.every((room) => room.floor === floor && !room.locked)).toBe(true);
      expect(rooms[0]!.left).toBe(0);
      // Lado a lado: entre uma e outra, só o elevador
      for (const i of [1, 2]) expect(rooms[i]!.left - rooms[i - 1]!.left - rooms[i - 1]!.width).toBe(CELL_WIDTH);
    },
  );

  it('o caminho aberto é o mais curto que haveria com tudo destrancado', () => {
    const unlocked = new Layout(demoPlan().map((piece) => ({ ...piece, locked: false })));
    for (const bedroom of roomsOf('sleep')) {
      for (const generator of roomsOf('generate')) {
        expect(distance(layout, bedroom, generator)).toBeCloseTo(distance(unlocked, bedroom, generator));
      }
    }
  });

  it('só fica aberta a sala vazia que faz falta no caminho', () => {
    const open = roomsOf('idle').filter(({ locked }) => !locked);
    expect(open.length).toBeGreaterThan(0);
    for (const { floor, left, width } of open) {
      const closed = new Layout(demoPlan().map((piece) => {
        const x = piece.cell * CELL_WIDTH;
        return piece.floor === floor && x >= left && x < left + width ? { ...piece, locked: true } : piece;
      }));
      expect(distance(closed, roomsOf('sleep')[0]!, roomsOf('generate')[0]!)).toBe(Infinity);
    }
  });

  it('todo elevador atende pelo menos dois andares', () => {
    const floors = new Map<number, number>();
    for (const { shaft } of layout.elevators) floors.set(shaft, (floors.get(shaft) ?? 0) + 1);
    expect(Math.min(...floors.values())).toBeGreaterThanOrEqual(2);
  });
});
