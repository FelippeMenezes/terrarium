import { describe, expect, it } from 'vitest';
import { Layout } from '../aquarium/layout.ts';
import { readPlan } from '../aquarium/readPlan.ts';
import { KITCHEN_POSTS } from '../furniture/index.ts';
import type { Resident } from '../types.ts';
import { run, someone } from './testHelpers.ts';
import { World } from './World.ts';

type Modules = 1 | 2 | 3;

/** Uma cozinha deste tamanho e quem o jogador manda para ela. */
function kitchen(modules: Modules, seed = 91) {
  const world = new World(seed, new Layout(readPlan([`i${'c'.repeat(modules)}|i`])));
  const room = world.layout.rooms.find(({ activity }) => activity === 'cook')!;
  const middles = world.layout.modulesOf(room);
  return {
    world,
    room,
    middles,
    send: ({ id }: Resident) => expect(world.send(id, room.left + room.width / 2, room.floor)).toBe(true),
    /** Com ritmos bem diferentes: descansados e exaustos, andando e correndo. */
    add: (i: number) => {
      const resident = world.add(someone, [100, 10, 50, 10][i % 4])!;
      resident.running = i % 3 === 0;
      return resident;
    },
  };
}

/** Parado sem fazer nada: à espera de um lugar, ou com a comida pronta e sem onde pôr. */
const isWaiting = ({ state, spot, remaining, elapsed }: Resident) => state === 'doing' && (!spot || (elapsed > 0 && remaining <= 0));

describe('cozinhar', () => {
  it.each([[1, 0], [1, 10], [2, 0], [2, 10], [3, 0], [3, 10]] as const)(
    'com %i módulo(s) e %i Reds à toa por perto: dois por módulo, em ciclo, em ações opostas, sem um esperar o outro',
    (modules, others) => {
      const { world, middles, send, add } = kitchen(modules);
      const cooks = Array.from({ length: modules * 2 }, (_, i) => add(i));
      cooks.forEach(send);
      for (let i = 0; i < others; i++) add(i);
      expect(cooks.map(({ kitchenAt }) => kitchenAt)).toEqual(middles.flatMap((middle) => [middle, middle]));
      // O tempo de todos chegarem e de cada dupla se acertar
      run(world, 1000);
      const next: Record<string, string> = { fridge: 'stove', stove: 'buffet', buffet: 'fridge' };
      const last = new Map<number, string>();
      const served = new Map<number, number>();
      for (let i = 0; i < 6000; i++) {
        world.step();
        cooks.forEach((cook, at) => {
          const { id, spot, state, meal, cooked, x, depth, kitchenAt } = cook;
          expect(isWaiting(cook)).toBe(false);
          expect(cook.activity).toBe('cook');
          expect(kitchenAt).toBe(middles[at >> 1]);
          // Nunca os dois na mesma etapa
          expect(spot).not.toBe(cooks[at ^ 1]!.spot);
          if (state !== 'doing') return;
          const post = KITCHEN_POSTS[spot as keyof typeof KITCHEN_POSTS];
          expect(x).toBeCloseTo(kitchenAt + post.x, 5);
          expect(depth).toBe(post.depth);
          if (spot === 'stove') expect(meal).not.toBeNull();
          if (spot === 'buffet') expect(cooked && meal !== null).toBe(true);
          if (last.get(id) === spot) return;
          if (last.has(id)) expect(spot).toBe(next[last.get(id)!]);
          last.set(id, spot!);
          if (spot === 'buffet') served.set(id, (served.get(id) ?? 0) + 1);
        });
      }
      for (const { id } of cooks) expect(served.get(id)).toBeGreaterThan(15);
    },
  );

  it('sozinho no módulo, repete o ciclo sem parar', () => {
    const { world, middles, send, add } = kitchen(3);
    const cook = add(0);
    send(cook);
    expect(cook.kitchenAt).toBe(middles[0]);
    run(world, 500);
    let served = 0;
    for (let i = 0; i < 6000; i++) {
      const { spot } = cook;
      world.step();
      expect(isWaiting(cook)).toBe(false);
      if (spot === 'buffet' && cook.spot === 'fridge') served++;
    }
    expect(served).toBeGreaterThan(15);
  });

  it('só vai para outro módulo quem encontra o primeiro com dois, e uma vaga aberta é a próxima a ser ocupada', () => {
    const { world, middles, send, add } = kitchen(2);
    const [first, second, third] = [add(0), add(1), add(2)] as const;
    [first, second, third].forEach(send);
    expect([first, second, third].map(({ kitchenAt }) => kitchenAt)).toEqual([middles[0], middles[0], middles[1]]);
    world.send(first.id, 100, 0);
    const fourth = add(3);
    send(fourth);
    expect(fourth.kitchenAt).toBe(middles[0]);
  });

  it('com a cozinha cheia, sai quem tem menos Agilidade; no empate, menos pontos; e o novo fica com o módulo dele', () => {
    const { world, middles, send, add } = kitchen(2);
    const withPoints = (agility: number, total: number) => {
      const resident = add(0);
      resident.attributes = { vigor: 0, agility, charm: 0, observation: 0, reasoning: 0, stamina: 0, luck: total - agility };
      return resident;
    };
    const cooks = [withPoints(3, 8), withPoints(2, 9), withPoints(2, 7), withPoints(4, 4)];
    cooks.forEach(send);
    run(world, 700);
    const newcomer = withPoints(0, 0);
    send(newcomer);
    expect(cooks.map(({ activity }) => activity === 'cook')).toEqual([true, true, false, true]);
    expect(newcomer).toMatchObject({ activity: 'cook', kitchenAt: middles[1] });
    expect(cooks[2]).toMatchObject({ meal: null, cooked: false });
    // Agora quem tem menos é o recém-chegado
    const another = withPoints(5, 5);
    send(another);
    expect([newcomer.activity === 'cook', another.kitchenAt]).toEqual([false, middles[1]]);
  });

  it('quem perde o parceiro segue cozinhando, e a dupla nova volta a se acertar', () => {
    const { world, send, add } = kitchen(1);
    const [stays, leaves] = [add(0), add(1)] as const;
    [stays, leaves].forEach(send);
    run(world, 1000);
    world.send(leaves.id, 100, 0);
    for (let i = 0; i < 1000; i++) { world.step(); expect(isWaiting(stays)).toBe(false); }
    const replacement = add(2);
    send(replacement);
    run(world, 600);
    for (let i = 0; i < 2000; i++) {
      world.step();
      expect([isWaiting(stays), isWaiting(replacement)]).toEqual([false, false]);
    }
  });
});
