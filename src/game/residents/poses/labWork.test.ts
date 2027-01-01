import { describe, expect, it } from 'vitest';
import { SCREEN_TURN } from './index.ts';

describe('no laboratório', () => {
  it('diante do telão, a cabeça não gira além do que um pescoço alcança', () => {
    expect(Math.abs(SCREEN_TURN)).toBeLessThan(0.8);
  });
});
