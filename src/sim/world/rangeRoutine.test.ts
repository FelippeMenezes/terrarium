import { describe, expect, it } from 'vitest';
import { Layout } from '../aquarium/layout.ts';
import { readPlan } from '../aquarium/readPlan.ts';
import { RANGE_POSTS } from '../furniture/index.ts';
import { dislikes } from '../residents/mood.ts';
import type { Resident } from '../types.ts';
import { ROUND_SECONDS, STEP_SECONDS } from './settings.ts';
import { run, someone } from './testHelpers.ts';
import { World } from './World.ts';

function range() {
  const world = new World(11, new Layout(readPlan(['it|i'])));
  const room = world.layout.rooms.find(({ activity }) => activity === 'range')!;
  const middle = room.left + room.width / 2;
  return { world, room, middle, send: ({ id }: Resident) => world.send(id, middle, room.floor) };
}

describe('treinar tiro ao alvo', () => {
  it('cada um fica com uma raia, a da esquerda primeiro, e atira sem parar', () => {
    const { world, middle, send } = range();
    const [first, second] = [world.add(someone)!, world.add(someone)!];
    send(first);
    run(world, 600);
    send(second);
    run(world, 1200);
    for (const [one, spot] of [[first, 'rifle'], [second, 'bow']] as const) {
      expect([one.activity, one.state, one.spot]).toEqual(['range', 'doing', spot]);
      expect([one.x - middle, one.depth]).toEqual([RANGE_POSTS[spot].x, RANGE_POSTS[spot].depth]);
    }
  });

  it('com as duas raias ocupadas, alguém sai, e quem chega fica com a raia dele', () => {
    const { world, send } = range();
    const team = [world.add(someone)!, world.add(someone)!, world.add(someone)!];
    team.forEach((one) => { send(one); run(world, 600); });
    const shooting = team.filter(({ activity }) => activity === 'range');
    expect(shooting).toHaveLength(2);
    expect(shooting).toContain(team[2]);
    expect(new Set(shooting.map(({ spot }) => spot)).size).toBe(2);
  });

  it('na sala grande cabem seis, da esquerda para a direita, cada um na sua raia', () => {
    const world = new World(5, new Layout(readPlan(['iii|ttt'])));
    const room = world.layout.rooms.find(({ activity }) => activity === 'range')!;
    const team = Array.from({ length: 6 }, () => world.add(someone)!);
    for (const { id } of team) { world.send(id, room.left + room.width / 2, room.floor); run(world, 400); }
    run(world, 1200);
    expect(team.every(({ activity, state }) => activity === 'range' && state === 'doing')).toBe(true);
    const places = team.map(({ x }) => Math.round(x));
    expect(places).toEqual([...places].sort((a, b) => a - b));
    expect(new Set(places).size).toBe(6);
  });

  it('conta uma rodada a cada três tiros; por enquanto, a Observação não muda, e ninguém fica insatisfeito', () => {
    const { world, send } = range();
    const red = world.add(someone)!;
    const before = { ...red.attributes };
    send(red);
    while (red.state !== 'doing' || red.spot !== 'rifle') world.step();
    expect(red.rounds).toBe(0);
    run(world, (ROUND_SECONDS * 40 + 1) / STEP_SECONDS);
    expect(red.rounds).toBe(40);
    expect(red.attributes).toEqual(before);
    expect(dislikes(red)).toBe(false);
  });

  it('ninguém vai lá por conta própria', () => {
    const { world } = range();
    for (let i = 0; i < 6; i++) world.add(someone);
    for (let i = 0; i < 3000; i++) {
      world.step();
      expect(world.residents.some(({ activity }) => activity === 'range')).toBe(false);
    }
  });
});
