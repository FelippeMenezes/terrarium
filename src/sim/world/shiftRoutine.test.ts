import { describe, expect, it } from 'vitest';
import { Layout } from '../aquarium/layout.ts';
import { readPlan } from '../aquarium/readPlan.ts';
import { ATELIER_POSTS, ATELIER_TASKS, FACTORY_POSTS, FACTORY_TASKS } from '../furniture/index.ts';
import type { Resident } from '../types.ts';
import { SHIFT_SECONDS, STEP_SECONDS } from './settings.ts';
import { run, someone } from './testHelpers.ts';
import { World } from './World.ts';

/** As salas em rodízio. `letter`: a da planta escrita. */
const SHIFTS = [
  { name: 'fabricar armas', activity: 'factory', letter: 'f', tasks: FACTORY_TASKS as readonly string[], posts: FACTORY_POSTS as Record<string, { x: number; depth: number }> },
  { name: 'fazer roupas e armaduras', activity: 'atelier', letter: 'a', tasks: ATELIER_TASKS as readonly string[], posts: ATELIER_POSTS as Record<string, { x: number; depth: number }> },
] as const;

describe.each(SHIFTS)('$name', ({ activity: work, letter, tasks, posts }) => {
  /** A sala, e quem o jogador manda para ela. */
  function workshop() {
    const world = new World(23, new Layout(readPlan([`i${letter.repeat(3)}|i`])));
    const room = world.layout.rooms.find(({ activity }) => activity === work)!;
    return {
      world, room,
      send: ({ id }: Resident) => expect(world.send(id, room.left + room.width / 2, room.floor)).toBe(true),
      /** Com ritmos bem diferentes: descansados e exaustos, andando e correndo. */
      add: (i: number) => Object.assign(world.add(someone, [100, 10, 50, 10][i % 4])!, { running: i % 3 === 0 }),
    };
  }
  const next = (task: string) => tasks[(tasks.indexOf(task) + 1) % tasks.length];

  it.each([1, 2, 3, 4, 5, 6])('com %i Red(s), todos passam pelos seis postos, em ordem, sem dividir nenhum nem travar', (count) => {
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
    const team = Array.from({ length: 6 }, () => Object.assign(add(0), { running: false }));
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
    const team = [5, 6, 2, 7, 8, 9].map(withPoints);
    team.forEach(send);
    run(world, 800);
    const newcomer = withPoints(1);
    send(newcomer);
    expect(team.map(({ activity }) => activity === work)).toEqual([true, true, false, true, true, true]);
    run(world, 900);
    const now = team.filter((_, i) => i !== 2).concat(newcomer);
    expect(new Set(now.map(({ spot }) => spot)).size).toBe(6);
    const before = now.map(({ walked }) => walked);
    run(world, 900);
    now.forEach(({ walked }, i) => expect(walked).toBeGreaterThan(before[i]! + 500));
  });

  it('enquanto alguém ainda vem de longe, os outros não param', () => {
    const { world, send, add } = workshop();
    const team = Array.from({ length: 5 }, (_, i) => add(i));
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
