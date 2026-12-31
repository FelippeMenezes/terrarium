import { describe, expect, it } from 'vitest';
import { sampleRed } from './sampleReds.ts';

describe('Reds que já estão no aquário', () => {
  it.each([12, 100, 200, 400])('com %i, metade é homem e metade é mulher (regra do dono)', (count) => {
    const genders = Array.from({ length: count }, (_, i) => sampleRed(i).look.gender);
    expect(genders.filter((gender) => gender === 'female')).toHaveLength(count / 2);
  });
});
