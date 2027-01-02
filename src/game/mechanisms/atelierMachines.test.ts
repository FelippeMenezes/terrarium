import { describe, expect, it } from 'vitest';
import { Layout } from '../../sim/aquarium/layout.ts';
import { readPlan } from '../../sim/aquarium/readPlan.ts';
import { ATELIER, ATELIER_POSTS, type AtelierTask } from '../../sim/furniture/index.ts';
import { atelierUnitsOf, GLOW_PARTS, glowAt, gapeAt, moveAtelier, needleDrop, partGlow, ringAt, SNIPS, STITCHES, stitchesAt } from './atelierMachines.ts';
import { AtelierShapes } from './atelierShapes.ts';
import { onPlace } from './SolidBuilder.ts';

const unitOf = () => atelierUnitsOf(new Layout(readPlan(['i|aaa'])))[0]!;
const visitor = (unit: ReturnType<typeof unitOf>, spot: AtelierTask, elapsed: number) => (
  { spot, state: 'doing' as const, targetX: unit.x + ATELIER_POSTS[spot].x, targetFloor: unit.floor, elapsed });
const [FRAME, TURN] = [1000 / 60, 5];

describe('o que se mexe no ateliê', () => {
  it('cada movimento termina como começou, porque se repete', () => {
    expect([gapeAt(0), gapeAt(1)]).toEqual([1, 1]);
    expect(Math.min(...Array.from({ length: 50 }, (_, i) => gapeAt(i / 50)))).toBe(0);
    expect([stitchesAt(0), stitchesAt(1)]).toEqual([0, STITCHES]);
    expect(Number.isInteger(STITCHES)).toBe(true);
    expect([glowAt(0), glowAt(1)]).toEqual([0, 0]);
    expect(glowAt(0.6)).toBe(GLOW_PARTS);
  });

  it('o traje acende de baixo para cima, uma parte por vez', () => {
    for (let glow = 0; glow <= GLOW_PARTS; glow += 0.1) for (let part = 1; part < GLOW_PARTS; part++) {
      if (partGlow(glow, part) > 0) expect(partGlow(glow, part - 1)).toBeCloseTo(1, 6);
    }
  });

  it('a agulha atravessa o pano, sem furar a chapa até embaixo, e a haste nunca sai da cabeça da máquina', () => {
    const shapes = new AtelierShapes();
    const ys = (stitches: number) => {
      const needle = shapes.placed({ gape: 0, stitches, glow: 0 }).machine[0]!;
      const all = shapes.indices.slice(needle.part.first, needle.part.first + needle.part.count);
      return all.map((v) => needle.at.y + shapes.numbers[v * 3 + 1]!);
    };
    const { machine } = ATELIER;
    expect(needleDrop(0.5)).toBeCloseTo(ATELIER.needle.travel, 6);
    expect(Math.min(...ys(0))).toBeGreaterThan(machine.plate + 4);
    expect(Math.min(...ys(0.5))).toBeLessThan(machine.plate + 3);
    expect(Math.max(...ys(0.5))).toBeGreaterThan(machine.head);
    expect(Math.max(...ys(0))).toBeLessThan(machine.height);
  });

  it('a argola desenhada fica onde a mão a procura, aberta ou fechada', () => {
    const shapes = new AtelierShapes();
    const { handle, ring } = ATELIER.scissors;
    for (const gape of [0, 0.5, 1]) shapes.placed({ gape, stitches: 0, glow: 0 }).scissors.forEach((half, i) => {
      const side = i ? -1 : 1;
      const at = onPlace(half, Math.sqrt(handle ** 2 - ring ** 2), side * ring, 0);
      const wanted = ringAt(gape, side);
      expect(Math.hypot(at.x - wanted.x, at.y - wanted.y, at.depth - wanted.depth)).toBeLessThan(0.01);
    });
  });

  it('segue o relógio de quem trabalha; e, se ele vai embora no meio, tudo volta ao descanso sozinho', () => {
    const unit = unitOf();
    for (let now = 0; now < 7.9; now += 1 / 60) {
      const t = (now / TURN) % 1;
      moveAtelier([unit], (['cut', 'sew', 'wire'] as const).map((spot) => visitor(unit, spot, now)), FRAME, TURN);
      expect(Math.abs(unit.gape - gapeAt((t * SNIPS) % 1))).toBeLessThan(0.25);
      expect(unit.stitches).toBeCloseTo(stitchesAt(t) % 1, 6);
      expect(unit.glow).toBeCloseTo(glowAt(t), 6);
    }
    expect(unit.glow).toBeGreaterThan(0);
    for (let i = 0; i < 120; i++) moveAtelier([unit], [], FRAME, TURN);
    expect(unit).toMatchObject({ gape: 1, stitches: 0, glow: 0 });
    expect(moveAtelier([unit], [], FRAME, TURN)).toBe(false);
  });
});
