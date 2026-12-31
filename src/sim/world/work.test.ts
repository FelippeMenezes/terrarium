import { describe, expect, it } from 'vitest';
import { Layout } from '../aquarium/layout.ts';
import { readPlan } from '../aquarium/readPlan.ts';
import { workSpotsOf } from '../furniture/index.ts';
import { sendToWork, someone } from './testHelpers.ts';
import { World } from './World.ts';

describe('trabalhar ou ficar à toa', () => {
  it('na sala de água, cada filtro e cada registro tem um Red só, no lugar certo', () => {
    const world = new World(52, new Layout(readPlan(['iw|ww', 'ii|i'])));
    for (let i = 0; i < 25; i++) world.add(someone);
    const jobs = { filter: new Set<number>(), valve: new Set<number>() };
    const finished = new Set<number>();
    for (let i = 0; i < 6000; i++) {
      const before = world.residents.map(({ state, spot }) => state === 'doing' && !!spot);
      sendToWork(world, i, 'water');
      world.step();
      const used = new Set<string>();
      world.residents.forEach(({ id, spot, state, activity, x, depth, floor, targetX, targetFloor }, at) => {
        if (spot !== 'filter' && spot !== 'valve') {
          if (before[at]) finished.add(id);
          return;
        }
        expect(used.has(`${targetFloor} ${targetX}`)).toBe(false);
        used.add(`${targetFloor} ${targetX}`);
        if (state !== 'doing') return;
        jobs[spot].add(id);
        const room = world.layout.roomAt(x, floor)!;
        expect([activity, room.activity]).toEqual(['water', 'water']);
        const place = workSpotsOf('water', room.modules).find((one) => Math.abs(room.left + room.width / 2 + one.x - x) < 0.001);
        expect(place).toMatchObject({ kind: spot, depth });
      });
    }
    expect(jobs.filter.size).toBeGreaterThan(3);
    expect(jobs.valve.size).toBeGreaterThan(3);
    expect(finished.size).toBeGreaterThan(6);
  });

  it('quem vai ao depósito fica à toa: os itens ainda não existem', () => {
    const world = new World(1, new Layout(readPlan(['i|d'])));
    const { id } = world.add(someone)!;
    const storage = world.layout.rooms.find(({ activity }) => activity === 'storage')!;
    expect(world.send(id, storage.left + storage.width / 2, 0)).toBe(true);
    expect(world.residents[0]).toMatchObject({ activity: 'idle', spot: null });
    expect(world.layout.roomAt(world.residents[0]!.targetX, 0)).toBe(storage);
  });

  it('quem vai a uma sala de vidro fica à toa, em pé', () => {
    const world = new World(1, new Layout(readPlan(['v'])));
    const resident = world.add(someone)!;
    for (let i = 0; i < 400 && resident.state !== 'doing'; i++) world.step();
    expect(resident).toMatchObject({ state: 'doing', activity: 'idle', spot: null });
  });
});
