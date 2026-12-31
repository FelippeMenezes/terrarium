import { describe, expect, it } from 'vitest';
import { Layout } from '../aquarium/layout.ts';
import { readPlan } from '../aquarium/readPlan.ts';
import { someone } from './testHelpers.ts';
import { World } from './World.ts';

const PLAN = ['i|cc|ww', 's|gg|v'];

describe('Reds à toa', () => {
  it('todos começam parados, à toa, em uma sala sem nada para fazer', () => {
    const world = new World(71, new Layout(readPlan(PLAN)));
    for (let i = 0; i < 30; i++) {
      const resident = world.add(someone)!;
      expect(resident).toMatchObject({ activity: 'idle', state: 'doing', spot: null });
      expect(['idle', 'glass', 'bedroom']).toContain(world.layout.roomAt(resident.x, resident.floor)?.activity);
      const [nearest, deepest] = world.layout.depthRange(resident.x, resident.floor);
      expect(resident.depth >= nearest && resident.depth <= deepest).toBe(true);
    }
  });

  it.each([1, 30])('com %i Reds, vão ao banheiro, bebem e comem, mas ninguém trabalha sem o jogador mandar', (count) => {
    const world = new World(72, new Layout(readPlan(PLAN)));
    for (let i = 0; i < count; i++) world.add(someone);
    const seen = new Set<string>();
    for (let i = 0; i < 12000; i++) {
      world.step();
      for (const { activity, state } of world.residents) if (state === 'doing') seen.add(activity);
    }
    expect([...seen].sort()).toEqual(['drink', 'eat', 'idle', 'toilet']);
  });

  it('sem lugar para nada disso, só passeiam entre as salas', () => {
    const world = new World(73, new Layout(readPlan(['i|i'])));
    for (let i = 0; i < 5; i++) world.add(someone);
    for (let i = 0; i < 2000; i++) {
      world.step();
      for (const { activity } of world.residents) expect(activity).toBe('idle');
    }
  });
});
