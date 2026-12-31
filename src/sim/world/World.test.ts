import { describe, expect, it } from 'vitest';
import { Layout } from '../aquarium/layout.ts';
import { FLOORS, WORLD_WIDTH } from '../aquarium/map.ts';
import { readPlan } from '../aquarium/readPlan.ts';
import { TOILET } from '../furniture/index.ts';
import { FULL_ENERGY } from '../residents/mood.ts';
import { VISIT } from '../residents/toiletVisit.ts';
import { MAX_RESIDENTS } from './settings.ts';
import { crowded, run, sendToWork, someone } from './testHelpers.ts';
import { World } from './World.ts';

describe('World', () => {
  it('não aceita um Red com roupa que não serve nele', () => {
    const { look } = someone;
    expect(() => crowded(1).add({ ...someone, look: { ...look, gender: 'male' } })).toThrow('não serve');
  });

  it('é repetível: a mesma semente gera a mesma história', () => {
    const [a, b] = [crowded(7), crowded(7)];
    for (const world of [a, b]) {
      for (let i = 0; i < 5; i++) world.add(someone);
      run(world, 2000);
    }
    expect(a.residents).toEqual(b.residents);
  });

  it('mantém a posição dentro dos limites, e a energia, que ainda não muda, cheia', () => {
    const world = crowded(1);
    for (let i = 0; i < 20; i++) world.add(someone);
    for (let i = 0; i < 5000; i++) {
      world.step();
      for (const { energy, x, floor } of world.residents) {
        expect(energy).toBe(FULL_ENERGY);
        expect(x >= 0 && x <= WORLD_WIDTH && floor >= 0 && floor <= FLOORS - 1).toBe(true);
      }
    }
  });

  it('só executa a atividade dentro da sala certa', () => {
    const world = new World(3, new Layout(readPlan(['s|cc|ww', 'i|gg|v'])));
    for (let i = 0; i < 12; i++) world.add(someone);
    const places = new Set<string>();
    for (let i = 0; i < 6000; i++) {
      sendToWork(world, i, 'cook', 'water', 'generate');
      world.step();
      for (const { state, activity, x, floor } of world.residents) {
        if (state === 'doing') places.add(`${activity}: ${world.layout.roomAt(x, floor)?.activity}`);
      }
    }
    expect([...places].sort()).toEqual([
      'cook: cook', 'drink: water', 'eat: cook', 'generate: generate', 'idle: bedroom', 'idle: glass', 'idle: idle', 'toilet: water',
      'water: water',
    ]);
  });

  it.each([
    ['sentado', VISIT.sit.to, VISIT.rise.to - VISIT.rise.from + 0.2],
    ['no banho', VISIT.shower.from, 0],
  ])('quem o jogador chama no banheiro, %s, sai pela porta antes de obedecer, sem começar outra coisa', (_, since, rising) => {
    const world = new World(62, new Layout(readPlan(['iwww|i', 'iiii|i'])));
    for (let i = 0; i < 25; i++) world.add(someone);
    const sitting = () =>
      world.residents.find(
        ({ spot, state, elapsed }) =>
          spot === 'toilet' && state === 'doing' && elapsed > since && elapsed < since + 1.4,
      );
    for (let i = 0; i < 40000 && !sitting(); i++) world.step();
    const resident = sitting()!;
    const idle = world.layout.rooms.find(({ activity, floor }) => activity === 'idle' && floor === 1)!;
    expect(world.send(resident.id, idle.left + 1, idle.floor)).toBe(true);
    let steps = 0;
    for (; resident.spot === 'toilet'; steps++) {
      const { depth } = resident;
      world.step();
      expect(Math.abs(resident.depth - depth)).toBeLessThan(6.1);
    }
    expect(steps * 0.1).toBeLessThan(rising + VISIT.seconds - VISIT.bathe.to + 0.5);
    expect(resident.depth).toBe(TOILET.front);
    expect([resident.targetFloor, world.layout.roomAt(resident.targetX, 1)]).toEqual([1, idle]);
  });

  it('recusa Reds quando o aquário está cheio', () => {
    const world = crowded(1);
    for (let i = 0; i < MAX_RESIDENTS; i++) expect(world.add(someone)).not.toBeNull();
    expect(world.add(someone)).toBeNull();
  });
});
