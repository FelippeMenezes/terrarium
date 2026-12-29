import { describe, expect, it } from 'vitest';
import { AIR, BUNK, CLOSET, DORMITORY, ledsOf, type Modules, PHONE_BOX, POWER, spotsOf } from './furniture';
import { DOOR_HEIGHT, DOOR_HALF, ROOM_INNER } from '../game/rooms';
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

  it('os canudos de ar passam acima das portas, do closet e dos beliches', () => {
    // A saída do meio do teto é o ponto mais baixo: desce menos de 30 a partir do canudo principal
    const lowest = ROOM_INNER.height - AIR.inset - 30;
    // O lápis do beliche termina a 128 do chão (bunkBed, em rooms.glsl)
    expect(lowest).toBeGreaterThan(Math.max(128, DOOR_HEIGHT, CLOSET.height + 7));
  });

  it('os canudos de ar não atravessam o teto, e a saída do meio fica dentro da sala', () => {
    expect(AIR.inset).toBeGreaterThan(AIR.main);
    expect(AIR.hole).toBeLessThan(AIR.main);
    expect(AIR.middle).toBeGreaterThan(0);
    expect(AIR.middle).toBeLessThan(BACK_WALL);
  });

  it('os fios passam entre os canudos de ar e o teto, sem encostar em nenhum dos dois', () => {
    expect(POWER.inset).toBeGreaterThan(POWER.wire);
    expect(POWER.inset + POWER.wire).toBeLessThan(AIR.inset - AIR.main);
    expect(POWER.copper).toBeLessThan(POWER.wire);
  });

  it('a LED fica entre o vidro e a saída de ar do meio do teto, sem encostar nela', () => {
    // O canudo dobra e ainda avança uns 15 para a frente
    expect(POWER.led.depth + POWER.led.radius).toBeLessThan(AIR.middle - 15 - AIR.main);
    expect(POWER.led.depth - POWER.led.radius).toBeGreaterThan(0);
  });

  it('há uma lâmpada por módulo, em lugares simétricos', () => {
    expect(ledsOf(1)).toEqual([0]);
    expect(ledsOf(2)).toEqual([-MODULE_WIDTH / 2, MODULE_WIDTH / 2]);
    expect(ledsOf(3)).toEqual([-MODULE_WIDTH, 0, MODULE_WIDTH]);
  });

  it('dentro do closet, o Red fica todo atrás da parede do fundo', () => {
    const body = 20;
    expect(CLOSET.inside - body).toBeGreaterThan(BACK_WALL);
    expect(CLOSET.inside + body).toBeLessThan(BACK_WALL + CLOSET.deep);
  });
});
