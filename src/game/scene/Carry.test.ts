import { describe, expect, it } from 'vitest';
import type { Resident } from '../../sim/types.ts';
import { CHARACTER_SCALE } from '../residents/characters.ts';
import { Carry, GRIP } from './Carry.ts';

const carried = () => new Carry({} as Resident);

describe('imagem do Red carregada pelo cursor', () => {
  it('balança para trás do movimento, e para quando a mão para', () => {
    const carry = carried();
    for (let i = 0; i < 12; i++) carry.update(16, 0, 0, i * 16, 1);
    expect(carry.angle).toBeGreaterThan(0.1);
    for (let i = 0; i < 300; i++) carry.update(16, 0, 0, 176, 1);
    expect(Math.abs(carry.angle)).toBeLessThan(0.01);
  });

  it('não dispara com movimento brusco nem com uma travada do jogo', () => {
    const carry = carried();
    for (let i = 0; i < 200; i++) {
      carry.update(i % 7 ? 16 : 900, 0, 0, i % 2 ? 0 : 3000, 1);
      expect(Math.abs(carry.angle)).toBeLessThan(1.3);
    }
  });

  it('de longe, continua grande o bastante para se ver', () => {
    const carry = carried();
    carry.update(16, 0, 0, 0, 0.1);
    expect((carry.feet - carry.y) * 0.1).toBeCloseTo(90, 5);
    carry.update(16, 0, 0, 0, 1.7);
    expect(carry.feet - carry.y).toBeCloseTo(GRIP * CHARACTER_SCALE, 5);
  });
});
