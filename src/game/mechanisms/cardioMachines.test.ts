import { describe, expect, it } from 'vitest';
import { Layout } from '../../sim/aquarium/layout.ts';
import { readPlan } from '../../sim/aquarium/readPlan.ts';
import { CARDIO, CARDIO_POSTS, type CardioTask } from '../../sim/furniture/index.ts';
import { wheelSpeed } from '../../sim/world/pace.ts';
import { CARDIO_SECONDS } from '../../sim/world/settings.ts';
import { beltAt, cardioUnitsOf, crankAt, driftAt, LOOP, moveCardio } from './cardioMachines.ts';

const unitsOf = (letters = 'k') => cardioUnitsOf(new Layout(readPlan([`i|${letters}`])));
const visitor = (unit: ReturnType<typeof unitsOf>[number], spot: CardioTask, elapsed: number, pregnant = false) => ({
  spot, state: 'doing' as const, targetX: unit.x + CARDIO_POSTS[spot].x, targetFloor: unit.floor, elapsed, energy: 90, running: true,
  look: { pregnant } as Parameters<typeof driftAt>[1]['look'],
});
const FRAME = 1000 / 60;

describe('os aparelhos da sala de cardio', () => {
  it('o recuo e o pique de quem corre se repetem sem salto, e ele nunca sai da tira; a grávida não recua', () => {
    const { look } = visitor(unitsOf()[0]!, 'treadmill', 0);
    expect(driftAt(0, { look })).toBe(0);
    expect(driftAt(CARDIO_SECONDS - 0.001, { look })).toBeCloseTo(0, 2);
    for (let t = 0; t < CARDIO_SECONDS * 2; t += 0.05) {
      expect(Math.abs(driftAt(t, { look }))).toBeLessThan(CARDIO.treadmill.half - 25);
      expect(driftAt(t, { look: { ...look, pregnant: true } })).toBe(0);
    }
  });

  it('o pé não patina: a tira anda o mesmo que as pernas, menos o que o corpo avança', () => {
    const unit = unitsOf()[0]!;
    // Até a tira pegar velocidade
    for (let now = 0; now < 2; now += 1 / 60) moveCardio([unit], [visitor(unit, 'treadmill', now)], FRAME);
    for (let now = 2; now < 12; now += 1 / 60) {
      const before = { belt: unit.belt, drift: unit.drift };
      const runner = visitor(unit, 'treadmill', now);
      moveCardio([unit], [runner], FRAME);
      const moved = (unit.belt - before.belt + LOOP) % LOOP;
      expect(moved + unit.drift - before.drift).toBeCloseTo(wheelSpeed(runner) / 60, 1);
    }
  });

  it('os pedais só giram para a frente, sem salto entre uma série e outra', () => {
    for (let t = 0; t < CARDIO_SECONDS * 3; t += 1 / 60) {
      const step = crankAt(t + 1 / 60, { energy: 90 }) - crankAt(t, { energy: 90 });
      expect(step).toBeGreaterThan(0);
      expect(step).toBeLessThan(0.05);
    }
    expect(crankAt(7, { energy: 10 })).toBeCloseTo(crankAt(7, { energy: 90 }) * 0.8, 6);
  });

  it('quando ele desce, a tira freia e os pedais param no fim da volta', () => {
    const unit = unitsOf()[0]!;
    for (let now = 0; now < 3.3; now += 1 / 60) moveCardio([unit], [visitor(unit, 'treadmill', now), visitor(unit, 'bike', now)], FRAME);
    expect(unit.riding).toBe(true);
    for (let i = 0; i < 240; i++) moveCardio([unit], [], FRAME);
    expect([unit.speed, unit.crank % 1, unit.riding]).toEqual([0, 0, false]);
    expect(moveCardio([unit], [], FRAME)).toBe(false);
  });

  it('cada módulo tem os seus, e só se mexem os de quem está nele', () => {
    const units = unitsOf('kkk');
    expect(units).toHaveLength(3);
    moveCardio(units, [visitor(units[1]!, 'bike', 1.1)], FRAME);
    expect(units.map(({ crank }) => crank > 0)).toEqual([false, true, false]);
  });

  it('a tira dá a volta nos rolos sem falha', () => {
    for (let s = 0; s < LOOP; s += 0.5) {
      const [a, b] = [beltAt(s), beltAt(s + 0.5)];
      if (a && b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(0.51);
    }
  });
});
