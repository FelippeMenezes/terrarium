import { describe, expect, it } from 'vitest';
import { DOOR_HEIGHT, ROOM_INNER } from '../../game/scenery/rooms.ts';
import { CM } from '../aquarium/map.ts';
import {
  AIR, AIR_OUTLET, BUNK, bunksOf, CLOSET, ledsOf, POWER, SPRINKLERS, WATER, WHEEL_AXLE, WHEEL_REACH,
} from './index.ts';
import { ladderSide, RED_WIDTH } from './testMeasures.ts';

describe('Encanamento contra incêndio', () => {
  it('na sala menor, a LED fica no centro, com a saída de ar de um lado e o sprinkler do outro', () => {
    expect(ledsOf(1)).toEqual([0]);
    expect(AIR_OUTLET[1]).toBeLessThan(0);
    expect(SPRINKLERS[1].at).toEqual([-AIR_OUTLET[1]]);
  });

  it('na sala média, há um sprinkler entre cada LED e a saída de ar', () => {
    const [left, right] = SPRINKLERS[2].at;
    expect(left).toBe(-right!);
    expect(right).toBeGreaterThan(AIR_OUTLET[2]);
    expect(right).toBeLessThan(ledsOf(2)[1]!);
  });

  it('as emendas do cano são iguais dos dois lados, e nenhum tubo é maior que uma caneta', () => {
    for (const modules of [1, 2, 3] as const) {
      const { at, tube } = SPRINKLERS[modules];
      expect(tube).toBeLessThan(14 * CM);
      if (at.length > 1) expect((at[1]! - at[0]!) % tube).toBe(0);
    }
  });

  it('na sala maior, há um sprinkler entre cada duas LEDs, alinhado com elas', () => {
    const leds = ledsOf(3);
    expect(SPRINKLERS[3].at).toEqual([(leds[0]! + leds[1]!) / 2, (leds[1]! + leds[2]!) / 2]);
    expect(SPRINKLERS[3].depth).toBe(POWER.led.depth);
  });

  it('o cano passa entre o canudo de ar e o armário, e o ramal, na frente do canudo', () => {
    expect(WATER.drop - WATER.joint).toBeGreaterThan(AIR.inset + AIR.main);
    expect(ROOM_INNER.height - WATER.drop - WATER.joint).toBeGreaterThan(Math.max(CLOSET.height, DOOR_HEIGHT));
    expect(WATER.rise - WATER.joint).toBeGreaterThan(AIR.inset + AIR.main);
    expect(WATER.gap).toBeGreaterThan(WATER.joint);
    // O ramal passa por baixo dos fios do teto
    expect(WATER.inset - WATER.pipe).toBeGreaterThan(POWER.inset + POWER.wire);
  });

  it('ninguém bate a cabeça no sprinkler nem na saída de ar: nem na escada do beliche, nem na roda', () => {
    const { ring, height } = WATER.sprinkler;
    for (const modules of [1, 2, 3] as const) {
      for (const bunk of bunksOf(modules)) {
        const ladder = bunk + ladderSide(bunk, modules) * BUNK.ladder;
        for (const x of SPRINKLERS[modules].at) expect(Math.abs(x - ladder)).toBeGreaterThan(RED_WIDTH / 2 + ring);
        expect(Math.abs(AIR_OUTLET[modules] - ladder)).toBeGreaterThan(RED_WIDTH / 2 + AIR.main);
      }
    }
    expect(ROOM_INNER.height - height).toBeGreaterThan(WHEEL_AXLE + WHEEL_REACH);
  });
});
