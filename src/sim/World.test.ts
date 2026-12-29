import { describe, expect, it } from 'vitest';
import { BUNK, CLOSET, spotsOf } from './furniture';
import { Layout, readPlan } from './layout';
import { BACK_WALL, DOOR_DEPTH, FLOORS, WALL_WIDTH, WORLD_WIDTH } from './map';
import { createRandom } from './random';
import { randomPlan } from './randomPlan';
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

/** Um aquário só de quartos, para camas e banheiros terem bastante movimento. */
const crowded = (seed: number) => new World(seed, new Layout(
  randomPlan(createRandom(seed)).map((piece) => (piece.kind === 'elevator' ? piece : { ...piece, kind: 'sleep', locked: false })),
));

function run(world: World, steps: number) {
  for (let i = 0; i < steps; i++) world.step();
}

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

  it('mantém necessidades e posições dentro dos limites', () => {
    const world = crowded(1);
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
    const world = crowded(3);
    const resident = world.add(someone)!;
    while (resident.state !== 'doing' || resident.changing) world.step();

    expect(world.layout.roomAt(resident.x, resident.floor)?.activity).toBe(resident.activity);
    const need = NEED_OF[resident.activity]!;
    resident.needs[need] = 20;
    run(world, 10);
    expect(resident.needs[need]).toBeGreaterThan(20);
  });

  it('só muda de andar dentro de um elevador', () => {
    const world = crowded(5);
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
    const world = crowded(9);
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
    const world = crowded(13);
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
    const world = crowded(11);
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
    const world = crowded(17);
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
    const world = crowded(23);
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
    const world = crowded(29);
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
    const world = crowded(31);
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
    const world = crowded(19);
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

  it('com poucos quartos, cada um só recebe quem tem cama, e o resto fica nas salas vazias', () => {
    const world = new World(41);
    for (let i = 0; i < 200; i++) world.add(someone);
    const bedrooms = world.layout.rooms.filter(({ activity }) => activity === 'sleep');
    const slept = new Set<number>();
    let [idle, longest] = [0, 0];
    for (let i = 0; i < 6000; i++) {
      world.step();
      for (const { id, state, activity, x, floor, inBed, waited } of world.residents) {
        if (inBed === 1) slept.add(id);
        longest = Math.max(longest, waited);
        if (state !== 'doing' || activity !== 'idle') continue;
        idle++;
        expect(world.layout.roomAt(x, floor)?.activity).toBe('idle');
      }
      if (i % 20) continue;
      for (const room of bedrooms) {
        const guests = world.residents.filter(({ targetX, targetFloor }) => world.layout.roomAt(targetX, targetFloor) === room);
        expect(guests.length).toBeLessThanOrEqual(spotsOf(room.modules).length - 1);
      }
    }
    expect(idle).toBeGreaterThan(0);
    // As camas rodam entre os Reds, e a fila do banheiro não cresce sem parar.
    expect(slept.size).toBeGreaterThan(30);
    expect(longest).toBeLessThan(180);
  });

  it('ficar à toa não recupera nenhuma necessidade', () => {
    const world = new World(43, new Layout(readPlan(['i|i'])));
    const resident = world.add(someone)!;
    while (resident.state !== 'doing') world.step();
    const before = { ...resident.needs };
    world.step();
    expect(resident.activity).toBe('idle');
    for (const need of ['food', 'energy', 'fun'] as const) expect(resident.needs[need]).toBeLessThan(before[need]);
  });

  it('ninguém nasce, entra nem passa em uma sala trancada', () => {
    const world = new World(47);
    for (let i = 0; i < 60; i++) world.add(someone);
    expect(world.layout.rooms.some(({ locked }) => locked)).toBe(true);
    for (let i = 0; i < 3000; i++) {
      world.step();
      for (const { x, floor, previousFloor } of world.residents) {
        // Dentro do elevador, passa pelos andares sem entrar em sala nenhuma
        if (floor === previousFloor && world.layout.roomAt(x, floor)?.locked) throw new Error(`Red em sala trancada, no passo ${i}`);
      }
    }
  });

  it('recusa Reds quando o aquário está cheio', () => {
    const world = crowded(1);
    for (let i = 0; i < MAX_RESIDENTS; i++) expect(world.add(someone)).not.toBeNull();
    expect(world.add(someone)).toBeNull();
  });
});
