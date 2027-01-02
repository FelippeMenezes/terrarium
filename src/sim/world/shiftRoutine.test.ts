import { describe, expect, it } from 'vitest';
import { Layout } from '../aquarium/layout.ts';
import { readPlan } from '../aquarium/readPlan.ts';
import { ATELIER_POSTS, ATELIER_TASKS, FACTORY_POSTS, FACTORY_TASKS, GYM_POSTS, GYM_TASKS } from '../furniture/index.ts';
import type { Resident } from '../types.ts';
import { SHIFT_SECONDS, STEP_SECONDS } from './settings.ts';
import { run, someone } from './testHelpers.ts';
import { World } from './World.ts';

/** As salas em rodízio. `letters`: a planta escrita. */
const SHIFTS = [
  { name: 'fabricar armas', activity: 'factory', letters: 'fff', tasks: FACTORY_TASKS as readonly string[], posts: FACTORY_POSTS as Record<string, { x: number; depth: number }> },
  { name: 'fazer roupas e armaduras', activity: 'atelier', letters: 'aaa', tasks: ATELIER_TASKS as readonly string[], posts: ATELIER_POSTS as Record<string, { x: number; depth: number }> },
  { name: 'treinar na academia', activity: 'gym', letters: 'm', tasks: GYM_TASKS as readonly string[], posts: GYM_POSTS as Record<string, { x: number; depth: number }> },
] as const;

describe.each(SHIFTS)('$name', ({ activity: work, letters, tasks, posts }) => {
  /** A sala, e quem o jogador manda para ela. */
  function workshop() {
    const world = new World(23, new Layout(readPlan([`i${letters}|i`])));
    const room = world.layout.rooms.find(({ activity }) => activity === work)!;
    return {
      world, room,
      send: ({ id }: Resident) => expect(world.send(id, room.left + room.width / 2, room.floor)).toBe(true),
      /** Com ritmos bem diferentes: descansados e exaustos, andando e correndo. */
      add: (i: number) => Object.assign(world.add(someone, [100, 10, 50, 10][i % 4])!, { running: i % 3 === 0 }),
    };
  }
  const next = (task: string) => tasks[(tasks.indexOf(task) + 1) % tasks.length];

  it.each(tasks.map((_, i) => i + 1))('com %i Red(s), todos passam por todos os postos, em ordem, sem dividir nenhum nem travar', (count) => {
    const { world, room, send, add } = workshop();
    const team = Array.from({ length: count }, (_, i) => add(i));
    team.forEach(send);
    run(world, 900);
    const stays = new Map(team.map(({ id }) => [id, [] as { spot: string; steps: number }[]]));
    for (let i = 0; i < 6000; i++) {
      world.step();
      const spots = team.map(({ spot }) => spot);
      // Já na sala, ninguém fica sem posto; e cada posto é de um só
      expect(spots).not.toContain(null);
      expect(new Set(spots).size).toBe(count);
      for (const { id, activity, state, spot, x, depth } of team) {
        expect(activity).toBe(work);
        if (state !== 'doing') continue;
        const post = posts[spot!]!;
        expect([x - room.left - room.width / 2, depth]).toEqual([post.x, post.depth]);
        const list = stays.get(id)!;
        if (list.at(-1)?.spot !== spot) list.push({ spot: spot!, steps: 0 });
        list.at(-1)!.steps++;
      }
    }
    const least = Math.round(SHIFT_SECONDS / STEP_SECONDS);
    for (const list of stays.values()) {
      expect(list.length).toBeGreaterThan(30);
      list.slice(1).forEach(({ spot }, i) => expect(spot).toBe(next(list[i]!.spot)));
      // A primeira e a última foram vistas pela metade
      for (const { steps } of list.slice(1, -1)) {
        expect(steps).toBeGreaterThanOrEqual(least - 1);
        // Sozinho, são exatamente 5 segundos. Em grupo, o mais rápido ainda espera o mais lento chegar e acabar
        expect(steps).toBeLessThanOrEqual(count === 1 ? least + 1 : least + 130);
      }
    }
  });

  it('com todos no mesmo ritmo, a espera é curta', () => {
    const { world, send, add } = workshop();
    const team = Array.from(tasks, () => Object.assign(add(0), { running: false }));
    team.forEach(send);
    run(world, 900);
    let [working, steps] = [0, 0];
    for (let i = 0; i < 6000; i++) {
      world.step();
      for (const { state, elapsed } of team) if (state === 'doing') { steps++; if (elapsed <= SHIFT_SECONDS) working++; }
    }
    expect(working / steps).toBeGreaterThan(0.55);
  });

  it('com a sala cheia, sai quem tem menos pontos, e o rodízio continua', () => {
    const { world, send, add } = workshop();
    const withPoints = (vigor: number) => Object.assign(add(0), {
      attributes: { vigor, agility: 0, charm: 0, observation: 0, reasoning: 0, stamina: 0, luck: 0 },
    });
    const points = [5, 2, 6, 7, 8, 9].slice(0, tasks.length);
    const team = points.map(withPoints);
    team.forEach(send);
    run(world, 800);
    const newcomer = withPoints(1);
    send(newcomer);
    expect(team.map(({ activity }) => activity === work)).toEqual(points.map((total) => total !== 2));
    run(world, 900);
    const now = team.filter((_, i) => i !== 1).concat(newcomer);
    expect(new Set(now.map(({ spot }) => spot)).size).toBe(tasks.length);
    const before = now.map(({ walked }) => walked);
    run(world, 900);
    now.forEach(({ walked }, i) => expect(walked).toBeGreaterThan(before[i]! + 500));
  });

  it('enquanto alguém ainda vem de longe, os outros não param', () => {
    const { world, send, add } = workshop();
    const team = Array.from({ length: tasks.length - 1 }, (_, i) => add(i));
    team.forEach(send);
    run(world, 900);
    const late = add(1);
    send(late);
    expect(late.spot).toBeNull();
    world.send(team[0]!.id, 100, 0);
    run(world, 900);
    expect(team[0]!.activity).not.toBe(work);
    expect(late.spot).not.toBeNull();
  });
});

describe('as duplas da academia', () => {
  /** Uma academia deste tamanho. */
  function gym(modules: 1 | 2 | 3) {
    const world = new World(23, new Layout(readPlan([`i${'m'.repeat(modules)}|i`])));
    const room = world.layout.rooms.find(({ activity }) => activity === 'gym')!;
    return {
      world, middles: world.layout.modulesOf(room),
      send: ({ id }: Resident) => expect(world.send(id, room.left + room.width / 2, room.floor)).toBe(true),
      add: (i: number, vigor = 0) => Object.assign(world.add(someone, [100, 10, 50, 10][i % 4])!, {
        running: i % 3 === 0, attributes: { vigor, agility: 0, charm: 0, observation: 0, reasoning: 0, stamina: 0, luck: 0 },
      }),
    };
  }

  it.each([1, 2, 3] as const)('com %i módulo(s) cheio(s), cada dupla se reveza só nos dois aparelhos do módulo dela', (modules) => {
    const { world, middles, send, add } = gym(modules);
    const team = Array.from({ length: modules * 2 }, (_, i) => add(i));
    team.forEach(send);
    expect(team.map(({ moduleAt }) => moduleAt)).toEqual(middles.flatMap((middle) => [middle, middle]));
    run(world, 1200);
    const before = team.map(({ sets }) => sets);
    for (let i = 0; i < 6000; i++) {
      world.step();
      team.forEach(({ activity, moduleAt, spot, state, x }, at) => {
        expect([activity, moduleAt]).toEqual(['gym', middles[at >> 1]]);
        expect(spot).not.toBeNull();
        expect(spot).not.toBe(team[at ^ 1]!.spot);
        if (state === 'doing') expect(x).toBeCloseTo(moduleAt + GYM_POSTS[spot as 'lift' | 'pull'].x, 5);
      });
    }
    team.forEach(({ sets }, i) => expect(sets - before[i]!).toBeGreaterThan(40));
  });

  it('só vai para outro módulo quem encontra o primeiro com dois, e uma vaga aberta é a próxima a ser ocupada', () => {
    const { world, middles, send, add } = gym(3);
    const team = [0, 1, 2].map((i) => add(i));
    team.forEach(send);
    expect(team.map(({ moduleAt }) => moduleAt)).toEqual([middles[0], middles[0], middles[1]]);
    world.send(team[0]!.id, 100, 0);
    const fourth = add(3);
    send(fourth);
    expect(fourth.moduleAt).toBe(middles[0]);
  });

  it('com a sala cheia, sai quem tem menos pontos, e o novo fica com o módulo dele', () => {
    const { world, middles, send, add } = gym(2);
    const team = [5, 6, 2, 7].map((vigor) => add(0, vigor));
    team.forEach(send);
    run(world, 900);
    const newcomer = add(0, 1);
    send(newcomer);
    expect(team.map(({ activity }) => activity === 'gym')).toEqual([true, true, false, true]);
    expect(newcomer).toMatchObject({ activity: 'gym', moduleAt: middles[1] });
    run(world, 900);
    expect(new Set([newcomer.spot, team[3]!.spot])).toEqual(new Set(GYM_TASKS));
  });
});

describe('as séries na academia', () => {
  /** Uma academia, e os Reds que o jogador manda para lá. */
  function gym(count: number) {
    const world = new World(23, new Layout(readPlan(['im|i'])));
    const room = world.layout.rooms.find(({ activity }) => activity === 'gym')!;
    const team = Array.from({ length: count }, () => world.add(someone, 100)!);
    for (const { id } of team) world.send(id, room.left + room.width / 2, room.floor);
    return { world, team };
  }

  it('cada troca de aparelho conta uma série completa para cada um', () => {
    const { world, team } = gym(2);
    const swaps = team.map(() => 0);
    let before = team.map(({ spot }) => spot);
    for (let i = 0; i < 3000; i++) {
      world.step();
      const now = team.map(({ spot }) => spot);
      now.forEach((spot, k) => { if (before[k] && spot !== before[k]) swaps[k]!++; });
      before = now;
    }
    expect(team.map(({ sets }) => sets)).toEqual(swaps);
    expect(swaps[0]).toBeGreaterThan(15);
  });

  it('quem sai no meio da série não a conta', () => {
    const { world, team: [one] } = gym(1);
    while (one!.state !== 'doing' || one!.activity !== 'gym' || !one!.spot) world.step();
    run(world, SHIFT_SECONDS / STEP_SECONDS / 2);
    world.send(one!.id, 100, 0);
    run(world, 60);
    expect(one!.sets).toBe(0);
  });

  it('o Vigor ainda não muda: quanto se ganha por série é regra do dono (training.ts)', () => {
    const { world, team } = gym(2);
    const before = team.map(({ attributes }) => ({ ...attributes }));
    run(world, 300);
    expect(team.map(({ attributes }) => attributes)).toEqual(before);
  });
});
