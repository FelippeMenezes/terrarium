import { describe, expect, it } from 'vitest';
import { ELEVATORS, FLOORS, maxDepth, ROOM_WIDTH, ROOMS, WORLD_WIDTH } from './map';
import type { NewResident } from './types';
import { MAX_RESIDENTS, NEED_OF, World } from './World';

const someone: NewResident = {
  name: 'Teste',
  personality: 'lazy',
  look: { skin: '#fff', hair: '#000', hairStyle: 'short', shirt: '#f00' },
};

function run(world: World, steps: number) {
  for (let i = 0; i < steps; i++) world.step();
}

describe('World', () => {
  it('é repetível: a mesma semente gera a mesma história', () => {
    const [a, b] = [new World(7), new World(7)];
    for (const world of [a, b]) {
      for (let i = 0; i < 5; i++) world.add(someone);
      run(world, 2000);
    }
    expect(a.residents).toEqual(b.residents);
  });

  it('mantém necessidades e posições dentro dos limites', () => {
    const world = new World(1);
    for (let i = 0; i < 20; i++) world.add(someone);
    for (let i = 0; i < 5000; i++) {
      world.step();
      for (const { needs, x, floor } of world.residents) {
        for (const value of Object.values(needs)) {
          expect(value >= 0 && value <= 100).toBe(true);
        }
        expect(x >= 0 && x <= WORLD_WIDTH && floor >= 0 && floor <= FLOORS - 1).toBe(true);
      }
    }
  });

  it('só executa a atividade dentro da sala certa, e recupera a necessidade', () => {
    const world = new World(3);
    const resident = world.add(someone)!;
    while (resident.state === 'moving') world.step();

    const room = ROOMS.find(({ floor, left }) =>
      floor === resident.floor && resident.x >= left && resident.x <= left + ROOM_WIDTH);
    expect(room?.activity).toBe(resident.activity);
    const need = NEED_OF[resident.activity];
    resident.needs[need] = 20;
    run(world, 10);
    expect(resident.needs[need]).toBeGreaterThan(20);
  });

  it('só muda de andar dentro de um elevador', () => {
    const world = new World(5);
    for (let i = 0; i < 40; i++) world.add(someone);
    let rides = 0;
    for (let i = 0; i < 3000; i++) {
      world.step();
      for (const { floor, previousFloor, x } of world.residents) {
        if (floor === previousFloor) continue;
        rides++;
        expect(ELEVATORS).toContain(x);
      }
    }
    expect(rides).toBeGreaterThan(0);
  });

  it('caminha para o fundo sem atravessar móveis nem entrar fundo no elevador', () => {
    const world = new World(9);
    for (let i = 0; i < 40; i++) world.add(someone);
    let deepest = 0;
    for (let i = 0; i < 3000; i++) {
      world.step();
      for (const { x, floor, previousFloor, depth } of world.residents) {
        expect(depth).toBeGreaterThanOrEqual(0);
        if (floor !== previousFloor) expect(depth).toBe(0);
        else expect(depth).toBeLessThanOrEqual(maxDepth(x, floor));
        deepest = Math.max(deepest, depth);
      }
    }
    expect(deepest).toBeGreaterThan(120);
  });

  it('cada cama tem no máximo um dono, e só se caminha depois de descer dela', () => {
    const world = new World(11);
    for (let i = 0; i < MAX_RESIDENTS; i++) world.add(someone);
    let sleepers = 0;
    for (let i = 0; i < 2000; i++) {
      world.step();
      const beds = new Set<string>();
      for (const resident of world.residents) {
        const { x, previousX, floor, previousFloor, inBed, hasBed, targetX, targetFloor } = resident;
        if (inBed > 0) {
          expect([x, floor]).toEqual([previousX, previousFloor]);
        }
        if (inBed === 1) sleepers++;
        if (!hasBed) continue;
        const bed = `${targetFloor}/${targetX}`;
        expect(beds.has(bed)).toBe(false);
        beds.add(bed);
      }
    }
    expect(sleepers).toBeGreaterThan(0);
  });

  it('a mesa da cozinha limita a profundidade, e o elevador a zera', () => {
    const kitchen = ROOMS.find(({ activity }) => activity === 'eat')!;
    const middle = kitchen.left + ROOM_WIDTH / 2;
    expect(maxDepth(middle - 30, kitchen.floor)).toBeLessThan(100);
    expect(maxDepth(middle - 220, kitchen.floor)).toBeGreaterThan(120);
    for (const x of ELEVATORS) expect(maxDepth(x, kitchen.floor)).toBe(0);
  });

  it('recusa bonecos quando o aquário está cheio', () => {
    const world = new World(1);
    for (let i = 0; i < MAX_RESIDENTS; i++) expect(world.add(someone)).not.toBeNull();
    expect(world.add(someone)).toBeNull();
  });
});
