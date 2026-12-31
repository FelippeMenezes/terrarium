import { describe, expect, it } from 'vitest';
import { Layout, type Room } from '../aquarium/layout.ts';
import { FLOORS } from '../aquarium/map.ts';
import { readPlan } from '../aquarium/readPlan.ts';
import type { Resident } from '../types.ts';
import { someone } from './testHelpers.ts';
import { World } from './World.ts';

describe('quando o jogador manda um Red para uma sala', () => {
  const middle = ({ left, width, floor }: Room) => ({ x: left + width / 2, floor });
  const send = (world: World, { id }: Resident, room: Room) => world.send(id, middle(room).x, room.floor);
  /** Avança até valer a condição, conferindo a cada passo que ninguém dá um salto. */
  const until = (world: World, resident: Resident, done: () => boolean) => {
    for (let i = 0; i < 3000 && !done(); i++) {
      const before = { ...resident };
      world.step();
      expect(Math.abs(resident.x - before.x)).toBeLessThan(15);
      expect(Math.abs(resident.depth - before.depth)).toBeLessThan(15);
      expect(Math.abs(resident.floor - before.floor)).toBeLessThan(0.1);
    }
    expect(done()).toBe(true);
  };
  const arrived = (world: World, resident: Resident, room: Room) => () => (
    resident.state === 'doing' && world.layout.roomAt(resident.x, resident.floor) === room
  );

  it('ele larga o que está fazendo e vai para lá, a pé e de elevador', () => {
    const world = new World(3, new Layout(readPlan(['i|i', 'i|i', 'i|i'])));
    const resident = world.add(someone)!;
    until(world, resident, () => resident.state === 'doing');
    for (const room of world.layout.rooms) {
      expect(send(world, resident, room)).toBe(true);
      until(world, resident, arrived(world, resident, room));
      expect(resident.activity).toBe('idle');
    }
  });

  it('obedece mesmo no meio do elevador, para qualquer andar', () => {
    for (const target of [0, 1, 2, 3, 4, 5]) {
      const world = new World(5, new Layout(readPlan(['i|i', 'i|i', 'i|i'])));
      const resident = world.add(someone)!;
      until(world, resident, () => resident.floor % 1 > 0.3 && resident.floor % 1 < 0.7);
      const room = world.layout.rooms[target]!;
      expect(send(world, resident, room)).toBe(true);
      until(world, resident, arrived(world, resident, room));
    }
  });

  it('largar na sala em que ele já está não interrompe nada', () => {
    const world = new World(7, new Layout(readPlan(['s|i'])));
    const resident = world.add(someone)!;
    const bedroom = world.layout.rooms[0]!;
    send(world, resident, bedroom);
    until(world, resident, () => resident.state === 'doing');
    const before = { ...resident };
    expect(send(world, resident, bedroom)).toBe(true);
    expect(resident).toEqual(before);
  });

  it('recusa sala trancada, elevador, sala sem caminho e ponto fora do aquário', () => {
    const world = new World(9, new Layout(readPlan(['i|x', 'i|', 'i'])));
    const resident = world.add(someone)!;
    // Com esta semente, ele não nasce na sala isolada.
    expect(resident.floor).not.toBe(2);
    const before = { ...resident };
    const [open, locked] = world.layout.rooms as [Room, Room];
    const shaft = world.layout.elevators[0]!;
    const alone = world.layout.rooms.find(({ floor }) => floor === 2)!;
    expect(open.locked).toBe(false);
    for (const { x, floor } of [
      middle(locked),
      shaft,
      middle(alone),
      { x: -5, floor: 0 },
      { x: 100, floor: -1 },
      { x: 100, floor: FLOORS },
    ]) {
      expect(world.send(resident.id, x, floor)).toBe(false);
    }
    expect(resident).toEqual(before);
  });
});
