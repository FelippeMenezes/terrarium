import { describe, expect, it } from 'vitest';
import { Layout } from '../aquarium/layout.ts';
import { MODULE_WIDTH } from '../aquarium/map.ts';
import { readPlan } from '../aquarium/readPlan.ts';
import { DINER } from '../furniture/index.ts';
import { sendToWork, someone } from './testHelpers.ts';
import { World } from './World.ts';

describe('comer', () => {
  it.each([['ic|i', 1], ['icc|i', 2], ['iccc|i', 3]] as const)(
    'quem vai comer pega a comida no buffet, senta-se, come e segue; no máximo dois por mesa, e nunca quem acabou de cozinhar (%s)',
    (plan, modules) => {
      const world = new World(55, new Layout(readPlan([plan, 'i|i'])));
      for (let i = 0; i < 6 + modules * 8; i++) world.add(someone);
      let [meals, together, cooks] = [0, 0, 0];
      const steps = new Map<number, string[]>();
      const tables = new Map<number, number>();
      for (let i = 0; i < 20000; i++) {
        const before = world.residents.map((resident) => ({ ...resident }));
        if (i % 200 === 0) sendToWork(world, i, 'cook');
        world.step();
        world.residents.forEach((resident, at) => {
          const was = before[at]!;
          const { id, activity, state, spot, stool, meal, cooked, seated } = resident;
          // Ninguém dá um salto, nem ao se sentar
          expect(Math.hypot(resident.x - was.x, resident.depth - was.depth)).toBeLessThan(21);
          if (was.activity === 'cook' && activity !== 'cook') {
            cooks++;
            expect(activity).not.toBe('eat');
          }
          if (activity === 'eat' && (was.activity !== 'eat' || !steps.has(id))) steps.set(id, []);
          const eating = activity === 'eat' && state === 'doing' && stool !== null;
          if (eating) expect([seated, meal !== null, cooked]).toEqual([1, true, true]);
          if (activity === 'eat' && spot === 'buffetSide') tables.set(id, resident.tableAt);
          // Com a comida na mão, vai direto à cadeira do mesmo módulo: nunca volta à frente da sala (regra do dono)
          if (activity === 'eat' && meal) {
            expect(resident.depth).toBeGreaterThan(DINER.table.depth - DINER.stool.apart);
            expect(resident.tableAt).toBe(tables.get(id));
            expect(Math.abs(resident.x - resident.tableAt)).toBeLessThan(MODULE_WIDTH / 2);
          }
          const step = activity === 'eat' && state === 'doing' && spot;
          const taken = steps.get(id);
          if (step && taken && taken.at(-1) !== step) taken.push(step);
          if (activity !== 'eat' && was.activity === 'eat') {
            expect([taken![0], taken!.length, meal]).toEqual(['buffetSide', 2, null]);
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

  it('quem o jogador chama a caminho da cadeira volta por onde veio, sem saltos', () => {
    const world = new World(57, new Layout(readPlan(['ic|i'])));
    for (let i = 0; i < 6; i++) world.add(someone);
    const walker = () => world.residents.find(({ stool, served, tucked }) => stool && served && tucked > 25);
    for (let i = 0; i < 9000 && !walker(); i++) world.step();
    const resident = walker()!;
    expect(world.send(resident.id, 100, 0)).toBe(true);
    for (let i = 0; i < 300; i++) {
      const { x, depth } = resident;
      world.step();
      expect(Math.hypot(resident.x - x, resident.depth - depth)).toBeLessThan(21);
    }
    expect([resident.stool, resident.meal]).toEqual([null, null]);
  });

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
});
