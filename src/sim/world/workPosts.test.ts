import { describe, expect, it } from 'vitest';
import { Layout } from '../aquarium/layout.ts';
import { readPlan } from '../aquarium/readPlan.ts';
import type { AttributeId, Attributes } from '../residents/attributes.ts';
import type { Resident } from '../types.ts';
import { run, someone } from './testHelpers.ts';
import { World } from './World.ts';

const ROOMS = [
  { activity: 'generate', letter: 'g', skill: 'vigor', posts: ['wheel', 'wheel'] },
  { activity: 'water', letter: 'w', skill: 'observation', posts: ['valve', 'filter'] },
] as const;

/** Um Red com tantos pontos na habilidade e tantos no total. Só depois de criado, porque ainda não se sobe de nível. */
function withPoints(world: World, skill: AttributeId, points: number, total: number): Resident {
  const resident = world.add(someone)!;
  const none: Attributes = { vigor: 0, agility: 0, charm: 0, observation: 0, reasoning: 0, stamina: 0, luck: total - points };
  resident.attributes = { ...none, [skill]: points };
  return resident;
}

describe.each(ROOMS)('postos de trabalho: $activity', ({ activity, letter, skill, posts }) => {
  /** Um aquário com uma sala destas no andar de cima, e quem o jogador manda para ela. */
  function workRoom(modules: 1 | 2 | 3, seed = 81) {
    const world = new World(seed, new Layout(readPlan([`i|${letter.repeat(modules)}|i`, 'i|wc'])));
    const room = world.layout.rooms.find((one) => one.activity === activity && one.floor === 0)!;
    const middle = room.left + room.width / 2;
    return {
      world,
      room,
      add: (points: number, total: number) => withPoints(world, skill, points, total),
      send: ({ id }: Resident) => expect(world.send(id, middle, room.floor)).toBe(true),
      works: (one: Resident) => (
        one.activity === activity && one.spot !== null && world.layout.roomAt(one.targetX, one.targetFloor) === room
      ),
    };
  }

  it.each([1, 2, 3] as const)('com %i módulo(s), ocupam os postos livres da esquerda para a direita', (modules) => {
    const { world, room, send } = workRoom(modules);
    const residents = Array.from({ length: modules * 2 }, () => world.add(someone)!);
    residents.forEach(send);
    // Na água: 1º registro, 1º filtro, 2º registro, 2º filtro...
    expect(residents.map(({ spot }) => spot)).toEqual(Array.from({ length: modules }, () => posts).flat());
    const places = residents.map(({ targetX }) => targetX);
    expect(places).toEqual([...new Set(places)].sort((a, b) => a - b));
    run(world, 1500);
    residents.forEach((resident, i) => {
      expect(resident).toMatchObject({ state: 'doing', activity, x: places[i], floor: room.floor });
      expect(resident.depth).toBe(resident.targetDepth);
      // Só na roda se corre sem sair do lugar
      expect(resident.walked > resident.previousWalked).toBe(activity === 'generate');
    });
  });

  it('fica no posto até o jogador o mandar para outro lugar, e a vaga dele é a próxima a ser ocupada', () => {
    const { world, send, works } = workRoom(2);
    const residents = [1, 2, 3, 4].map(() => world.add(someone)!);
    residents.forEach(send);
    run(world, 6000);
    expect(residents.every(works)).toBe(true);
    const second = residents[1]!;
    const { targetX, spot } = second;
    // Largá-lo de novo na mesma sala não o faz trocar de posto
    send(second);
    expect(second).toMatchObject({ targetX, spot, state: 'doing' });
    const idle = world.layout.rooms[0]!;
    world.send(second.id, idle.left + idle.width / 2, idle.floor);
    const next = world.add(someone)!;
    send(next);
    expect(next).toMatchObject({ targetX, spot });
  });

  it('com todos ocupados, sai o que tem menos da habilidade, mesmo com mais pontos no total, e o novo fica com o posto dele', () => {
    const { world, add, send, works } = workRoom(2);
    const inside = ([[5, 8], [2, 30], [3, 8], [4, 8]] as const).map(([points, total]) => add(points, total));
    inside.forEach(send);
    run(world, 1500);
    const { x, depth, spot } = inside[1]!;
    // A habilidade de quem chega não conta: a ordem do jogador vale sempre
    const newcomer = add(0, 0);
    send(newcomer);
    expect(inside.map(works)).toEqual([true, false, true, true]);
    expect(newcomer).toMatchObject({ activity, spot, targetX: x });
    // Quem saiu volta a ficar à toa
    expect(['toilet', 'drink', 'eat', 'idle']).toContain(inside[1]!.activity);
    run(world, 1500);
    expect(newcomer).toMatchObject({ state: 'doing', x, depth });
  });

  it('empatados na habilidade, sai o de menos pontos no total', () => {
    const { add, send, works } = workRoom(2);
    const inside = ([[2, 9], [2, 12], [2, 7], [3, 3]] as const).map(([points, total]) => add(points, total));
    inside.forEach(send);
    send(add(2, 8));
    expect(inside.map(works)).toEqual([true, true, false, true]);
  });

  it('empatados também nos pontos, sai um deles, por sorteio', () => {
    const left = new Set<number>();
    for (let seed = 1; seed <= 40; seed++) {
      const { add, send, works } = workRoom(2, seed);
      const inside = ([[2, 8], [2, 9], [2, 8], [3, 8]] as const).map(([points, total]) => add(points, total));
      inside.forEach(send);
      send(add(2, 8));
      expect(inside.filter(works)).toHaveLength(3);
      left.add(inside.findIndex((one) => !works(one)));
    }
    expect([...left].sort()).toEqual([0, 2]);
  });

  it('mandando um atrás do outro, nunca há dois no mesmo posto, e quem dá a vez no caminho não dá salto', () => {
    const { world, add, send, works } = workRoom(1);
    const residents = Array.from({ length: 12 }, (_, i) => add(i % 4, 8));
    for (let i = 0; i < 4000; i++) {
      if (i % 25 === 0) send(residents[(i / 25) % 12]!);
      const before = residents.map(({ x, depth, floor }) => ({ x, depth, floor }));
      world.step();
      const taken = residents.filter(works).map(({ targetX }) => targetX);
      expect(taken.length).toBeLessThanOrEqual(2);
      expect(new Set(taken).size).toBe(taken.length);
      residents.forEach(({ x, depth, floor }, at) => {
        const was = before[at]!;
        expect(Math.hypot(x - was.x, depth - was.depth)).toBeLessThan(21);
        expect(Math.abs(floor - was.floor)).toBeLessThan(0.1);
      });
    }
  });
});

it('quem está no bebedouro ou no banheiro da sala de água não ocupa posto, nem é quem dá a vez', () => {
  const world = new World(82, new Layout(readPlan(['iw|i'])));
  const water = world.layout.rooms.find(({ activity }) => activity === 'water')!;
  const send = ({ id }: Resident) => world.send(id, water.left + water.width / 2, 0);
  const workers = [withPoints(world, 'observation', 3, 8), withPoints(world, 'observation', 4, 8)];
  workers.forEach(send);
  // Com menos Observação que todos, mas só de passagem
  const visitor = withPoints(world, 'observation', 0, 0);
  for (let i = 0; i < 5000 && !(visitor.spot && visitor.state === 'doing'); i++) world.step();
  const { spot } = visitor;
  expect(['fountain', 'toilet']).toContain(spot);
  send(withPoints(world, 'observation', 1, 1));
  expect(visitor.spot).toBe(spot);
  expect(workers.map(({ activity }) => activity === 'water')).toEqual([false, true]);
});
