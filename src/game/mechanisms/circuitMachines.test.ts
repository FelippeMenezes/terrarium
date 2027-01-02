import { describe, expect, it } from 'vitest';
import { Layout } from '../../sim/aquarium/layout.ts';
import { readPlan } from '../../sim/aquarium/readPlan.ts';
import { CIRCUIT, CIRCUIT_POSTS, TIRE_STAND } from '../../sim/furniture/index.ts';
import type { Tires } from '../../sim/world/tires.ts';
import { LANDED } from '../../sim/world/tires.ts';
import { circuitUnitsOf, FLIP, handHeight, moveCircuit, ropeAt, tireAt, tireFace, tirePlace, WAVES } from './circuitMachines.ts';
import { CircuitShapes } from './circuitShapes.ts';

const { tire, anchor, rope } = CIRCUIT;
const [FRAME, TURN] = [1000 / 60, 5];
const unitOf = () => circuitUnitsOf(new Layout(readPlan(['i|q'])))[0]!;
type Unit = ReturnType<typeof unitOf>;
const thrower = (unit: Unit, side: -1 | 1, elapsed: number) => (
  { spot: 'flip' as const, state: 'doing' as const, targetX: unit.x + tire.x + side * TIRE_STAND, targetFloor: unit.floor, moduleAt: unit.x, elapsed });
const puller = (unit: Unit, elapsed: number) => (
  { spot: 'ropes' as const, state: 'doing' as const, targetX: unit.x + CIRCUIT_POSTS.ropes.x, targetFloor: unit.floor, moduleAt: unit.x, elapsed });

describe('o pneu', () => {
  it('sai deitado de um lado, passa em pé pelo meio e para deitado do outro, antes de a simulação trocar o lado dele', () => {
    expect([tireAt(0), tireAt(FLIP.upright), tireAt(LANDED), tireAt(1)]).toEqual([0, 0.5, 1, 1]);
    expect(tirePlace(0)).toMatchObject({ x: -tire.lying, y: tire.wide / 2 });
    expect(tirePlace(0.5).x).toBeCloseTo(0);
    expect(tirePlace(0.5).y).toBeCloseTo(tire.radius);
    expect(tirePlace(1).x).toBeCloseTo(tire.lying);
    expect(tirePlace(1).y).toBeCloseTo(tire.wide / 2);
  });

  it('nunca entra no chão, não salta de lugar, e a ida e a volta são espelhadas', () => {
    let before = tirePlace(0);
    for (let part = 0; part <= 1; part += 0.005) {
      const { x, y, angle } = tirePlace(part);
      const lowest = y - Math.abs(Math.cos(angle)) * (tire.wide / 2) - Math.abs(Math.sin(angle)) * tire.radius;
      expect(lowest).toBeCloseTo(0, 5);
      expect(Math.hypot(x - before.x, y - before.y)).toBeLessThan(1);
      expect(tirePlace(1 - part).x).toBeCloseTo(-x, 5);
      before = tirePlace(part);
    }
  });

  it('a face que o Red empurra não salta quando ele fica em pé', () => {
    const [a, b] = [tireFace(0.5, 0.8), tireFace(0.5001, 0.8)];
    expect(Math.hypot(a.ahead - b.ahead, a.y - b.y)).toBeLessThan(0.1);
  });
});

describe('a corda', () => {
  it('sai das mãos, chega ao pitão e nunca entra no chão', () => {
    for (let cycle = 0; cycle < 1; cycle += 0.05) for (const side of [1, -1]) for (const held of [0, 0.5, 1]) {
      expect(ropeAt(0, side, cycle, 1).y).toBeCloseTo(handHeight(cycle, side), 5);
      const end = ropeAt(1, side, cycle, held);
      expect(Math.hypot(end.x - anchor.x, end.y - anchor.y, end.depth - anchor.depth)).toBeLessThan(2);
      for (let along = 0; along <= 1; along += 0.05) expect(ropeAt(along, side, cycle, held).y).toBeGreaterThanOrEqual(rope.radius);
    }
  });

  it('largada, fica no chão, sem onda nenhuma', () => {
    for (let along = 0; along < 0.9; along += 0.1) for (const cycle of [0, 0.3]) expect(ropeAt(along, 1, cycle, 0).y).toBeCloseTo(rope.radius);
  });

  it('as ondas de uma série se fecham', () => expect(Number.isInteger(WAVES)).toBe(true));
});

describe('os dois juntos', () => {
  it('seguem o relógio de quem treina, para os dois lados', () => {
    for (const side of [-1, 1] as const) {
      const unit = unitOf();
      moveCircuit([unit], [thrower(unit, side, 1.9), puller(unit, 1.9)], new Map(), FRAME, TURN);
      expect(unit.tire).toBeCloseTo(side < 0 ? tireAt(0.38) : 1 - tireAt(0.38));
      expect(unit.cycle).toBeCloseTo((0.38 * WAVES) % 1);
    }
  });

  it('quem acaba antes do parceiro não joga o pneu de novo', () => {
    const unit = unitOf();
    moveCircuit([unit], [thrower(unit, -1, 6.9)], new Map(), FRAME, TURN);
    expect(unit.tire).toBe(1);
  });

  it('largado no meio, o pneu volta para o lado que a simulação diz, e a corda cai', () => {
    for (const [side, rest] of [[-1, 0], [1, 1]] as const) {
      const unit = unitOf();
      const tires: Tires = new Map([[`${unit.floor}/${unit.x}`, side]]);
      for (let now = 0; now < 1.9; now += 1 / 60) moveCircuit([unit], [thrower(unit, side, now), puller(unit, now)], tires, FRAME, TURN);
      expect(unit.held).toBe(1);
      for (let i = 0; i < 90; i++) moveCircuit([unit], [], tires, FRAME, TURN);
      expect([unit.tire, unit.held]).toEqual([rest, 0]);
      expect(moveCircuit([unit], [], tires, FRAME, TURN)).toBe(false);
    }
  });

  it('os pedaços da corda se emendam', () => {
    const shapes = new CircuitShapes();
    const { ropes } = shapes.placed({ tire: 0, held: 1, cycle: 0.3 });
    ropes.slice(0, 13).forEach(({ at, turn }, i) => {
      const next = ropes[i + 1]!.at;
      expect(Math.hypot(at.x + turn[0][1] - next.x, at.y + turn[1][1] - next.y, at.depth - turn[2][1] - next.depth)).toBeLessThan(0.001);
    });
  });
});
