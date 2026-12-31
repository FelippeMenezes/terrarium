import { describe, expect, it } from 'vitest';
import { Layout } from '../aquarium/layout.ts';
import { readPlan } from '../aquarium/readPlan.ts';
import { KITCHEN_POSTS } from '../furniture/index.ts';
import { someone } from './testHelpers.ts';
import { World } from './World.ts';

describe('cozinhar e comer', () => {
  it('na cozinha, pega na geladeira, cozinha, põe no buffet e vai embora, nesta ordem', () => {
    const world = new World(54, new Layout(readPlan(['ic|cc', 'i|i'])));
    for (let i = 0; i < 25; i++) world.add(someone);
    const next: Record<string, string> = { fridge: 'stove', stove: 'buffet' };
    const last = new Map<number, string>();
    let [served, left] = [0, 0];
    for (let i = 0; i < 9000; i++) {
      const before = world.residents.map((resident) => ({ ...resident, needs: { ...resident.needs } }));
      world.step();
      const used = new Set<string>();
      world.residents.forEach((resident, at) => {
        const { id, spot, state, activity, meal, cooked, x, depth, targetX, targetFloor, needs } = resident;
        const was = before[at]!;
        // É trabalho: não mata a fome nem recupera nada
        if (was.activity === 'cook')
          for (const need of ['food', 'energy', 'fun'] as const)
            expect(needs[need]).toBeLessThanOrEqual(was.needs[need]);
        if (activity === 'eat') return;
        if (activity !== 'cook') {
          expect([meal, cooked]).toEqual([null, false]);
          if (was.activity === 'cook' && last.get(id) === 'buffet') left++;
          last.delete(id);
          return;
        }
        if (!spot) return;
        expect(used.has(`${targetFloor} ${targetX}`)).toBe(false);
        used.add(`${targetFloor} ${targetX}`);
        if (spot === 'stove') expect(meal).not.toBeNull();
        if (spot === 'buffet') expect(cooked && meal !== null).toBe(true);
        if (state !== 'doing' || last.get(id) === spot) return;
        expect(world.layout.roomAt(x, targetFloor)!.activity).toBe('cook');
        expect(depth).toBe(KITCHEN_POSTS[spot as keyof typeof KITCHEN_POSTS].depth);
        // Do buffet, só se volta à geladeira
        expect(spot).toBe(next[last.get(id) ?? ''] ?? 'fridge');
        last.set(id, spot);
        if (spot === 'buffet') served++;
      });
    }
    expect(served).toBeGreaterThan(10);
    expect(left).toBeGreaterThan(5);
  });

  it.each([['ic|i', 1], ['icc|i', 2], ['iccc|i', 3]] as const)(
    'quem vai comer pega a comida no buffet, senta-se, come e segue; no máximo dois por mesa, e nunca quem acabou de cozinhar (%s)',
    (plan, modules) => {
      const world = new World(55, new Layout(readPlan([plan, 'i|i'])));
      for (let i = 0; i < 6 + modules * 8; i++) world.add(someone);
      let [meals, together, cooks] = [0, 0, 0];
      const steps = new Map<number, string[]>();
      for (let i = 0; i < 20000; i++) {
        const before = world.residents.map((resident) => ({ ...resident, food: resident.needs.food }));
        world.step();
        world.residents.forEach((resident, at) => {
          const was = before[at]!;
          const { id, activity, state, spot, stool, meal, cooked, seated, needs } = resident;
          // Ninguém dá um salto, nem ao se sentar
          expect(Math.hypot(resident.x - was.x, resident.depth - was.depth)).toBeLessThan(21);
          if (was.activity === 'cook' && activity !== 'cook') {
            cooks++;
            expect(activity).not.toBe('eat');
          }
          if (activity === 'eat' && (was.activity !== 'eat' || !steps.has(id))) steps.set(id, []);
          const eating = activity === 'eat' && state === 'doing' && stool !== null;
          if (eating) expect([seated, meal !== null, cooked]).toEqual([1, true, true]);
          // Só mata a fome quem come
          if (needs.food > was.food) expect(eating || (was.stool !== null && was.state === 'doing')).toBe(true);
          const step = activity === 'eat' && state === 'doing' && spot;
          const taken = steps.get(id);
          if (step && taken && taken.at(-1) !== step) taken.push(step);
          if (activity !== 'eat' && was.activity === 'eat') {
            expect([taken![0], taken!.length, meal]).toEqual(['buffet', 2, null]);
            expect(['stoolFront', 'stoolBack']).toContain(taken![1]);
            meals++;
          }
        });
        const seats = world.residents.flatMap(({ stool, tableAt }) => (stool ? [`${stool} ${tableAt}`] : []));
        expect(seats.length).toBeLessThanOrEqual(modules * 2);
        expect(new Set(seats).size).toBe(seats.length);
        if (world.residents.filter(({ stool, state }) => stool && state === 'doing').length > modules) together++;
      }
      expect(meals).toBeGreaterThan(20);
      expect(cooks).toBeGreaterThan(3);
      // Mais da metade das cadeiras ocupadas ao mesmo tempo: na sala grande, isso é mais raro
      expect(together).toBeGreaterThan(20);
    },
  );

  it('quem o jogador chama no meio da refeição se levanta e contorna a mesa antes de sair', () => {
    const world = new World(57, new Layout(readPlan(['ic|i'])));
    for (let i = 0; i < 6; i++) world.add(someone);
    const eater = () => world.residents.find(({ stool, state }) => stool && state === 'doing');
    for (let i = 0; i < 9000 && !eater(); i++) world.step();
    const resident = eater()!;
    const start = resident.depth;
    expect(world.send(resident.id, 100, 0)).toBe(true);
    expect(resident.meal).toBeNull();
    world.step();
    expect([resident.depth, resident.seated < 1]).toEqual([start, true]);
    for (let i = 0; i < 200 && resident.stool; i++) world.step();
    expect([resident.stool, resident.seated, resident.tucked]).toEqual([null, 0, 0]);
  });

  it('na cozinha cheia, quem o jogador manda espera a vez e acaba servindo', () => {
    const world = new World(55, new Layout(readPlan(['ic|i'])));
    const kitchen = world.layout.rooms.find(({ activity }) => activity === 'cook')!;
    const residents = Array.from({ length: 6 }, () => world.add(someone)!);
    for (const { id } of residents) world.send(id, kitchen.left + kitchen.width / 2, 0);
    const served = new Set<number>();
    for (let i = 0; i < 4000 && served.size < residents.length; i++) {
      world.step();
      for (const { id, spot, state } of residents) if (spot === 'buffet' && state === 'doing') served.add(id);
    }
    expect(served.size).toBe(residents.length);
  });
});
