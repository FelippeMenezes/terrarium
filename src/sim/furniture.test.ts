import { describe, expect, it } from 'vitest';
import { BUNK, CLOSET, DORMITORY, type Modules, PHONE_BOX, spotsOf } from './furniture';
import { DOOR_HALF } from '../game/rooms';
import { BACK_WALL, CM, DOOR_DEPTH, MODULE_WIDTH, RED_HEIGHT_CM, WALL_WIDTH } from './map';

/** Largura de um Red, com os braços soltos. */
const RED_WIDTH = 54;

describe('Quarto', () => {
  it('o Red cabe deitado na caixa de smartphone', () => {
    expect(PHONE_BOX.length).toBeGreaterThan(RED_HEIGHT_CM * CM);
  });

  it.each([1, 2, 3] as Modules[])('com %i módulo(s), um Red passa entre um beliche e outro, e na frente do closet', (modules) => {
    const items = [
      ...DORMITORY[modules].bunks.map((x) => {
        const [left, right] = x < 0 ? [BUNK.halfWidth, BUNK.ladderReach] : [BUNK.ladderReach, BUNK.halfWidth];
        return { from: x - left, to: x + right };
      }),
    ].sort((a, b) => a.from - b.from);
    for (let i = 1; i < items.length; i++) {
      const [before, after] = [items[i - 1]!.to, items[i]!.from];
      expect(after - before).toBeGreaterThan(RED_WIDTH);
      if (before < 0 && after > 0) expect(Math.min(-before, after)).toBeGreaterThan(CLOSET.halfWidth);
    }
  });

  it('cada módulo tem 4 camas, metade delas em cima', () => {
    for (const modules of [1, 2, 3] as const) {
      const count = (kind: string) => spotsOf(modules).filter((spot) => spot.kind === kind).length;
      expect([count('lower'), count('upper'), count('closet')]).toEqual([modules * 2, modules * 2, 1]);
    }
  });

  it('os beliches da ponta encostam na parede, sem tapar a porta lateral', () => {
    for (const modules of [1, 2, 3] as const) {
      const wall = (modules * MODULE_WIDTH) / 2 - WALL_WIDTH;
      const outer = Math.max(...DORMITORY[modules].bunks);
      const gap = wall - outer - BUNK.halfWidth;
      expect(gap).toBeGreaterThanOrEqual(0);
      expect(gap).toBeLessThan(3);
    }
    expect(BUNK.front).toBeGreaterThan(DOOR_DEPTH + DOOR_HALF);
  });

  it('dentro do closet, o Red fica todo atrás da parede do fundo', () => {
    const body = 20;
    expect(CLOSET.inside - body).toBeGreaterThan(BACK_WALL);
    expect(CLOSET.inside + body).toBeLessThan(BACK_WALL + CLOSET.deep);
  });
});
