import { describe, expect, it } from 'vitest';
import { createRandom } from '../random.ts';
import type { Activity } from '../types.ts';
import { chooseActivity, type Pastime, PASTIMES } from './chooseActivity.ts';

/** Quantas vezes cada coisa sai em muitos sorteios. */
function tally(before: Activity, available: readonly Pastime[] = PASTIMES) {
  const random = createRandom(1);
  const count: Record<string, number> = {};
  for (let i = 0; i < 6000; i++) {
    const chosen = String(chooseActivity(before, available, random));
    count[chosen] = (count[chosen] ?? 0) + 1;
  }
  return count;
}

describe('o que faz quem está à toa', () => {
  it('varia entre banheiro, bebedouro e comer, com a mesma chance', () => {
    const count = tally('idle');
    expect(Object.keys(count).sort()).toEqual(['drink', 'eat', 'toilet']);
    for (const times of Object.values(count)) expect(times / 2000).toBeCloseTo(1, 0);
  });

  it.each([
    ['toilet', ['drink', 'eat']], ['drink', ['eat', 'toilet']], ['eat', ['drink', 'toilet']],
    ['water', ['eat', 'toilet']], ['cook', ['drink', 'toilet']], ['generate', ['drink', 'eat', 'toilet']],
  ] as const)('depois de %s, só pode ser %j', (before, expected) => {
    expect(Object.keys(tally(before)).sort()).toEqual(expected);
  });

  it('só escolhe o que tem lugar livre; sem nenhum, fica parado', () => {
    expect(tally('idle', ['eat'])).toEqual({ eat: 6000 });
    expect(chooseActivity('idle', [], () => 0.5)).toBeNull();
    expect(chooseActivity('eat', ['eat'], () => 0.5)).toBeNull();
  });
});
