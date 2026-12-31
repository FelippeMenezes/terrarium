import { describe, expect, it } from 'vitest';
import { Layout } from '../aquarium/layout.ts';
import { readPlan } from '../aquarium/readPlan.ts';
import { HATCH } from '../furniture/index.ts';
import { FULL_ENERGY } from '../residents/mood.ts';
import { isOutside } from './arrivals.ts';
import { ARRIVAL_SECONDS, HATCH_SECONDS, MAX_RESIDENTS } from './settings.ts';
import { run, someone } from './testHelpers.ts';
import { World } from './World.ts';

const layout = () => new Layout(readPlan(['nnn|i', 'iii|g']));
/** Um aquário em que chega gente sozinha. */
const receiving = () => new World(5, layout(), (position) => ({ ...someone, name: `Nº ${position}` }));
const steps = (seconds: number) => Math.round(seconds * 10);

describe('chegada dos Reds', () => {
  it('chega um a cada 5 minutos (regra do dono)', () => {
    const world = receiving();
    world.add(someone);
    run(world, steps(ARRIVAL_SECONDS) - 2);
    expect(world.residents).toHaveLength(1);
    run(world, 4);
    expect(world.residents.map(({ name }) => name)).toEqual(['Teste', 'Nº 1']);
    run(world, steps(ARRIVAL_SECONDS));
    expect(world.residents).toHaveLength(3);
  });

  it('com o aquário cheio, ninguém chega, e a tampa não abre', () => {
    const world = receiving();
    for (let i = 0; i < MAX_RESIDENTS; i++) world.add(someone);
    world.untilArrival = 0.1;
    run(world, 20);
    expect([world.residents.length, world.hatch.open]).toEqual([MAX_RESIDENTS, 0]);
    expect(world.untilArrival).toBeGreaterThan(ARRIVAL_SECONDS - 5);
  });

  it('quem chega espera a tampa abrir, entra a pé, e ela se fecha depois', () => {
    const world = new World(5, layout());
    const resident = world.bring(someone)!;
    expect(resident.energy).toBe(FULL_ENERGY);
    run(world, steps(HATCH_SECONDS) - 2);
    expect(isOutside(resident)).toBe(true);
    let widest = 0;
    for (let i = 0; i < 100 && resident.entering; i++) {
      const { x } = resident;
      world.step();
      // Nunca aparece de repente do lado de dentro
      expect(resident.x - x).toBeLessThan(15);
      if (!isOutside(resident) && resident.entering) expect(world.hatch.open).toBe(1);
      widest = Math.max(widest, world.hatch.open);
    }
    expect([widest, resident.x, resident.depth]).toEqual([1, HATCH.inside, HATCH.depth]);
    run(world, steps(HATCH_SECONDS) + 2);
    expect(world.hatch.open).toBe(0);
    expect(world.layout.roomAt(resident.x, 0)).toBe(world.layout.entrance);
  });

  it('se vários chegam juntos, passam um de cada vez, e a tampa espera por todos', () => {
    const world = new World(5, layout());
    const group = Array.from({ length: 5 }, () => world.bring(someone)!);
    let opened = false;
    for (let i = 0; i < 600 && group.some(({ entering }) => entering); i++) {
      world.step();
      expect(group.filter((one) => one.entering && !isOutside(one)).length).toBeLessThanOrEqual(1);
      opened ||= world.hatch.open === 1;
      if (opened && group.some(({ entering }) => entering)) expect(world.hatch.open).toBe(1);
    }
    expect(group.every(({ entering }) => !entering)).toBe(true);
  });

  it('quem recebe uma ordem antes de entrar passa pela tampa e só então obedece', () => {
    const world = new World(5, layout());
    const resident = world.bring(someone)!;
    const wheels = world.layout.rooms.find(({ activity }) => activity === 'generate')!;
    expect(world.send(resident.id, wheels.left + 1, wheels.floor)).toBe(true);
    run(world, 20);
    expect(isOutside(resident)).toBe(true);
    run(world, 600);
    expect([resident.spot, resident.state, Math.round(resident.floor)]).toEqual(['wheel', 'doing', 1]);
  });

  it('em um aquário sem entrada, já aparece dentro', () => {
    const world = new World(5, new Layout(readPlan(['i|i'])));
    expect(world.bring(someone)).toMatchObject({ entering: false, state: 'doing' });
  });
});
