import { describe, expect, it } from 'vitest';
import { pregnant } from '../residents/romance.ts';
import { isRunning, runSpeed, walkSpeed, wheelSpeed } from './pace.ts';
import { crowded, someone } from './testHelpers.ts';

/** O maior passo que ele dá em 40 segundos. */
function strideWith(energy: number, running: boolean, expecting = false): number {
  const world = crowded(3);
  const resident = world.add(someone, energy)!;
  resident.running = running;
  if (expecting) resident.look = pregnant(resident.look);
  let longest = 0;
  for (let i = 0; i < 400; i++) {
    const { walked } = resident;
    world.step();
    longest = Math.max(longest, resident.walked - walked);
  }
  return longest;
}

describe('velocidade', () => {
  it.each([false, true])('o exausto é 20%% mais lento (correndo: %s)', (running) => {
    expect(strideWith(50, running)).toBeCloseTo(strideWith(100, running));
    expect(strideWith(10, running)).toBeCloseTo(strideWith(100, running) * 0.8);
  });

  it('a grávida nunca corre, nem na roda de hamster (regra do dono)', () => {
    const resident = crowded(3).add(someone, 100)!;
    resident.running = true;
    expect(isRunning(resident)).toBe(true);
    expect(wheelSpeed(resident)).toBe(runSpeed(resident));
    resident.look = pregnant(resident.look);
    expect(isRunning(resident)).toBe(false);
    expect(wheelSpeed(resident)).toBe(walkSpeed(resident));
    expect(strideWith(100, true, true)).toBeCloseTo(strideWith(100, false));
  });

  it.each([1, 2, 12, 200])('entre %i Reds, metade corre e metade anda', (count) => {
    const world = crowded(3);
    for (let i = 0; i < count; i++) world.add(someone);
    const runners = world.residents.filter(({ running }) => running).length;
    expect(Math.abs(runners - count / 2)).toBeLessThanOrEqual(1);
  });
});
