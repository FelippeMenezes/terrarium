import { describe, expect, it } from 'vitest';
import { BUNK, CLOSET } from './furniture';
import { Layout, readPlan } from './layout';
import { BACK_WALL, DOOR_DEPTH, FLOORS, WALL_WIDTH, WORLD_WIDTH } from './map';
import type { NewResident, Resident } from './types';
import { PAJAMAS } from './wardrobe';
import { MAX_RESIDENTS, NEED_OF, World } from './World';

const someone: NewResident = {
  name: 'Teste',
  personality: 'lazy',
  look: {
    gender: 'female', build: 'slim', skin: '#fff', hair: '#000', hairStyle: 'short',
    outfit: {
      top: { item: 'tee-basic', color: '#f00' }, bottom: { item: 'pants', color: '#00f' },
      shoes: { item: 'flats', color: '#000' },
    },
  },
};

function run(world: World, steps: number) {
  for (let i = 0; i < steps; i++) world.step();
}

describe('World', () => {
  it('não aceita um Red com roupa que não serve nele', () => {
    const { look } = someone;
    expect(() => new World(1).add({ ...someone, look: { ...look, gender: 'male' } })).toThrow('não serve');
  });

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
    while (resident.state !== 'doing' || resident.changing) world.step();

    expect(world.layout.roomAt(resident.x, resident.floor)?.activity).toBe(resident.activity);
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
        expect(world.layout.elevatorAt(x, Math.round(floor))?.x).toBe(x);
      }
    }
    expect(rides).toBeGreaterThan(0);
  });

  it('caminha para o fundo sem atravessar móveis, e usa o elevador na linha da porta', () => {
    const world = new World(9);
    for (let i = 0; i < 40; i++) world.add(someone);
    let deepest = 0;
    for (let i = 0; i < 3000; i++) {
      world.step();
      for (const { x, floor, previousFloor, depth } of world.residents) {
        if (floor !== previousFloor) {
          expect(depth).toBe(DOOR_DEPTH);
          continue;
        }
        const [nearest, limit] = world.layout.depthRange(x, floor);
        expect(depth).toBeGreaterThanOrEqual(nearest);
        expect(depth).toBeLessThanOrEqual(limit);
        deepest = Math.max(deepest, depth);
      }
    }
    expect(deepest).toBeGreaterThanOrEqual(BUNK.standing);
  });

  it('só atravessa as paredes laterais pela porta', () => {
    const world = new World(13);
    for (let i = 0; i < 40; i++) world.add(someone);
    let crossings = 0;
    for (let i = 0; i < 3000; i++) {
      world.step();
      for (const { x, previousX, floor, depth } of world.residents) {
        const inWall = world.layout.rooms.some((room) => room.floor === floor
          && [room.left, room.left + room.width - WALL_WIDTH].some((from) => x >= from && x <= from + WALL_WIDTH));
        if (!inWall || x === previousX) continue;
        crossings++;
        expect(depth).toBe(DOOR_DEPTH);
      }
    }
    expect(crossings).toBeGreaterThan(0);
  });

  it('cada cama e cada closet têm no máximo um dono, e só se caminha depois de descer dela', () => {
    const world = new World(11);
    for (let i = 0; i < MAX_RESIDENTS; i++) world.add(someone);
    let sleepers = 0;
    for (let i = 0; i < 2000; i++) {
      world.step();
      const beds = new Set<string>();
      for (const resident of world.residents) {
        const { x, previousX, floor, previousFloor, inBed, climbed, spot, targetX, targetFloor } = resident;
        if (inBed > 0 || climbed > 0) {
          expect([x, floor]).toEqual([previousX, previousFloor]);
        }
        if (inBed === 1) sleepers++;
        if (!spot) continue;
        const place = `${targetFloor}/${targetX}`;
        expect(beds.has(place)).toBe(false);
        beds.add(place);
      }
    }
    expect(sleepers).toBeGreaterThan(0);
  });

  it('na cama de cima, só se deita depois de subir a escada, e só se desce dela de pé', () => {
    const world = new World(17);
    for (let i = 0; i < 40; i++) world.add(someone);
    const slept = { lower: 0, upper: 0 };
    const positions = new Set<boolean>();
    for (let i = 0; i < 3000; i++) {
      world.step();
      for (const { state, activity, spot, inBed, climbed, previousClimbed, onSide } of world.residents) {
        // Subindo ou descendo, ninguém está deitado.
        if (climbed !== previousClimbed) expect(inBed).toBe(0);
        if (state !== 'doing' || activity !== 'sleep' || !spot || spot === 'closet') continue;
        expect([inBed, climbed]).toEqual([1, spot === 'upper' ? 1 : 0]);
        slept[spot]++;
        positions.add(onSide);
      }
    }
    expect(slept.lower).toBeGreaterThan(0);
    expect(slept.upper).toBeGreaterThan(0);
    expect(positions.size).toBe(2);
  });

  it('ao acordar, metade sai correndo; e quem dorme deixa de correr', () => {
    const world = new World(23);
    for (let i = 0; i < 100; i++) world.add(someone);
    const isAsleep = ({ state, activity, spot }: Resident) => state === 'doing' && activity === 'sleep' && spot !== 'closet';
    const before = new Map<number, { asleep: boolean; running: boolean }>();
    let [woke, ran] = [0, 0];
    for (let i = 0; i < 4000; i++) {
      for (const resident of world.residents) before.set(resident.id, { asleep: isAsleep(resident), running: resident.running });
      world.step();
      for (const resident of world.residents) {
        const { asleep, running } = before.get(resident.id)!;
        if (isAsleep(resident)) expect(resident.running).toBe(false);
        else if (asleep) {
          woke++;
          if (resident.running) ran++;
        // Só o sono muda a decisão: nem o closet, nem o elevador.
        } else expect(resident.running).toBe(running);
      }
    }
    expect(woke).toBeGreaterThan(500);
    expect(ran / woke).toBeGreaterThan(0.45);
    expect(ran / woke).toBeLessThan(0.55);
  });

  it('quem corre cobre mais que o dobro da distância de quem anda', () => {
    const world = new World(29);
    for (let i = 0; i < 40; i++) world.add(someone);
    const fastest = { walking: 0, running: 0 };
    for (let i = 0; i < 2000; i++) {
      world.step();
      for (const { running, walked, previousWalked } of world.residents) {
        const key = running ? 'running' : 'walking';
        fastest[key] = Math.max(fastest[key], walked - previousWalked);
      }
    }
    expect(fastest.running).toBeGreaterThan(fastest.walking * 2);
  });

  it('só dorme de pijama, e só sai do quarto com outra roupa', () => {
    const world = new World(31);
    for (let i = 0; i < 100; i++) world.add(someone);
    const before = new Map<number, { look: Resident['look']; day: Resident['dayOutfit'] }>();
    const changes = { nightwear: 0, daywear: 0 };
    for (let i = 0; i < 4000; i++) {
      for (const { id, look, dayOutfit } of world.residents) before.set(id, { look, day: dayOutfit });
      world.step();
      for (const { id, look, dayOutfit, state, changing, activity, depth, floor, previousFloor } of world.residents) {
        const inPajamas = look.outfit === PAJAMAS;
        if (state === 'doing' && activity === 'sleep' && !changing) expect(inPajamas).toBe(true);
        // De pijama não se pega o elevador.
        if (floor !== previousFloor) expect(inPajamas).toBe(false);
        const { look: old, day } = before.get(id)!;
        if (look === old) continue;
        // A troca acontece lá dentro, longe dos olhos.
        expect(depth).toBe(CLOSET.inside);
        changes[inPajamas ? 'nightwear' : 'daywear']++;
        if (!inPajamas) {
          expect(look.outfit).toBe(dayOutfit);
          expect(look.outfit.top.item).not.toBe(day.top.item);
        }
      }
    }
    expect(changes.nightwear).toBeGreaterThan(200);
    expect(changes.daywear).toBeGreaterThan(200);
  });

  it('com o quarto lotado, a fila do banheiro anda, um de cada vez', () => {
    // Um quarto só: 15 Reds para um banheiro e 4 camas.
    const world = new World(37, new Layout(readPlan(['s|'])));
    for (let i = 0; i < 15; i++) world.add(someone);
    const visits = new Map<number, number>();
    let longest = 0;
    let queued = 0;
    for (let i = 0; i < 12000; i++) {
      world.step();
      expect(world.residents.filter(({ depth }) => depth > BACK_WALL).length).toBeLessThanOrEqual(1);
      for (const { id, look, waited, state } of world.residents) {
        if (state === 'waiting') queued++;
        longest = Math.max(longest, waited);
        if (look.outfit === PAJAMAS) visits.set(id, (visits.get(id) ?? 0) + 1);
      }
    }
    expect(queued).toBeGreaterThan(0);
    expect(visits.size).toBe(15);
    // Ninguém é esquecido: no pior caso, espera todos os outros passarem.
    expect(longest).toBeLessThan(15 * 15);
  });

  it('entra no banheiro andando para o fundo, não dorme lá e sai pelo mesmo lugar', () => {
    const world = new World(19);
    for (let i = 0; i < 40; i++) world.add(someone);
    let visits = 0;
    let exits = 0;
    for (let i = 0; i < 4000; i++) {
      world.step();
      for (const { spot, state, depth, previousDepth, x, previousX, inBed } of world.residents) {
        if (spot === 'closet' && state === 'doing') {
          visits++;
          expect([depth, inBed]).toEqual([CLOSET.inside, 0]);
        }
        // Atrás da parede, só se anda em linha reta, para dentro ou para fora.
        if (previousDepth > BACK_WALL) expect(x).toBe(previousX);
        if (previousDepth > BACK_WALL && depth <= BACK_WALL) exits++;
      }
    }
    expect(visits).toBeGreaterThan(0);
    expect(exits).toBeGreaterThan(0);
  });

  it('troca de elevador quando um só não chega ao destino', () => {
    // O primeiro elevador só vai do andar 0 ao 1, e o segundo, do 1 ao 2.
    const layout = new Layout(readPlan(['s|', 'p|s|', '....e|']));
    const world = new World(2, layout);
    for (let i = 0; i < 10; i++) world.add(someone);
    const visited = new Set<number>();
    for (let i = 0; i < 6000; i++) {
      world.step();
      for (const { state, floor } of world.residents) if (state === 'doing') visited.add(floor);
    }
    expect([...visited].sort()).toEqual([0, 1, 2]);
  });

  it('recusa Reds quando o aquário está cheio', () => {
    const world = new World(1);
    for (let i = 0; i < MAX_RESIDENTS; i++) expect(world.add(someone)).not.toBeNull();
    expect(world.add(someone)).toBeNull();
  });
});
