import { describe, expect, it } from 'vitest';
import { Layout } from '../aquarium/layout.ts';
import { readPlan } from '../aquarium/readPlan.ts';
import { CLINIC, CLINIC_PATHS, type ClinicTask, LAB, LAB_POSTS, type LabTask, STORAGE, STORAGE_POSTS } from '../furniture/index.ts';
import type { Resident } from '../types.ts';
import { run, someone } from './testHelpers.ts';
import { World } from './World.ts';

const ROOM = { d: 'storage', h: 'clinic', l: 'lab' } as const;
/** Uma sala de trabalho em dupla deste tamanho, e quem o jogador manda para ela. */
function workroom(letter: keyof typeof ROOM, modules: 1 | 2 | 3) {
  const world = new World(17, new Layout(readPlan([`i${letter.repeat(modules)}|i`])));
  const room = world.layout.rooms.find(({ activity }) => activity === ROOM[letter])!;
  return {
    world, room, middles: world.layout.modulesOf(room),
    send: ({ id }: Resident) => expect(world.send(id, room.left + room.width / 2, room.floor)).toBe(true),
    /** Com ritmos bem diferentes: descansados e exaustos, andando e correndo. */
    add: (i: number) => {
      const resident = world.add(someone, [100, 10, 50, 10][i % 4])!;
      resident.running = i % 3 === 0;
      return resident;
    },
  };
}
const storage = (modules: 1 | 2 | 3) => workroom('d', modules);
const isWaiting = ({ state, spot }: Resident) => state === 'doing' && !spot;
const NEXT: Record<string, string> = { drawer: 'tin', tin: 'pills', pills: 'desk', desk: 'drawer' };

/** Dentro da mesa, com uma folga para o corpo? */
const hitsDesk = ({ x, depth, moduleAt }: Resident) => {
  const { desk } = STORAGE;
  return Math.abs(x - moduleAt - desk.x) < desk.halfWidth + 6 && Math.abs(depth - desk.depth) < desk.halfDepth + 6;
};

describe('cuidar do depósito', () => {
  it.each([1, 2, 3] as const)(
    'com %i módulo(s): dois Reds em cada um, em ciclo, sem um esperar o outro nem atravessar a mesa',
    (modules) => {
      const { world, middles, send, add } = storage(modules);
      const workers = Array.from({ length: modules * 2 }, (_, i) => add(i));
      workers.forEach(send);
      expect(workers.map(({ moduleAt }) => moduleAt)).toEqual(middles.flatMap((middle) => [middle, middle]));
      const front = STORAGE.desk.depth + STORAGE.desk.halfDepth;
      // O tempo de todos chegarem e de cada dupla se acertar
      run(world, 1200);
      const last = new Map<number, string>();
      const written = new Map<number, number>();
      for (let i = 0; i < 6000; i++) {
        world.step();
        workers.forEach((worker, at) => {
          const { id, spot, state, activity, stool } = worker;
          const partner = workers[at ^ 1]!;
          expect(activity).toBe('storage');
          expect(isWaiting(worker)).toBe(false);
          expect(hitsDesk(worker)).toBe(false);
          // Dos porta-comprimidos vai direto à cadeira, sem voltar à frente da mesa
          if (last.get(id) === 'pills') expect(worker.depth).toBeGreaterThan(front);
          // Nunca os dois na mesma tarefa, nem na mesma cadeira
          expect(spot).not.toBe(partner.spot);
          expect(stool && partner.stool).toBeNull();
          if (state !== 'doing' || last.get(id) === spot) return;
          if (last.has(id)) expect(spot).toBe(NEXT[last.get(id)!]);
          last.set(id, spot!);
          if (spot === 'desk') written.set(id, (written.get(id) ?? 0) + 1);
          else expect(worker.depth).toBe(STORAGE_POSTS[spot as 'tin'].depth);
        });
      }
      for (const { id } of workers) expect(written.get(id)).toBeGreaterThan(8);
    },
  );

  it('sozinho, repete o ciclo sem parar', () => {
    const { world, send, add } = storage(1);
    const worker = add(0);
    send(worker);
    run(world, 400);
    const seen: string[] = [];
    for (let i = 0; i < 3000; i++) {
      world.step();
      expect(isWaiting(worker)).toBe(false);
      if (worker.state === 'doing' && seen.at(-1) !== worker.spot) seen.push(worker.spot!);
    }
    expect(seen.length).toBeGreaterThan(20);
    seen.slice(1).forEach((spot, i) => expect(spot).toBe(NEXT[seen[i]!]));
  });

  it('quem é chamado à mesa se levanta e a contorna antes de ir embora, e o parceiro segue trabalhando', () => {
    const { world, send, add } = storage(1);
    const [writer, other] = [add(0), add(1)] as const;
    [writer, other].forEach(send);
    for (let i = 0; i < 3000 && !(writer.spot === 'desk' && writer.state === 'doing'); i++) world.step();
    expect(writer).toMatchObject({ stool: 'desk', seated: 1 });
    world.send(writer.id, 100, 0);
    for (let i = 0; i < 400; i++) {
      world.step();
      if (writer.stool) expect(hitsDesk(writer)).toBe(false);
    }
    expect(writer).toMatchObject({ activity: 'idle', stool: null, seated: 0 });
    const before = other.walked;
    run(world, 600);
    expect(other.activity).toBe('storage');
    expect(other.walked).toBeGreaterThan(before + 300);
  });

  it('com a sala cheia, sai quem tem menos pontos, e o novo fica com o módulo dele', () => {
    const { world, send, add } = storage(1);
    const withPoints = (vigor: number) => Object.assign(add(0), {
      attributes: { vigor, agility: 0, charm: 0, observation: 0, reasoning: 0, stamina: 0, luck: 0 },
    });
    const [strong, weak, newcomer] = [withPoints(5), withPoints(3), withPoints(1)] as const;
    [strong, weak].forEach(send);
    run(world, 700);
    send(newcomer);
    expect([strong, weak, newcomer].map(({ activity }) => activity === 'storage')).toEqual([true, false, true]);
    expect(newcomer.moduleAt).toBe(strong.moduleAt);
  });
});

describe('pesquisar no ambiente clínico', () => {
  const AFTER: Record<string, string> = { blisters: 'watch', watch: 'desk', desk: 'blisters' };
  const { gurney, drip, skeleton } = CLINIC;
  /** Dentro da maca, dos soros ou do esqueleto, com uma folga para o corpo? */
  const hitsAny = ({ x, depth, moduleAt }: Resident) => [
    { ...gurney, wide: gurney.halfLength, deep: gurney.halfDepth + gurney.wheelsOut },
    { ...drip, wide: drip.reach, deep: drip.foot },
    { ...skeleton, wide: skeleton.base.radius, deep: skeleton.base.radius },
  ].some((thing) => Math.abs(x - moduleAt - thing.x) < thing.wide + 10 && Math.abs(depth - thing.depth) < thing.deep + 10);

  it('dois Reds em ciclo: cartelas, relógio e mesa, sem um esperar o outro nem atravessar os móveis', () => {
    const { world, send, add } = workroom('h', 1);
    // Todas as combinações de ritmo de `add`, em duplas
    for (const pair of [[0, 1], [2, 3], [1, 3], [0, 2]] as const) {
      const workers = pair.map(add);
      workers.forEach(send);
      run(world, 1500);
      const last = new Map<number, string>();
      const written = new Map<number, number>();
      for (let i = 0; i < 5000; i++) {
        const before = workers.map(({ x, depth }) => ({ x, depth }));
        world.step();
        workers.forEach((worker, at) => {
          const { id, spot, state, activity, stool, x, depth, moduleAt } = worker;
          const partner = workers[at ^ 1]!;
          expect(activity).toBe('clinic');
          expect(isWaiting(worker)).toBe(false);
          expect([hitsDesk(worker), hitsAny(worker)]).toEqual([false, false]);
          expect(Math.hypot(x - before[at]!.x, depth - before[at]!.depth)).toBeLessThan(15);
          expect(spot).not.toBe(partner.spot);
          if (stool) expect(stool).not.toBe(partner.stool);
          // Das cartelas ao relógio, e dele à cadeira, vai direto, por trás dos móveis
          if (last.get(id) === 'blisters' || last.get(id) === 'watch') expect(depth).toBeGreaterThan(gurney.depth + gurney.halfDepth);
          if (state !== 'doing' || last.get(id) === spot) return;
          if (last.has(id)) expect(spot).toBe(AFTER[last.get(id)!]);
          last.set(id, spot!);
          const place = CLINIC_PATHS[spot as ClinicTask].at(-1)!;
          expect(x - moduleAt).toBeCloseTo(place.x, 5);
          expect(depth).toBeCloseTo(place.depth, 5);
          expect(worker.seated).toBe(spot === 'desk' ? 1 : 0);
          if (spot === 'desk') written.set(id, (written.get(id) ?? 0) + 1);
        });
      }
      for (const { id } of workers) expect(written.get(id)).toBeGreaterThan(5);
      for (const { id } of workers) world.send(id, 100, 0);
      run(world, 600);
    }
  });

  it.each([2, 3] as const)('com %i módulos: uma dupla em cada um, que nunca sai do dela nem espera', (modules) => {
    const { world, middles, send, add } = workroom('h', modules);
    const workers = Array.from({ length: modules * 2 }, (_, i) => add(i));
    workers.forEach(send);
    expect(workers.map(({ moduleAt }) => moduleAt)).toEqual(middles.flatMap((middle) => [middle, middle]));
    run(world, 1500);
    const rounds = new Map<number, number>();
    for (let i = 0; i < 4000; i++) {
      const before = workers.map(({ state }) => state);
      world.step();
      workers.forEach((worker, at) => {
        expect([isWaiting(worker), hitsDesk(worker), hitsAny(worker)]).toEqual([false, false, false]);
        expect(Math.abs(worker.x - middles[at >> 1]!)).toBeLessThan(150);
        if (worker.spot === 'desk' && worker.state === 'doing' && before[at] !== 'doing') rounds.set(at, (rounds.get(at) ?? 0) + 1);
      });
    }
    for (let at = 0; at < workers.length; at++) expect(rounds.get(at)).toBeGreaterThan(4);
  });

  it('sozinho, repete o ciclo sem parar, a partir das cartelas', () => {
    const { world, send, add } = workroom('h', 1);
    const worker = add(0);
    send(worker);
    const seen: string[] = [];
    for (let i = 0; i < 3000; i++) {
      world.step();
      // Só reserva o lugar ao chegar à sala
      if (seen.length) expect(isWaiting(worker)).toBe(false);
      if (worker.state === 'doing' && worker.spot && seen.at(-1) !== worker.spot) seen.push(worker.spot);
    }
    expect(seen[0]).toBe('blisters');
    expect(seen.length).toBeGreaterThan(9);
    seen.slice(1).forEach((spot, i) => expect(spot).toBe(AFTER[seen[i]!]));
  });

  it('chamado em qualquer ponto do ciclo, contorna os móveis antes de ir embora, e pode voltar', () => {
    const { world, room, send, add } = workroom('h', 1);
    const worker = add(0);
    for (let wait = 60; wait < 900; wait += 23) {
      send(worker);
      run(world, wait);
      expect(world.send(worker.id, 100, 0)).toBe(true);
      let left = false;
      for (let i = 0; i < 400; i++) {
        world.step();
        left ||= world.layout.roomAt(worker.x, 0) !== room;
        if (!left) expect([hitsDesk(worker), hitsAny(worker)]).toEqual([false, false]);
      }
      expect(worker).toMatchObject({ activity: 'idle', stool: null, seated: 0 });
      expect(left).toBe(true);
    }
  });

  it('com a sala cheia, enquanto não há habilidade definida, sai quem tem menos pontos no total', () => {
    const { send, add } = workroom('h', 1);
    const withPoints = (luck: number) => Object.assign(add(0), {
      attributes: { vigor: 0, agility: 0, charm: 0, observation: 0, reasoning: 0, stamina: 0, luck },
    });
    const three = [withPoints(9), withPoints(6), withPoints(0)];
    three.forEach(send);
    expect(three.map(({ activity }) => activity === 'clinic')).toEqual([true, false, true]);
  });

  it('ninguém vai para lá por conta própria', () => {
    const { world, add } = workroom('h', 1);
    for (let i = 0; i < 8; i++) add(i);
    for (let i = 0; i < 4000; i++) {
      world.step();
      expect(world.residents.some(({ activity }) => activity === 'clinic')).toBe(false);
    }
  });
});

describe('pesquisar no laboratório', () => {
  const AFTER: Record<LabTask, LabTask> = { spar: 'compute', compute: 'fly', fly: 'spar' };
  const { robot, drone } = LAB;
  /** Dentro do robô ou do bloquinho do drone, com uma folga para o corpo? */
  const hitsAny = ({ x, depth, moduleAt }: Resident) => [
    { x: robot.x + (robot.front - robot.back) / 2, depth: robot.depth, wide: (robot.front + robot.back) / 2, deep: robot.halfWidth },
    { ...drone, wide: drone.pad, deep: drone.pad },
  ].some((thing) => Math.abs(x - moduleAt - thing.x) < thing.wide + 8 && Math.abs(depth - thing.depth) < thing.deep + 8);

  it('dois Reds em ciclo: robô, telão e drone, sem um esperar o outro nem atravessar nada', () => {
    const { world, send, add } = workroom('l', 1);
    // Todas as combinações de ritmo de `add`, em duplas
    for (const pair of [[0, 1], [2, 3], [1, 3], [0, 2]] as const) {
      const workers = pair.map(add);
      workers.forEach(send);
      run(world, 1500);
      const last = new Map<number, LabTask>();
      const flights = new Map<number, number>();
      for (let i = 0; i < 5000; i++) {
        world.step();
        workers.forEach((worker, at) => {
          const { id, state, activity, x, depth, moduleAt } = worker;
          const spot = worker.spot as LabTask;
          expect(activity).toBe('lab');
          expect([isWaiting(worker), hitsAny(worker)]).toEqual([false, false]);
          expect(spot).not.toBe(workers[at ^ 1]!.spot);
          if (state !== 'doing' || last.get(id) === spot) return;
          if (last.has(id)) expect(spot).toBe(AFTER[last.get(id)!]);
          last.set(id, spot);
          expect(x - moduleAt).toBeCloseTo(LAB_POSTS[spot].x, 5);
          expect(depth).toBeCloseTo(LAB_POSTS[spot].depth, 5);
          if (spot === 'fly') flights.set(id, (flights.get(id) ?? 0) + 1);
        });
      }
      for (const { id } of workers) expect(flights.get(id)).toBeGreaterThan(5);
      for (const { id } of workers) world.send(id, 100, 0);
      run(world, 600);
    }
  });

  it('de uma tarefa à seguinte, anda em linha reta', () => {
    const { world, send, add } = workroom('l', 1);
    const worker = add(1);
    send(worker);
    let steps = 0;
    for (let i = 0; i < 3000; i++) {
      const { state, spot } = worker;
      world.step();
      const { x, depth, moduleAt, task } = worker;
      if (state !== 'moving' || worker.state !== 'moving' || !spot || !worker.direct) continue;
      const to = LAB_POSTS[task as LabTask];
      const from = LAB_POSTS[(Object.keys(AFTER) as LabTask[]).find((one) => AFTER[one] === task)!];
      const [wide, deep] = [to.x - from.x, to.depth - from.depth];
      // Distância do Red até a reta entre os dois lugares
      expect(Math.abs((x - moduleAt - from.x) * deep - (depth - from.depth) * wide) / Math.hypot(wide, deep)).toBeLessThan(1e-6);
      steps++;
    }
    expect(steps).toBeGreaterThan(100);
  });

  it.each([2, 3] as const)('com %i módulos: dois Reds em cada um, sem sair dele nem esperar', (modules) => {
    const { world, middles, send, add } = workroom('l', modules);
    const workers = Array.from({ length: modules * 2 }, (_, i) => add(i));
    workers.forEach(send);
    expect(workers.map(({ moduleAt }) => moduleAt)).toEqual(middles.flatMap((middle) => [middle, middle]));
    run(world, 1500);
    const flights = new Map<number, number>();
    for (let i = 0; i < 4000; i++) {
      world.step();
      workers.forEach((worker, at) => {
        expect([worker.activity, isWaiting(worker), hitsAny(worker)]).toEqual(['lab', false, false]);
        expect(worker.moduleAt).toBe(middles[at >> 1]);
        expect(worker.spot).not.toBe(workers[at ^ 1]!.spot);
        if (worker.state === 'doing' && worker.spot === 'fly' && worker.elapsed < 0.05) flights.set(worker.id, (flights.get(worker.id) ?? 0) + 1);
      });
    }
    for (const { id } of workers) expect(flights.get(id)).toBeGreaterThan(5);
  });

  it('sozinho, começa pelo robô e repete o ciclo sem parar', () => {
    const { world, send, add } = workroom('l', 1);
    const worker = add(0);
    send(worker);
    const seen: LabTask[] = [];
    for (let i = 0; i < 3000; i++) {
      world.step();
      if (worker.state === 'doing' && worker.spot && seen.at(-1) !== worker.spot) seen.push(worker.spot as LabTask);
    }
    expect(seen[0]).toBe('spar');
    expect(seen.length).toBeGreaterThan(12);
    seen.slice(1).forEach((spot, i) => expect(spot).toBe(AFTER[seen[i]!]));
  });

  it('com a sala cheia, um terceiro toma a vez de alguém, e ninguém vai para lá por conta própria', () => {
    const { world, send, add } = workroom('l', 1);
    const three = [add(0), add(1), add(2)];
    for (let i = 0; i < 2000; i++) {
      world.step();
      expect(world.residents.some(({ activity }) => activity === 'lab')).toBe(false);
    }
    three.forEach(send);
    expect(three.filter(({ activity }) => activity === 'lab')).toHaveLength(2);
    expect(three[2]!.activity).toBe('lab');
  });
});
