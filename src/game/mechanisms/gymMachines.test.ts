import { describe, expect, it } from 'vitest';
import { Layout } from '../../sim/aquarium/layout.ts';
import { readPlan } from '../../sim/aquarium/readPlan.ts';
import { GYM, GYM_POSTS, type GymTask } from '../../sim/furniture/index.ts';
import { barAt, gymUnitsOf, handleAt, moveGym } from './gymMachines.ts';
import { GymShapes } from './gymShapes.ts';

const unitOf = () => gymUnitsOf(new Layout(readPlan(['i|m'])))[0]!;
const visitor = (unit: ReturnType<typeof unitOf>, spot: GymTask, elapsed: number) => (
  { spot, state: 'doing' as const, targetX: unit.x + GYM_POSTS[spot].x, targetFloor: unit.floor, elapsed });
const [FRAME, TURN] = [1000 / 60, 5];
const { bar, handle, weights, tower } = GYM;

/** Quantas vezes a curva chega ao fundo. */
function timesAt(low: number, at: (t: number) => number): number {
  let [times, inside] = [0, false];
  for (let t = 0; t <= 1; t += 0.002) {
    const near = at(t) < low + 1;
    if (near && !inside) times++;
    inside = near;
  }
  return times;
}

describe('os aparelhos da academia', () => {
  it('cada série termina como começou e tem três repetições', () => {
    expect([barAt(0), barAt(1)]).toEqual([bar.rest, bar.rest]);
    expect([handleAt(0), handleAt(1)]).toEqual([handle.top, handle.top]);
    expect([timesAt(bar.low, barAt), timesAt(handle.low, handleAt)]).toEqual([3, 3]);
  });

  it('o barbante não estica: o que o pegador desce, os pesos sobem', () => {
    const shapes = new GymShapes();
    const at = (grip: number) => shapes.placed({ bar: bar.rest, handle: grip }).puller.filter(({ part }) => part === shapes.eraser).map(({ at: { y } }) => y);
    const [down, up] = [at(handle.top), at(handle.low)];
    const resting = weights.count - weights.lifted;
    down.forEach((y, i) => expect(up[i]! - y).toBeCloseTo(i < resting ? 0 : handle.top - handle.low, 6));
  });

  it('os barbantes vão das peças até as roldanas', () => {
    const shapes = new GymShapes();
    for (const grip of [handle.low, handle.up, handle.top]) {
      const strings = shapes.placed({ bar: bar.rest, handle: grip }).puller.filter(({ part }) => part === shapes.string);
      expect(strings).toHaveLength(2);
      for (const { at, turn } of strings) expect(at.y + turn[1]![1]!).toBeCloseTo(tower.pulley, 6);
    }
  });

  it('segue o relógio de quem treina; e, se ele vai embora no meio, tudo volta ao descanso sozinho', () => {
    const unit = unitOf();
    const until = 6.7;
    for (let now = 0; now <= until; now += 1 / 60) {
      moveGym([unit], (['lift', 'pull'] as const).map((spot) => visitor(unit, spot, now)), FRAME, TURN);
      expect([unit.bar, unit.handle]).toEqual([barAt((now / TURN) % 1), handleAt((now / TURN) % 1)]);
    }
    expect(moveGym([unit], [], FRAME, TURN)).toBe(true);
    for (let i = 0; i < 90; i++) moveGym([unit], [], FRAME, TURN);
    expect([unit.bar, unit.handle]).toEqual([bar.rest, handle.top]);
    expect(moveGym([unit], [], FRAME, TURN)).toBe(false);
  });

  it('cada módulo tem os seus aparelhos, e só se mexem os de quem está nele', () => {
    const units = gymUnitsOf(new Layout(readPlan(['mmm|i'])));
    expect(units).toHaveLength(3);
    moveGym(units, [visitor(units[1]!, 'lift', 1.1)], FRAME, TURN);
    expect(units.map((unit) => unit.bar)).toEqual([bar.rest, barAt(1.1 / TURN), bar.rest]);
  });

  it('ninguém de outra sala mexe nestes aparelhos', () => {
    const unit = unitOf();
    moveGym([unit], [{ ...visitor(unit, 'lift', 1.1), targetFloor: unit.floor + 1 }], FRAME, TURN);
    expect(unit.bar).toBe(bar.rest);
  });
});
