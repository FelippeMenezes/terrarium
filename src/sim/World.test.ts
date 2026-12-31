import { describe, expect, it } from 'vitest';
import { CHANGE } from './changing';
import { BUNK, CLOSET, closetsOf, drinkSpotsOf, KITCHEN_POSTS, spotsOf, TOILET, WHEEL_DEPTH, wheelsOf, workSpotsOf } from './furniture';
import { Layout, readPlan, type Room } from './layout';
import { DOOR_DEPTH, FLOORS, WALL_WIDTH, WORLD_WIDTH } from './map';
import { createRandom } from './random';
import { randomPlan } from './randomPlan';
import type { NewResident, Resident } from './types';
import { PAJAMAS } from './wardrobe';
import { VISIT } from './toiletVisit';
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

/** Um aquário só de quartos, para camas e armários terem bastante movimento. */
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
        // Ao sair dela, já pode começar a virar: o vão tem 34 de cada lado
        expect(Math.abs(depth - DOOR_DEPTH)).toBeLessThanOrEqual(2);
      }
    }
    expect(crossings).toBeGreaterThan(0);
  });

  it('cada cama e cada armário têm no máximo um dono, e só se caminha depois de descer dela', () => {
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
        if (state !== 'doing' || activity !== 'sleep' || (spot !== 'lower' && spot !== 'upper')) continue;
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
        // Só o sono muda a decisão: nem o armário, nem o elevador.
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
    const before = new Map<number, Resident['look']>();
    /** A última roupa do dia que cada um vestiu. */
    const worn = new Map<number, Resident['dayOutfit']>();
    const changes = { nightwear: 0, daywear: 0 };
    for (let i = 0; i < 4000; i++) {
      for (const { id, look } of world.residents) before.set(id, look);
      world.step();
      for (const { id, look, dayOutfit, state, changing, activity, elapsed, spot, floor, previousFloor } of world.residents) {
        const inPajamas = look.outfit === PAJAMAS;
        if (state === 'doing' && activity === 'sleep' && !changing) expect(inPajamas).toBe(true);
        // De pijama não se pega o elevador.
        if (floor !== previousFloor) expect(inPajamas).toBe(false);
        const old = before.get(id)!;
        if (look === old) continue;
        // A troca acontece diante do armário, no alto do salto.
        expect(spot).toBe('closet');
        expect(elapsed).toBeCloseTo(CHANGE.dress, 0);
        if (inPajamas) worn.set(id, old.outfit);
        changes[inPajamas ? 'nightwear' : 'daywear']++;
        if (!inPajamas) {
          expect(look.outfit).toBe(dayOutfit);
          expect(look.outfit.top.item).not.toBe(worn.get(id)!.top.item);
        }
      }
    }
    expect(changes.nightwear).toBeGreaterThan(200);
    expect(changes.daywear).toBeGreaterThan(200);
  });

  it('com o quarto lotado, a fila do armário anda, um de cada vez', () => {
    // Um quarto só: 15 Reds para um armário e 4 camas.
    const world = new World(37, new Layout(readPlan(['s|'])));
    for (let i = 0; i < 15; i++) world.add(someone);
    const visits = new Map<number, number>();
    let longest = 0;
    let queued = 0;
    for (let i = 0; i < 12000; i++) {
      world.step();
      expect(world.residents.filter(({ depth }) => depth > BUNK.standing).length).toBeLessThanOrEqual(1);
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

  it('no quarto grande, cada armário tem a sua fila, e os três são usados ao mesmo tempo', () => {
    const world = new World(37, new Layout(readPlan(['sss|'])));
    const [room] = world.layout.rooms as [Room];
    const closets = closetsOf(3).map((x) => room.left + room.width / 2 + x);
    for (let i = 0; i < 24; i++) world.add(someone);
    let together = 0;
    for (let i = 0; i < 12000; i++) {
      world.step();
      const inside = world.residents.filter(({ depth }) => depth > BUNK.standing).map(({ x }) => x);
      for (const x of inside) expect(closets).toContain(x);
      expect(new Set(inside).size).toBe(inside.length);
      together = Math.max(together, inside.length);
    }
    expect(together).toBe(3);
  });

  it('vai até as portas do armário, recua para elas abrirem e não dorme ali', () => {
    const world = crowded(19);
    for (let i = 0; i < 40; i++) world.add(someone);
    const depths = new Set<number>();
    for (let i = 0; i < 4000; i++) {
      world.step();
      for (const { spot, state, depth, previousDepth, x, previousX, inBed } of world.residents) {
        if (spot === 'closet' && state === 'doing') {
          expect(inBed).toBe(0);
          expect(depth).toBeLessThanOrEqual(CLOSET.reach);
          expect(depth).toBeGreaterThanOrEqual(CLOSET.clear);
          depths.add(depth);
        }
        // Entre os beliches e o armário, só se anda em linha reta.
        if (previousDepth > BUNK.standing) expect(x).toBe(previousX);
      }
    }
    expect(Math.max(...depths)).toBe(CLOSET.reach);
    expect(Math.min(...depths)).toBe(CLOSET.clear);
  });

  it('chamado no meio do salto, já com a roupa do dia, sai com ela', () => {
    const world = new World(7, new Layout(readPlan(['s|i'])));
    const [, idle] = world.layout.rooms as [Room, Room];
    const resident = world.add(someone)!;
    for (let i = 0; i < 40000 && !(resident.changing === 'daywear' && resident.elapsed > CHANGE.dress && resident.state === 'doing'); i++) world.step();
    const { outfit } = resident.look;
    expect(outfit).toBe(resident.dayOutfit);
    expect(world.send(resident.id, idle.left + idle.width / 2, 0)).toBe(true);
    for (let i = 0; i < 20000 && resident.state !== 'doing'; i++) world.step();
    expect(world.layout.roomAt(resident.x, resident.floor)).toBe(idle);
    expect(resident.look.outfit).toBe(outfit);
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
        expect(guests.length).toBeLessThanOrEqual(spotsOf(room.modules).filter(({ kind }) => kind !== 'closet').length);
      }
    }
    expect(idle).toBeGreaterThan(0);
    // As camas rodam entre os Reds, e a fila do armário não cresce sem parar.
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

  it('cada roda gira com um Red só, que corre sem sair do lugar e depois vai embora', () => {
    const world = new World(51, new Layout(readPlan(['ig|gg', 'i|i'])));
    for (let i = 0; i < 25; i++) world.add(someone);
    const runners = new Set<number>();
    const finished = new Set<number>();
    for (let i = 0; i < 6000; i++) {
      const before = world.residents.map(({ state, spot }) => state === 'doing' && spot === 'wheel');
      world.step();
      const used = new Set<string>();
      world.residents.forEach((resident, at) => {
        const { id, x, depth, floor, state, spot, walked, previousWalked, activity } = resident;
        if (spot !== 'wheel') {
          if (before[at]) finished.add(id);
          return;
        }
        // Reservada desde que ele sai para lá
        const wheel = `${resident.targetFloor} ${resident.targetX}`;
        expect(used.has(wheel)).toBe(false);
        used.add(wheel);
        if (state !== 'doing') return;
        runners.add(id);
        const room = world.layout.roomAt(x, floor)!;
        expect([activity, room.activity, depth]).toEqual(['generate', 'generate', WHEEL_DEPTH]);
        expect(Math.min(...wheelsOf(room.modules).map((wheelX) => Math.abs(room.left + room.width / 2 + wheelX - x)))).toBeLessThan(0.001);
        if (before[at]) expect(walked).toBeGreaterThan(previousWalked);
      });
    }
    expect(runners.size).toBeGreaterThan(6);
    expect(finished.size).toBeGreaterThan(6);
  });

  it('na sala de água, cada filtro e cada registro tem um Red só, no lugar certo', () => {
    const world = new World(52, new Layout(readPlan(['iw|ww', 'i|i'])));
    for (let i = 0; i < 25; i++) world.add(someone);
    const jobs = { filter: new Set<number>(), valve: new Set<number>() };
    const finished = new Set<number>();
    for (let i = 0; i < 6000; i++) {
      const before = world.residents.map(({ state, spot }) => state === 'doing' && !!spot);
      world.step();
      const used = new Set<string>();
      world.residents.forEach(({ id, spot, state, activity, x, depth, floor, targetX, targetFloor }, at) => {
        if (spot !== 'filter' && spot !== 'valve') {
          if (before[at]) finished.add(id);
          return;
        }
        expect(used.has(`${targetFloor} ${targetX}`)).toBe(false);
        used.add(`${targetFloor} ${targetX}`);
        if (state !== 'doing') return;
        jobs[spot].add(id);
        const room = world.layout.roomAt(x, floor)!;
        expect([activity, room.activity]).toEqual(['water', 'water']);
        const place = workSpotsOf('water', room.modules).find((one) => Math.abs(room.left + room.width / 2 + one.x - x) < 0.001);
        expect(place).toMatchObject({ kind: spot, depth });
      });
    }
    expect(jobs.filter.size).toBeGreaterThan(3);
    expect(jobs.valve.size).toBeGreaterThan(3);
    expect(finished.size).toBeGreaterThan(6);
  });

  it('em cada bebedouro, bebe um Red por vez, e nunca quem acabou de tratar a água ou de beber', () => {
    const world = new World(61, new Layout(readPlan(['iw|ww', 'i|i'])));
    for (let i = 0; i < 25; i++) world.add(someone);
    const drinkers = new Set<number>();
    let [finished, workers] = [0, 0];
    for (let i = 0; i < 20000; i++) {
      const before = world.residents.map(({ activity, state }) => ({ activity, state }));
      world.step();
      const here = world.residents.filter(({ activity }) => activity === 'drink');
      expect(new Set(here.map(({ targetX, targetFloor }) => `${targetFloor} ${targetX}`)).size).toBe(here.length);
      world.residents.forEach(({ id, activity, spot, state, x, floor, depth }, at) => {
        const was = before[at]!;
        if (was.activity === 'water' && activity !== 'water') workers++;
        if (was.activity === 'drink' && activity !== 'drink') finished++;
        if (activity !== 'drink') return;
        expect(spot).toBe('fountain');
        if (was.activity !== 'drink') expect(was.activity).not.toBe('water');
        if (state !== 'doing') {
          // Bebeu, sai: não recomeça
          expect(was.activity === 'drink' && was.state === 'doing').toBe(false);
          return;
        }
        drinkers.add(id);
        const room = world.layout.roomAt(x, floor)!;
        const place = drinkSpotsOf(room.activity, room.modules).find((one) => Math.abs(room.left + room.width / 2 + one.x - x) < 0.001);
        expect(place?.depth).toBe(depth);
      });
    }
    expect(drinkers.size).toBeGreaterThan(3);
    expect(finished).toBeGreaterThan(5);
    expect(workers).toBeGreaterThan(5);
  });

  it('quem o jogador manda para a sala de água enquanto bebe vai trabalhar', () => {
    const world = new World(61, new Layout(readPlan(['iw|i', 'i|i'])));
    for (let i = 0; i < 3; i++) world.add(someone);
    const drinker = () => world.residents.find(({ spot, state }) => spot === 'fountain' && state === 'doing');
    for (let i = 0; i < 40000 && !drinker(); i++) world.step();
    const resident = drinker()!;
    expect(world.send(resident.id, resident.x, resident.floor)).toBe(true);
    expect(resident.activity).not.toBe('drink');
    expect(resident.spot).not.toBe('fountain');
  });

  it('em cada banheiro, entra um Red por vez, vindo de qualquer atividade, fica sentado e sai pela porta', () => {
    const world = new World(62, new Layout(readPlan(['iwww|i', 'iiii|i'])));
    for (let i = 0; i < 25; i++) world.add(someone);
    const cameFrom = new Set<string>();
    const used = new Set<number>();
    let [visits, seated, baths] = [0, 0, 0];
    for (let i = 0; i < 20000; i++) {
      const before = world.residents.map(({ activity, depth }) => ({ activity, depth }));
      world.step();
      const taken = world.residents.filter(({ spot }) => spot === 'toilet').map(({ targetX }) => targetX);
      expect(new Set(taken).size).toBe(taken.length);
      taken.forEach((x) => used.add(x));
      world.residents.forEach(({ activity, spot, state, x, targetX, depth, elapsed }, at) => {
        const was = before[at]!;
        if (was.activity === 'toilet' && activity !== 'toilet') {
          visits++;
          expect(was.depth).toBe(TOILET.front);
        }
        if (activity !== 'toilet') return;
        expect(spot).toBe('toilet');
        if (was.activity !== 'toilet') cameFrom.add(was.activity);
        if (state !== 'doing') return;
        expect(x).toBe(targetX);
        // Ninguém é puxado: anda na velocidade de uma caminhada
        expect(Math.abs(depth - was.depth)).toBeLessThan(6.1);
        if (elapsed > VISIT.sit.to && elapsed < VISIT.rise.from) { seated++; expect(depth).toBe(TOILET.depth); }
        if (elapsed > VISIT.shower.from && elapsed < VISIT.shower.to) { baths++; expect(depth).toBe(TOILET.depth); }
      });
    }
    expect(visits).toBeGreaterThan(5);
    expect(seated).toBeGreaterThan(visits * 35);
    // Toda visita tem as duas coisas
    expect(baths).toBeGreaterThan(visits * 35);
    expect(cameFrom.size).toBeGreaterThan(1);
    // Todos os banheiros são usados
    expect(used.size).toBe(3);
  });

  it.each([
    ['sentado', VISIT.sit.to, VISIT.rise.to - VISIT.rise.from + 0.2],
    ['no banho', VISIT.shower.from, 0],
  ])('quem o jogador chama no banheiro, %s, sai pela porta antes de obedecer, sem começar outra coisa', (_, since, rising) => {
    const world = new World(62, new Layout(readPlan(['iwww|i', 'iiii|i'])));
    for (let i = 0; i < 25; i++) world.add(someone);
    const sitting = () => world.residents.find(({ spot, state, elapsed }) => spot === 'toilet' && state === 'doing' && elapsed > since && elapsed < since + 1.4);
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

  it('na sala de água cheia, quem o jogador manda fica em pé, à toa', () => {
    const world = new World(53, new Layout(readPlan(['iw|i'])));
    const [water] = world.layout.rooms.filter(({ activity }) => activity === 'water');
    for (let i = 0; i < 3; i++) world.add(someone);
    // Até os três estarem lá ao mesmo tempo: um turno dura mais que o caminho
    let together: (string | null)[] = [];
    for (let i = 0; i < 3000 && together.length < 3; i++) {
      for (const { id } of world.residents) if (i % 50 === 0) world.send(id, water!.left + water!.width / 2, 0);
      world.step();
      together = world.residents
        .filter(({ state, x, floor }) => state === 'doing' && world.layout.roomAt(x, floor) === water).map(({ spot }) => spot);
    }
    expect(together.map(String).sort()).toEqual(['filter', 'null', 'valve']);
  });

  it('na cozinha, pega na geladeira, cozinha, põe no buffet e vai embora, nesta ordem', () => {
    const world = new World(54, new Layout(readPlan(['ic|cc', 'i|i'])));
    for (let i = 0; i < 25; i++) world.add(someone);
    const next: Record<string, string> = { fridge: 'stove', stove: 'buffet' };
    const last = new Map<number, string>();
    let [served, left] = [0, 0];
    for (let i = 0; i < 9000; i++) {
      const before = world.residents.map((resident) => ({ ...resident, needs: { ...resident.needs } }));
      world.step();
      const used = new Set<string>();
      world.residents.forEach((resident, at) => {
        const { id, spot, state, activity, meal, cooked, x, depth, targetX, targetFloor, needs } = resident;
        const was = before[at]!;
        // É trabalho: não mata a fome nem recupera nada
        if (was.activity === 'cook') for (const need of ['food', 'energy', 'fun'] as const) expect(needs[need]).toBeLessThanOrEqual(was.needs[need]);
        if (activity === 'eat') return;
        if (activity !== 'cook') {
          expect([meal, cooked]).toEqual([null, false]);
          if (was.activity === 'cook' && last.get(id) === 'buffet') left++;
          last.delete(id);
          return;
        }
        if (!spot) return;
        expect(used.has(`${targetFloor} ${targetX}`)).toBe(false);
        used.add(`${targetFloor} ${targetX}`);
        if (spot === 'stove') expect(meal).not.toBeNull();
        if (spot === 'buffet') expect(cooked && meal !== null).toBe(true);
        if (state !== 'doing' || last.get(id) === spot) return;
        expect(world.layout.roomAt(x, targetFloor)!.activity).toBe('cook');
        expect(depth).toBe(KITCHEN_POSTS[spot as keyof typeof KITCHEN_POSTS].depth);
        // Do buffet, só se volta à geladeira
        expect(spot).toBe(next[last.get(id) ?? ''] ?? 'fridge');
        last.set(id, spot);
        if (spot === 'buffet') served++;
      });
    }
    expect(served).toBeGreaterThan(10);
    expect(left).toBeGreaterThan(5);
  });

  it.each([['ic|i', 1], ['icc|i', 2], ['iccc|i', 3]] as const)('quem vai comer pega a comida no buffet, senta-se, come e segue; no máximo dois por mesa, e nunca quem acabou de cozinhar (%s)', (plan, modules) => {
    const world = new World(55, new Layout(readPlan([plan, 'i|i'])));
    for (let i = 0; i < 6 + modules * 8; i++) world.add(someone);
    let [meals, together, cooks] = [0, 0, 0];
    const steps = new Map<number, string[]>();
    for (let i = 0; i < 20000; i++) {
      const before = world.residents.map((resident) => ({ ...resident, food: resident.needs.food }));
      world.step();
      world.residents.forEach((resident, at) => {
        const was = before[at]!;
        const { id, activity, state, spot, stool, meal, cooked, seated, needs } = resident;
        // Ninguém dá um salto, nem ao se sentar
        expect(Math.hypot(resident.x - was.x, resident.depth - was.depth)).toBeLessThan(21);
        if (was.activity === 'cook' && activity !== 'cook') {
          cooks++;
          expect(activity).not.toBe('eat');
        }
        if (activity === 'eat' && (was.activity !== 'eat' || !steps.has(id))) steps.set(id, []);
        const eating = activity === 'eat' && state === 'doing' && stool !== null;
        if (eating) expect([seated, meal !== null, cooked]).toEqual([1, true, true]);
        // Só mata a fome quem come
        if (needs.food > was.food) expect(eating || (was.stool !== null && was.state === 'doing')).toBe(true);
        const step = activity === 'eat' && state === 'doing' && spot;
        const taken = steps.get(id);
        if (step && taken && taken.at(-1) !== step) taken.push(step);
        if (activity !== 'eat' && was.activity === 'eat') {
          expect([taken![0], taken!.length, meal]).toEqual(['buffet', 2, null]);
          expect(['stoolFront', 'stoolBack']).toContain(taken![1]);
          meals++;
        }
      });
      const seats = world.residents.flatMap(({ stool, tableAt }) => (stool ? [`${stool} ${tableAt}`] : []));
      expect(seats.length).toBeLessThanOrEqual(modules * 2);
      expect(new Set(seats).size).toBe(seats.length);
      if (world.residents.filter(({ stool, state }) => stool && state === 'doing').length > modules) together++;
    }
    expect(meals).toBeGreaterThan(20);
    expect(cooks).toBeGreaterThan(3);
    // Mais da metade das cadeiras ocupadas ao mesmo tempo: na sala grande, isso é mais raro
    expect(together).toBeGreaterThan(20);
  });

  it('quem o jogador chama no meio da refeição se levanta e contorna a mesa antes de sair', () => {
    const world = new World(57, new Layout(readPlan(['ic|i'])));
    for (let i = 0; i < 6; i++) world.add(someone);
    const eater = () => world.residents.find(({ stool, state }) => stool && state === 'doing');
    for (let i = 0; i < 9000 && !eater(); i++) world.step();
    const resident = eater()!;
    const start = resident.depth;
    expect(world.send(resident.id, 100, 0)).toBe(true);
    expect(resident.meal).toBeNull();
    world.step();
    expect([resident.depth, resident.seated < 1]).toEqual([start, true]);
    for (let i = 0; i < 200 && resident.stool; i++) world.step();
    expect([resident.stool, resident.seated, resident.tucked]).toEqual([null, 0, 0]);
  });

  it('na cozinha cheia, quem o jogador manda espera a vez e acaba servindo', () => {
    const world = new World(55, new Layout(readPlan(['ic|i'])));
    const kitchen = world.layout.rooms.find(({ activity }) => activity === 'cook')!;
    const residents = Array.from({ length: 6 }, () => world.add(someone)!);
    for (const { id } of residents) world.send(id, kitchen.left + kitchen.width / 2, 0);
    const served = new Set<number>();
    for (let i = 0; i < 4000 && served.size < residents.length; i++) {
      world.step();
      for (const { id, spot, state } of residents) if (spot === 'buffet' && state === 'doing') served.add(id);
    }
    expect(served.size).toBe(residents.length);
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
        const inside = () => all.find(({ spot, state, elapsed }) => spot === 'closet' && state === 'doing' && elapsed > CHANGE.jump.from);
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
        const beds = all.filter(({ spot, inBed }) => inBed > 0 && spot).map(({ spot, x }) => `${JSON.stringify(spot)} ${Math.round(x)}`);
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
      for (const { x, floor } of [middle(locked), shaft, middle(alone), { x: -5, floor: 0 }, { x: 100, floor: -1 }, { x: 100, floor: FLOORS }]) {
        expect(world.send(resident.id, x, floor)).toBe(false);
      }
      expect(resident).toEqual(before);
    });
  });

  it('recusa Reds quando o aquário está cheio', () => {
    const world = crowded(1);
    for (let i = 0; i < MAX_RESIDENTS; i++) expect(world.add(someone)).not.toBeNull();
    expect(world.add(someone)).toBeNull();
  });
});

describe('World: salas de vidro', () => {
  it('quem vai a uma fica à toa, em pé, sem recuperar nada', () => {
    const world = new World(1, new Layout(readPlan(['v'])));
    const resident = world.add(someone)!;
    for (let i = 0; i < 400 && resident.state !== 'doing'; i++) world.step();
    expect(resident).toMatchObject({ state: 'doing', activity: 'idle', spot: null });
    expect(NEED_OF[resident.activity]).toBeUndefined();
  });
});
