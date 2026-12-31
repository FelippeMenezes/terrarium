import { describe, expect, it } from 'vitest';
import { Layout } from '../aquarium/layout.ts';
import { readPlan } from '../aquarium/readPlan.ts';
import { STORAGE, STORAGE_POSTS } from '../furniture/index.ts';
import type { Resident } from '../types.ts';
import { run, someone } from './testHelpers.ts';
import { World } from './World.ts';

/** Um depósito deste tamanho e quem o jogador manda para ele. */
function storage(modules: 1 | 2 | 3) {
  const world = new World(17, new Layout(readPlan([`i${'d'.repeat(modules)}|i`])));
  const room = world.layout.rooms.find(({ activity }) => activity === 'storage')!;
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
