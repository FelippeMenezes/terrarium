import { describe, expect, it } from 'vitest';
import { type Clip, moodShown } from '../characters.ts';
import { someone } from '../../../sim/world/testHelpers.ts';
import { FIGURES, solve } from './index.ts';

const look = { ...someone.look, pregnant: true };
const CHEST = 1;
const HIP = 0;
const RIGHT_HAND = 8;

describe('grávida', () => {
  it('anda sempre como quem está exausto, e parada mantém o jeito dela (regra do dono)', () => {
    for (const clip of ['walk', 'away', 'toward', 'carry'] as Clip[]) expect(moodShown(look, clip, 'healthy')).toBe('exhausted');
    expect(moodShown(look, 'ride', 'healthy')).toBe('healthy');
    expect(moodShown(someone.look, 'walk', 'healthy')).toBe('healthy');
  });

  it.each(['female-slim', 'female-athletic', 'female-heavy'] as const)('não se curva sobre a barriga, e apoia a mão na lombar (%s)', (figure) => {
    for (const clip of ['walk', 'ride'] as const) {
      for (let t = 0; t < 1; t += 0.05) {
        const { joints } = solve(clip, t, 'exhausted', figure, 0, true);
        const [hip, chest, hand] = [joints[HIP]!, joints[CHEST]!, joints[RIGHT_HAND]!];
        expect(chest[2] - hip[2]).toBeLessThan(1.5);
        // Atrás do corpo, na altura da cintura
        expect(hand[2] - hip[2]).toBeLessThan(-1.5);
        expect(Math.abs(hand[1] - FIGURES[figure].hipY - 4.6)).toBeLessThan(3);
      }
    }
  });
});
