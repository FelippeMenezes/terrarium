import { describe, expect, it } from 'vitest';
import { Layout, type Room } from '../aquarium/layout.ts';
import { readPlan } from '../aquarium/readPlan.ts';
import { BUNK, CLOSET, closetsOf, spotsOf } from '../furniture/index.ts';
import { CHANGE } from '../residents/changing.ts';
import { PAJAMAS } from '../residents/wardrobe.ts';
import type { Resident } from '../types.ts';
import { MAX_RESIDENTS } from './settings.ts';
import { crowded, someone } from './testHelpers.ts';
import { World } from './World.ts';

describe('dormir e trocar de roupa', () => {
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
    for (
      let i = 0;
      i < 40000 && !(resident.changing === 'daywear' && resident.elapsed > CHANGE.dress && resident.state === 'doing');
      i++
    )
      world.step();
    const { outfit } = resident.look;
    expect(outfit).toBe(resident.dayOutfit);
    expect(world.send(resident.id, idle.left + idle.width / 2, 0)).toBe(true);
    for (let i = 0; i < 20000 && resident.state !== 'doing'; i++) world.step();
    expect(world.layout.roomAt(resident.x, resident.floor)).toBe(idle);
    expect(resident.look.outfit).toBe(outfit);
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
});
