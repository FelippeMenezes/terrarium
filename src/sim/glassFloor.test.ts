import { describe, expect, it } from 'vitest';
import { addGlassFloor } from './glassFloor';
import { Layout, type Room } from './layout';
import { createRandom } from './random';
import { randomPlan } from './randomPlan';

const shapeOf = ({ left, width, locked }: Room) => ({ left, width, locked });
const onFloor = (layout: Layout, floor: number) => layout.rooms.filter((room) => room.floor === floor);

describe('addGlassFloor', () => {
  // A 2 é a do jogo (DEMO_AQUARIUM, em session.ts)
  const plan = randomPlan(createRandom(2));
  const [before, after] = [new Layout(plan), new Layout(addGlassFloor(plan))];

  it('o que estava no último andar desce para o penúltimo, sem mudar', () => {
    expect(onFloor(after, 1).map((room) => ({ ...room, floor: 0 }))).toEqual(onFloor(before, 0));
  });

  it('o último andar fica com as mesmas salas, todas de vidro', () => {
    expect(onFloor(after, 0).map(shapeOf)).toEqual(onFloor(before, 0).map(shapeOf));
    expect(onFloor(after, 0).every(({ activity }) => activity === 'glass')).toBe(true);
    expect(new Set(onFloor(after, 0).map(({ modules }) => modules)).size).toBe(3);
  });

  it('os outros andares não mudam', () => {
    const rest = (layout: Layout) => layout.rooms.filter(({ floor }) => floor > 1);
    expect(rest(after)).toEqual(rest(before));
  });

  it('continua havendo caminho entre todas as salas abertas', () => {
    const [first, ...others] = after.rooms.filter(({ locked }) => !locked).map(({ left, floor }) => ({ x: left, floor }));
    expect(others.every((room) => after.reachable(first!, room))).toBe(true);
  });
});
