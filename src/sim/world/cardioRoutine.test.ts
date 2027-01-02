import { describe, expect, it } from 'vitest';
import { Layout } from '../aquarium/layout.ts';
import { readPlan } from '../aquarium/readPlan.ts';
import { CARDIO_POSTS } from '../furniture/index.ts';
import { dislikes } from '../residents/mood.ts';
import type { Resident } from '../types.ts';
import { CARDIO_SECONDS, STEP_SECONDS } from './settings.ts';
import { run, someone } from './testHelpers.ts';
import { World } from './World.ts';

function cardio(modules: 1 | 2 | 3) {
  const world = new World(11, new Layout(readPlan([`i${'k'.repeat(modules)}|i`])));
  const room = world.layout.rooms.find(({ activity }) => activity === 'cardio')!;
  return {
    world, middles: world.layout.modulesOf(room),
    send: ({ id }: Resident) => expect(world.send(id, room.left + room.width / 2, room.floor)).toBe(true),
  };
}

describe('treinar na sala de cardio', () => {
  it.each([1, 2, 3] as const)('com %i módulo(s), cada Red fica no mesmo aparelho, sem nunca se revezar', (modules) => {
    const { world, middles, send } = cardio(modules);
    const team = Array.from({ length: modules * 2 }, () => world.add(someone)!);
    for (const one of team) { send(one); run(world, 400); }
    run(world, 600);
    const places = middles.flatMap((middle) => (['treadmill', 'bike'] as const).map((spot) => (
      { spot, state: 'doing', activity: 'cardio', x: middle + CARDIO_POSTS[spot].x, depth: CARDIO_POSTS[spot].depth })));
    for (let i = 0; i < 4000; i++) {
      world.step();
      if (i % 50 === 0) team.forEach((one, at) => expect(one).toMatchObject(places[at]!));
    }
  });

  it('com a sala cheia, sai quem tem menos pontos, e quem chega fica com o aparelho dele; o outro não se mexe', () => {
    const { world, send } = cardio(1);
    const withPoints = (vigor: number) => Object.assign(world.add(someone)!, {
      attributes: { vigor, agility: 0, charm: 0, observation: 0, reasoning: 0, stamina: 0, luck: 0 },
    });
    const [runner, rider, late] = [withPoints(5), withPoints(2), withPoints(1)];
    for (const one of [runner, rider, late]) { send(one); run(world, 500); }
    expect([runner.spot, late.spot]).toEqual(['treadmill', 'bike']);
    expect(rider.activity).not.toBe('cardio');
  });

  it('o jogador o tira de lá, e a vaga é a próxima a ser ocupada', () => {
    const { world, send } = cardio(2);
    const [first, second, third] = [world.add(someone)!, world.add(someone)!, world.add(someone)!];
    for (const one of [first, second]) { send(one); run(world, 400); }
    expect(world.send(first.id, 100, 0)).toBe(true);
    run(world, 400);
    expect(first.activity).not.toBe('cardio');
    send(third);
    run(world, 400);
    expect([third.spot, third.x]).toEqual(['treadmill', expect.closeTo(second.x + CARDIO_POSTS.treadmill.x - CARDIO_POSTS.bike.x, 5)]);
  });

  it('conta as séries; por enquanto, a Estamina não muda (regra do dono, em training.ts), e ninguém fica insatisfeito', () => {
    const { world, send } = cardio(1);
    const red = world.add(someone)!;
    const before = { ...red.attributes };
    send(red);
    while (red.state !== 'doing' || red.spot !== 'treadmill') world.step();
    expect(red.cardioSets).toBe(0);
    const { walked } = red;
    run(world, (CARDIO_SECONDS * 40 + 1) / STEP_SECONDS);
    expect(red.cardioSets).toBe(40);
    expect(red.sets).toBe(0);
    expect(red.walked).toBeGreaterThan(walked);
    expect(red.attributes).toEqual(before);
    expect(dislikes(red)).toBe(false);
  });

  it('ninguém vai lá por conta própria', () => {
    const { world } = cardio(1);
    for (let i = 0; i < 6; i++) world.add(someone);
    for (let i = 0; i < 3000; i++) {
      world.step();
      expect(world.residents.some(({ activity }) => activity === 'cardio')).toBe(false);
    }
  });
});
