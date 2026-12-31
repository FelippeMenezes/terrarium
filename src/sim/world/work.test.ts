import { describe, expect, it } from 'vitest';
import { Layout } from '../aquarium/layout.ts';
import { readPlan } from '../aquarium/readPlan.ts';
import { WHEEL_DEPTH, wheelsOf, workSpotsOf } from '../furniture/index.ts';
import { NEED_OF } from './settings.ts';
import { someone } from './testHelpers.ts';
import { World } from './World.ts';

describe('trabalhar ou ficar à toa', () => {
  it('ficar à toa não recupera nenhuma necessidade', () => {
    const world = new World(43, new Layout(readPlan(['i|i'])));
    const resident = world.add(someone)!;
    while (resident.state !== 'doing') world.step();
    const before = { ...resident.needs };
    world.step();
    expect(resident.activity).toBe('idle');
    for (const need of ['food', 'energy', 'fun'] as const) expect(resident.needs[need]).toBeLessThan(before[need]);
  });

  it('cada roda gira com um Red só, que corre sem sair do lugar e depois vai embora', () => {
    const world = new World(51, new Layout(readPlan(['ig|gg', 'i|i'])));
    for (let i = 0; i < 25; i++) world.add(someone);
    const runners = new Set<number>();
    const finished = new Set<number>();
    for (let i = 0; i < 6000; i++) {
      const before = world.residents.map(({ state, spot }) => state === 'doing' && spot === 'wheel');
      world.step();
      const used = new Set<string>();
      world.residents.forEach((resident, at) => {
        const { id, x, depth, floor, state, spot, walked, previousWalked, activity } = resident;
        if (spot !== 'wheel') {
          if (before[at]) finished.add(id);
          return;
        }
        // Reservada desde que ele sai para lá
        const wheel = `${resident.targetFloor} ${resident.targetX}`;
        expect(used.has(wheel)).toBe(false);
        used.add(wheel);
        if (state !== 'doing') return;
        runners.add(id);
        const room = world.layout.roomAt(x, floor)!;
        expect([activity, room.activity, depth]).toEqual(['generate', 'generate', WHEEL_DEPTH]);
        expect(
          Math.min(...wheelsOf(room.modules).map((wheelX) => Math.abs(room.left + room.width / 2 + wheelX - x))),
        ).toBeLessThan(0.001);
        if (before[at]) expect(walked).toBeGreaterThan(previousWalked);
      });
    }
    expect(runners.size).toBeGreaterThan(6);
    expect(finished.size).toBeGreaterThan(6);
  });

  it('na sala de água, cada filtro e cada registro tem um Red só, no lugar certo', () => {
    const world = new World(52, new Layout(readPlan(['iw|ww', 'i|i'])));
    for (let i = 0; i < 25; i++) world.add(someone);
    const jobs = { filter: new Set<number>(), valve: new Set<number>() };
    const finished = new Set<number>();
    for (let i = 0; i < 6000; i++) {
      const before = world.residents.map(({ state, spot }) => state === 'doing' && !!spot);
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

  it('na sala de água cheia, quem o jogador manda fica em pé, à toa', () => {
    const world = new World(53, new Layout(readPlan(['iw|i'])));
    const [water] = world.layout.rooms.filter(({ activity }) => activity === 'water');
    for (let i = 0; i < 3; i++) world.add(someone);
    // Até os três estarem lá ao mesmo tempo: um turno dura mais que o caminho
    let together: (string | null)[] = [];
    for (let i = 0; i < 3000 && together.length < 3; i++) {
      for (const { id } of world.residents) if (i % 50 === 0) world.send(id, water!.left + water!.width / 2, 0);
      world.step();
      together = world.residents
        .filter(({ state, x, floor }) => state === 'doing' && world.layout.roomAt(x, floor) === water).map(({ spot }) => spot);
    }
    expect(together.map(String).sort()).toEqual(['filter', 'null', 'valve']);
  });

  it('quem vai a uma fica à toa, em pé, sem recuperar nada', () => {
    const world = new World(1, new Layout(readPlan(['v'])));
    const resident = world.add(someone)!;
    for (let i = 0; i < 400 && resident.state !== 'doing'; i++) world.step();
    expect(resident).toMatchObject({ state: 'doing', activity: 'idle', spot: null });
    expect(NEED_OF[resident.activity]).toBeUndefined();
  });
});
