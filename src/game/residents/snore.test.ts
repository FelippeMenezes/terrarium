import { describe, expect, it } from 'vitest';
import { BUNK, PHONE_BOX } from '../../sim/furniture/index.ts';
import type { Look } from '../../sim/types.ts';
import { FIGURE_IDS } from './poses/index.ts';
import { type Letter, letterAt, LETTERS, mouthOf } from './snore.ts';

const letter: Letter = { x: 0, y: 0, size: 0, turn: 0, alpha: 0 };
const shown = (cycle: number, since: number) => (
  Array.from({ length: LETTERS }, (_, i) => i).filter((i) => letterAt(letter, i, cycle, since, 1)).length
);

describe('z z z z de quem dorme', () => {
  it('começa sem letras e solta uma de cada vez, até quatro', () => {
    const since = 7.1;
    const counts = [0, 0.3, 0.55, 0.8, 1.05, 3].map((time) => shown(since + time, since));
    expect(counts[0]).toBe(0);
    expect(counts.at(-1)).toBe(LETTERS);
    for (let i = 1; i < counts.length; i++) expect(counts[i]! - counts[i - 1]!).toBeOneOf([0, 1]);
  });

  it('a letra nasce na boca e some antes de recomeçar', () => {
    letterAt(letter, 0, 5.001, -Infinity, 1);
    expect(Math.hypot(letter.x, letter.y)).toBeLessThan(1);
    expect(letter.alpha).toBeLessThan(0.05);
    letterAt(letter, 0, 5.999, -Infinity, 1);
    expect(letter.alpha).toBeLessThan(0.05);
  });

  it('na cama de baixo, nenhuma letra atravessa a de cima', () => {
    for (const figure of FIGURE_IDS) {
      const [gender, build] = figure.split('-');
      for (const clip of ['sleep', 'sleepSide'] as const) {
        const mouth = mouthOf({ gender, build } as Look, clip)[1];
        expect(mouth).toBeGreaterThan(0);
        for (let cycle = 0; cycle < 1; cycle += 0.02) {
          letterAt(letter, 0, cycle, -Infinity, 1);
          expect(mouth + letter.y + letter.size / 2).toBeLessThan(BUNK.rise - PHONE_BOX.height);
        }
      }
    }
  });
});
