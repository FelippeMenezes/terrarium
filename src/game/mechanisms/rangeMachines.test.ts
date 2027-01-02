import { describe, expect, it } from 'vitest';
import { Layout } from '../../sim/aquarium/layout.ts';
import { readPlan } from '../../sim/aquarium/readPlan.ts';
import { RANGE, RANGE_POSTS, RANGE_TASKS, type RangeTask } from '../../sim/furniture/index.ts';
import { ROUND_SECONDS } from '../../sim/world/settings.ts';
import { holeOf, inLane, kickAt, moveRange, muzzleOf, PATTERNS, raisedAt, rangeUnitsOf, SHOTS, SPIN, viewOf } from './rangeMachines.ts';
import { RangeShapes } from './rangeShapes.ts';

const unitOf = () => rangeUnitsOf(new Layout(readPlan(['i|t'])))[0]!;
const visitor = (unit: ReturnType<typeof unitOf>, spot: RangeTask, elapsed: number) => (
  { spot, state: 'doing' as const, targetX: unit.x + RANGE_POSTS[spot].x, targetFloor: unit.floor, elapsed });
const FRAME = 1000 / 60;
const { target } = RANGE;

describe('os alvos do estande de tiro', () => {
  it.each(RANGE_TASKS)('%s: só se atira com a arma erguida, e antes de o alvo virar', (task) => {
    for (const at of SHOTS[task]) {
      expect(raisedAt(task, at)).toBe(1);
      expect(raisedAt(task, at + 0.05)).toBe(1);
      expect(at).toBeLessThan(SPIN.from - 0.1);
      expect(kickAt(task, at - 0.001)).toBeLessThan(0.05);
      expect(kickAt(task, at + 0.012)).toBeGreaterThan(0.95);
    }
    expect([raisedAt(task, 0), raisedAt(task, 1)]).toEqual([0, 0]);
  });

  it('todo furo cai no peito da silhueta, e a mesma rodada tem sempre os mesmos', () => {
    for (const task of RANGE_TASKS) for (let pattern = 0; pattern < PATTERNS; pattern++) for (let i = 0; i < 3; i++) {
      const { x, y } = holeOf(task, pattern, i);
      expect(Math.hypot(x, y - target.bull)).toBeLessThan(13);
      expect(holeOf(task, pattern + PATTERNS, i)).toEqual({ x, y });
    }
  });

  it('a cada tiro, um furo a mais; e, depois da meia-volta, o alvo está limpo', () => {
    const unit = unitOf();
    const seen: number[] = [];
    for (let now = 0; now < ROUND_SECONDS; now += 1 / 60) {
      moveRange([unit], [visitor(unit, 'rifle', now)], FRAME);
      const { holes } = viewOf('rifle', unit.lanes.rifle);
      if (seen.at(-1) !== holes.length) seen.push(holes.length);
    }
    expect(seen).toEqual([0, 1, 2, 3, 0]);
  });

  it('a cada tiro, o alvo balança e para, e só o rifle solta clarão', () => {
    for (const task of RANGE_TASKS) {
      const at = (seconds: number) => viewOf(task, { t: SHOTS[task][2]! + seconds / ROUND_SECONDS, pattern: 1, hits: 3, firing: true });
      expect(Math.abs(at(0.12).sway)).toBeGreaterThan(0.05);
      expect(Math.abs(at(1.3).sway)).toBeLessThan(0.005);
      expect([at(0.02).flash, at(0.2).flash]).toEqual([task === 'rifle', false]);
      // O clarão sai da boca do cano
      const { flash } = new RangeShapes().placed(task, at(0.02));
      if (task === 'rifle') expect(flash[0]!.at.x).toBeCloseTo(RANGE_POSTS[task].x + inLane(muzzleOf(task, kickAt(task, SHOTS[task][2]! + 0.02 / ROUND_SECONDS))).x, 6);
      else expect(flash).toEqual([]);
    }
  });

  it('se o Red sai no meio, não há mais tiro, e o alvo ainda vira e fica limpo', () => {
    const unit = unitOf();
    const until = (SHOTS.bow[0]! + 0.02) * ROUND_SECONDS;
    for (let now = 0; now <= until; now += 1 / 60) moveRange([unit], [visitor(unit, 'bow', now)], FRAME);
    expect(unit.lanes.bow.hits).toBe(1);
    expect(moveRange([unit], [], FRAME)).toBe(true);
    const after = viewOf('bow', unit.lanes.bow);
    expect([after.flash, after.sway, after.holes.length]).toEqual([false, 0, 1]);
    for (let i = 0; i < 60; i++) moveRange([unit], [], FRAME);
    expect(unit.lanes.bow).toMatchObject({ t: null, hits: 0 });
    expect(moveRange([unit], [], FRAME)).toBe(false);
  });

  it('na sala grande há três módulos, e um não mexe no outro', () => {
    const units = rangeUnitsOf(new Layout(readPlan(['i|ttt'])));
    expect(units).toHaveLength(3);
    moveRange(units, [visitor(units[1]!, 'bow', 3)], FRAME);
    expect(units.map(({ lanes }) => lanes.bow.t)).toEqual([null, 0.5, null]);
  });

  it('uma raia não mexe na outra, nem quem está em outro andar', () => {
    const unit = unitOf();
    moveRange([unit], [visitor(unit, 'rifle', 3), { ...visitor(unit, 'bow', 3), targetFloor: unit.floor + 1 }], FRAME);
    expect([unit.lanes.rifle.t, unit.lanes.bow.t]).toEqual([0.5, null]);
  });
});
