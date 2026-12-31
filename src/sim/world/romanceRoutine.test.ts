import { describe, expect, it } from 'vitest';
import { Layout } from '../aquarium/layout.ts';
import { readPlan } from '../aquarium/readPlan.ts';
import { BUNK, bedsOf } from '../furniture/index.ts';
import { ROMANCE } from '../residents/romance.ts';
import { clothesFor, type Gender, type Slot } from '../residents/wardrobe.ts';
import type { Look, Resident } from '../types.ts';
import { run, someone } from './testHelpers.ts';
import { middleOf } from './WorldState.ts';
import { World } from './World.ts';

/** O visual do Red dos testes, com roupas que sirvam a este gênero. */
const lookOf = (gender: Gender): Look => {
  const wear = (slot: Slot) => ({ item: clothesFor(slot, gender)[0]!, color: '#000' });
  return { ...someone.look, gender, outfit: { top: wear('top'), bottom: wear('bottom'), shoes: wear('shoes') } };
};

/** Um quarto deste tamanho, com uma sala vazia ao lado e outra embaixo. */
function bedroom(modules: 1 | 2 | 3, seed = 31) {
  const world = new World(seed, new Layout(readPlan([`i${'s'.repeat(modules)}|i`, `i${'i'.repeat(modules)}|i`])));
  const room = world.layout.rooms.find(({ activity }) => activity === 'bedroom')!;
  const other = world.layout.rooms.find(({ activity, floor }) => activity === 'idle' && floor === 1)!;
  return {
    world,
    room,
    beds: bedsOf(modules).map(({ x }) => middleOf(room) + x),
    add: (gender: Gender, energy = 100) => world.add({ ...someone, look: lookOf(gender) }, energy)!,
    send: ({ id }: Resident) => expect(world.send(id, middleOf(room), room.floor)).toBe(true),
    sendAway: ({ id }: Resident) => expect(world.send(id, middleOf(other), other.floor)).toBe(true),
    until: (done: () => boolean) => {
      for (let i = 0; i < 3000 && !done(); i++) world.step();
      expect(done()).toBe(true);
    },
  };
}

describe('no quarto, por ordem do jogador', () => {
  it('fica à toa, muda de lugar e não sai mais, até ser mandado a outra sala', () => {
    const { world, room, add, send, sendAway } = bedroom(2);
    const [resident, passerBy] = [add('male'), add('male')];
    send(resident);
    run(world, 800);
    const places = new Set<number>();
    for (let i = 0; i < 5000; i++) {
      world.step();
      expect(world.layout.roomAt(resident.x, resident.floor)).toBe(room);
      expect(resident).toMatchObject({ activity: 'bedroom', romance: null });
      if (resident.state === 'doing') places.add(resident.x);
    }
    expect(places.size).toBeGreaterThan(20);
    expect(passerBy.activity).not.toBe('bedroom');
    sendAway(resident);
    expect(resident.activity).toBe('idle');
  });

  it('dois do mesmo gênero, ou quem só está de passagem, não formam casal', () => {
    const { world, add, send } = bedroom(1);
    [add('female'), add('female')].forEach(send);
    // Este continua à toa por conta própria, e passa pelo quarto
    add('male');
    for (let i = 0; i < 6000; i++) {
      world.step();
      expect(world.residents.every(({ romance }) => !romance)).toBe(true);
    }
  });

  it('um casal conversa, se beija e sobe junto na primeira cama; ela sai grávida, e os dois ficam no quarto', () => {
    const { world, room, beds, add, send, until } = bedroom(1);
    // Ritmos diferentes: um chega antes e espera o outro
    const [man, woman] = [add('male', 10), add('female')];
    [man, woman].forEach(send);
    until(() => man.romance !== null);
    expect([man.romance!.partner, woman.romance!.partner]).toEqual([woman.id, man.id]);
    expect([man.romance!.bunk, woman.romance!.bunk]).toEqual([beds[0], beds[0]]);
    until(() => man.elapsed > 0 && man.spot === 'bedside');
    let steps = 1;
    while (man.romance) {
      const { depth } = man;
      expect(woman.elapsed).toBe(man.elapsed);
      expect(Math.abs(man.x - woman.x)).toBe(32);
      expect(woman.look.pregnant ?? false).toBe(man.elapsed >= ROMANCE.hidden.to);
      if (man.elapsed <= ROMANCE.climbIn.from) expect(depth).toBe(BUNK.standing);
      if (man.elapsed >= ROMANCE.hidden.from && man.elapsed <= ROMANCE.hidden.to) expect(depth).toBeGreaterThan(BUNK.front + 30);
      world.step();
      expect(Math.abs(man.depth - depth)).toBeLessThan(10);
      // O desenho parte do passo anterior: nenhum dos dois pode pular
      expect([man.previousDepth, woman.previousDepth]).toEqual([depth, depth]);
      steps++;
    }
    expect(steps / 10).toBeCloseTo(ROMANCE.seconds, 0);
    expect(woman.romance).toBeNull();
    expect(man.look.pregnant).toBeUndefined();
    // Com ela grávida, não recomeça
    for (let i = 0; i < 3000; i++) {
      world.step();
      for (const one of [man, woman]) {
        expect(world.layout.roomAt(one.x, one.floor)).toBe(room);
        expect(one).toMatchObject({ activity: 'bedroom', romance: null });
      }
    }
  });

  it.each([1, 2, 3] as const)('com %i módulo(s), cada casal fica com a cama livre mais à esquerda, e quem sobra espera', (modules) => {
    const { world, beds, add, send } = bedroom(modules);
    const couples = beds.length + 1;
    const everyone = Array.from({ length: couples * 2 }, (_, i) => add(i % 2 ? 'male' : 'female'));
    everyone.forEach(send);
    const used: number[] = [];
    for (let i = 0; i < 3000; i++) {
      const before = new Set(everyone.map(({ romance }) => romance?.bunk));
      world.step();
      const now = [...new Set(everyone.flatMap(({ romance }) => romance?.bunk ?? []))];
      for (const bunk of now) {
        // Uma cama nunca tem mais de um casal
        expect(everyone.filter(({ romance }) => romance?.bunk === bunk)).toHaveLength(2);
        if (before.has(bunk)) continue;
        used.push(bunk);
        for (const further of beds.filter((x) => x < bunk)) expect(now).toContain(further);
      }
    }
    expect(used[0]).toBe(beds[0]);
    expect(everyone.filter(({ look }) => look.pregnant)).toHaveLength(couples);
  });

  it('quem é chamado durante a conversa vai na hora, e o outro volta a ficar à toa no quarto', () => {
    const { world, add, send, sendAway, until } = bedroom(1);
    const [man, woman] = [add('male'), add('female')];
    [man, woman].forEach(send);
    until(() => man.elapsed > 1 && man.spot === 'bedside');
    sendAway(woman);
    expect(woman).toMatchObject({ activity: 'idle', romance: null });
    expect(man).toMatchObject({ activity: 'bedroom', romance: null, spot: null });
    run(world, 600);
    expect(woman.look.pregnant).toBeUndefined();
    // E pode formar outro casal
    const another = add('female');
    send(another);
    until(() => !!another.look.pregnant);
  });

  it('quem é chamado dentro da cama desce antes, sem gravidez, e só então vai', () => {
    const { world, room, add, send, sendAway, until } = bedroom(1);
    const [man, woman] = [add('male'), add('female')];
    [man, woman].forEach(send);
    until(() => man.elapsed > ROMANCE.hidden.from + 1 && man.spot === 'bedside');
    sendAway(woman);
    expect(woman.romance).not.toBeNull();
    until(() => woman.romance === null);
    // Neste mesmo passo ela já começou a andar
    expect(woman.previousDepth).toBe(BUNK.standing);
    expect([woman.activity, man.activity]).toEqual(['idle', 'bedroom']);
    expect(woman.look.pregnant).toBeUndefined();
    until(() => world.layout.roomAt(woman.x, woman.floor) !== room);
  });
});
