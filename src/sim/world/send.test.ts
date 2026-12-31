import { describe, expect, it } from 'vitest';
import { Layout, type Room } from '../aquarium/layout.ts';
import { FLOORS } from '../aquarium/map.ts';
import { readPlan } from '../aquarium/readPlan.ts';
import { WHEEL_DEPTH } from '../furniture/index.ts';
import { CHANGE } from '../residents/changing.ts';
import { PAJAMAS } from '../residents/wardrobe.ts';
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
    resident.state === 'doing' && !resident.changing && world.layout.roomAt(resident.x, resident.floor) === room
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

  it('na sala das rodas, corre em uma livre; se não houver, espera em pé', () => {
    const world = new World(9, new Layout(readPlan(['i|g'])));
    const room = world.layout.rooms[1]!;
    const residents = [1, 2, 3].map(() => world.add(someone)!);
    for (const resident of residents) send(world, resident, room);
    expect(residents.map(({ spot }) => spot).sort()).toEqual([null, 'wheel', 'wheel'].sort());
    for (const resident of residents) until(world, resident, () => resident.state === 'doing');
    const standing = residents.find(({ spot }) => !spot)!;
    expect(standing.activity).toBe('idle');
    expect(standing.depth).toBeLessThan(WHEEL_DEPTH);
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

  it('de pijama, passa antes pelo armário, e só então vai', () => {
    const world = new World(7, new Layout(readPlan(['s|i'])));
    const [bedroom, idle] = world.layout.rooms as [Room, Room];
    const resident = world.add(someone)!;
    const moments: [string, () => boolean][] = [
      ['dormindo', () => resident.inBed === 1 && resident.state === 'doing'],
      ['deitando', () => resident.inBed > 0.4 && resident.inBed < 0.6 && !resident.leavingBed],
      ['subindo a escada', () => resident.climbed > 0.4 && resident.climbed < 0.6 && !resident.leavingBed],
    ];
    for (const [, reached] of moments) {
      send(world, resident, bedroom);
      // Nem sempre lhe cabe a cama de cima: tenta de novo até acontecer.
      for (let i = 0; i < 40000 && !reached(); i++) world.step();
      expect(reached()).toBe(true);
      expect(send(world, resident, idle)).toBe(true);
      until(world, resident, () => {
        if (world.layout.roomAt(resident.x, resident.floor) !== bedroom) expect(resident.look.outfit).not.toBe(PAJAMAS);
        return arrived(world, resident, idle)();
      });
      expect(resident.sentTo).toBeNull();
      expect([resident.inBed, resident.climbed]).toEqual([0, 0]);
    }
  });

  it('chamado de volta ao quarto enquanto ia se vestir, volta para a cama', () => {
    const world = new World(7, new Layout(readPlan(['s|i'])));
    const [bedroom, idle] = world.layout.rooms as [Room, Room];
    const resident = world.add(someone)!;
    send(world, resident, bedroom);
    until(world, resident, () => resident.inBed === 1);
    send(world, resident, idle);
    until(world, resident, () => resident.changing === 'daywear' && resident.inBed === 0);
    expect(send(world, resident, bedroom)).toBe(true);
    expect(resident.changing).toBeNull();
    until(world, resident, () => resident.inBed === 1);
    expect(resident.look.outfit).toBe(PAJAMAS);
  });

  it('obedece no meio da troca de roupa e na fila do armário', () => {
    for (const seed of [1, 2, 3]) {
      const world = new World(seed, new Layout(readPlan(['s|i'])));
      const [bedroom, idle] = world.layout.rooms as [Room, Room];
      const all = Array.from({ length: 3 }, () => world.add(someone)!);
      for (const resident of all) send(world, resident, bedroom);
      const waits = () => all.find(({ state }) => state === 'waiting');
      const inside = () =>
        all.find(({ spot, state, elapsed }) => spot === 'closet' && state === 'doing' && elapsed > CHANGE.jump.from);
      for (const find of [waits, inside]) {
        for (let i = 0; i < 20000 && !find(); i++) {
          world.step();
          if (i % 50 === 0) for (const resident of all) if (!resident.sentTo) send(world, resident, bedroom);
        }
        const resident = find()!;
        expect(resident).toBeDefined();
        expect(send(world, resident, idle)).toBe(true);
        until(world, resident, arrived(world, resident, idle));
      }
    }
  });

  it('com o quarto lotado, ninguém fica preso nem divide a cama', () => {
    const world = new World(4, new Layout(readPlan(['s|i'])));
    const [bedroom] = world.layout.rooms as [Room];
    const all = Array.from({ length: 12 }, () => world.add(someone)!);
    const slept = new Set<number>();
    for (const resident of all) expect(send(world, resident, bedroom)).toBe(true);
    for (let i = 0; i < 12000; i++) {
      world.step();
      const beds = all
        .filter(({ spot, inBed }) => inBed > 0 && spot)
        .map(({ spot, x }) => `${JSON.stringify(spot)} ${Math.round(x)}`);
      expect(new Set(beds).size).toBe(beds.length);
      for (const { id, inBed } of all) if (inBed === 1) slept.add(id);
    }
    expect(slept.size).toBe(all.length);
  });

  it('largar na sala em que ele já está não interrompe nada', () => {
    const world = new World(7, new Layout(readPlan(['s|i'])));
    const resident = world.add(someone)!;
    const bedroom = world.layout.rooms[0]!;
    send(world, resident, bedroom);
    until(world, resident, () => resident.inBed === 1 && resident.state === 'doing');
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
