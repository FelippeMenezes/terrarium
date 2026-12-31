import { describe, expect, it } from 'vitest';
import { DOOR_HEIGHT } from '../../game/scenery/rooms.ts';
import { BUNK, EXHAUST, exhaustWalls, WATER } from './index.ts';

describe('Exaustores', () => {
  it('ficam nas laterais de toda sala, menos nas de vidro, e na cozinha, também no fundo', () => {
    expect((['cook', 'glass', 'bedroom', 'idle', 'generate', 'water'] as const).map(exhaustWalls))
      .toEqual([['back', 'sides'], [], ['sides'], ['sides'], ['sides'], ['sides']]);
    // O cano de caneta corre a 166 unidades do chão, junto à parede do fundo
    expect(EXHAUST.y + EXHAUST.half).toBeLessThan(166 - WATER.joint - 2);
  });

  it('nas laterais, cabem entre a porta, o vidro e o primeiro beliche', () => {
    expect(EXHAUST.y - EXHAUST.half).toBeGreaterThan(DOOR_HEIGHT + 15);
    expect(EXHAUST.depth - EXHAUST.half).toBeGreaterThan(10);
    expect(EXHAUST.depth + EXHAUST.half).toBeLessThan(BUNK.front);
  });
});
