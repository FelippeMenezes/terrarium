import { describe, expect, it } from 'vitest';
import { Layout } from '../aquarium/layout.ts';
import { readPlan } from '../aquarium/readPlan.ts';
import { drinkSpotsOf, TOILET } from '../furniture/index.ts';
import { VISIT } from '../residents/toiletVisit.ts';
import { sendToWork, someone } from './testHelpers.ts';
import { World } from './World.ts';

describe('bebedouro e banheiro', () => {
  it('em cada bebedouro, bebe um Red por vez, e nunca quem acabou de tratar a água ou de beber', () => {
    const world = new World(61, new Layout(readPlan(['iw|ww', 'ii|i'])));
    for (let i = 0; i < 25; i++) world.add(someone);
    const drinkers = new Set<number>();
    let [finished, workers] = [0, 0];
    for (let i = 0; i < 20000; i++) {
      const before = world.residents.map(({ activity, state }) => ({ activity, state }));
      sendToWork(world, i, 'water');
      world.step();
      const here = world.residents.filter(({ activity }) => activity === 'drink');
      expect(new Set(here.map(({ targetX, targetFloor }) => `${targetFloor} ${targetX}`)).size).toBe(here.length);
      world.residents.forEach(({ id, activity, spot, state, x, floor, depth }, at) => {
        const was = before[at]!;
        if (was.activity === 'water' && activity !== 'water') workers++;
        if (was.activity === 'drink' && activity !== 'drink') finished++;
        if (activity !== 'drink') return;
        expect(spot).toBe('fountain');
        if (was.activity !== 'drink') expect(was.activity).not.toBe('water');
        if (state !== 'doing') {
          // Bebeu, sai: não recomeça
          expect(was.activity === 'drink' && was.state === 'doing').toBe(false);
          return;
        }
        drinkers.add(id);
        const room = world.layout.roomAt(x, floor)!;
        const place = drinkSpotsOf(room.activity, room.modules).find(
          (one) => Math.abs(room.left + room.width / 2 + one.x - x) < 0.001,
        );
        expect(place?.depth).toBe(depth);
      });
    }
    expect(drinkers.size).toBeGreaterThan(3);
    expect(finished).toBeGreaterThan(5);
    expect(workers).toBeGreaterThan(5);
  });

  it('quem o jogador manda para a sala de água enquanto bebe vai trabalhar', () => {
    const world = new World(61, new Layout(readPlan(['iw|i', 'i|i'])));
    for (let i = 0; i < 3; i++) world.add(someone);
    const drinker = () => world.residents.find(({ spot, state }) => spot === 'fountain' && state === 'doing');
    for (let i = 0; i < 40000 && !drinker(); i++) world.step();
    const resident = drinker()!;
    expect(world.send(resident.id, resident.x, resident.floor)).toBe(true);
    expect(resident.activity).not.toBe('drink');
    expect(resident.spot).not.toBe('fountain');
  });

  it('em cada banheiro, entra um Red por vez, vindo de qualquer atividade, fica sentado e sai pela porta', () => {
    const world = new World(62, new Layout(readPlan(['iwww|i', 'iiii|i'])));
    for (let i = 0; i < 25; i++) world.add(someone);
    const cameFrom = new Set<string>();
    const used = new Set<number>();
    let [visits, seated, baths] = [0, 0, 0];
    for (let i = 0; i < 20000; i++) {
      const before = world.residents.map(({ activity, depth, state }) => ({ activity, depth, state }));
      world.step();
      const taken = world.residents.filter(({ spot }) => spot === 'toilet').map(({ targetX }) => targetX);
      expect(new Set(taken).size).toBe(taken.length);
      taken.forEach((x) => used.add(x));
      world.residents.forEach(({ activity, spot, state, x, targetX, depth, elapsed }, at) => {
        const was = before[at]!;
        if (was.activity === 'toilet' && activity !== 'toilet') {
          visits++;
          expect(was.depth).toBe(TOILET.front);
        }
        if (activity !== 'toilet') return;
        expect(spot).toBe('toilet');
        if (was.activity !== 'toilet') cameFrom.add(was.activity);
        if (state !== 'doing') return;
        expect(x).toBe(targetX);
        // Ninguém é puxado: lá dentro, anda na velocidade de uma caminhada. Até a porta, pode ter vindo correndo
        if (was.state === 'doing') expect(Math.abs(depth - was.depth)).toBeLessThan(6.1);
        if (elapsed > VISIT.sit.to && elapsed < VISIT.rise.from) { seated++; expect(depth).toBe(TOILET.depth); }
        if (elapsed > VISIT.shower.from && elapsed < VISIT.shower.to) { baths++; expect(depth).toBe(TOILET.depth); }
      });
    }
    expect(visits).toBeGreaterThan(5);
    expect(seated).toBeGreaterThan(visits * 35);
    // Toda visita tem as duas coisas
    expect(baths).toBeGreaterThan(visits * 35);
    expect(cameFrom.size).toBeGreaterThan(1);
    // Todos os banheiros são usados
    expect(used.size).toBe(3);
  });
});
