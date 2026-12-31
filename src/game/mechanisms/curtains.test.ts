import { describe, expect, it } from 'vitest';
import { Layout } from '../../sim/aquarium/layout.ts';
import { readPlan } from '../../sim/aquarium/readPlan.ts';
import { BESIDE, BUNK, PHONE_BOX } from '../../sim/furniture/index.ts';
import { bunkDepth, bunkHeight, ROMANCE } from '../../sim/residents/romance.ts';
import { CHARACTER_SCALE } from '../residents/characters.ts';
import { add, apply, FIGURE_IDS, FIGURES, HEAD_SCALE, type Solved, solve } from '../residents/poses/index.ts';
import { CLOTH, curtainsOf, drawCurtains, type Heart, heartAt, HEARTS } from './curtains.ts';

/** A boca, na mesma medida em que o shader a pinta. */
const mouthOf = ({ headAt, head }: Solved) => add(headAt, apply(head, [0, -5.35 * HEAD_SCALE, 9.4 * HEAD_SCALE]));

describe('o casal no quarto', () => {
  it('no beijo, as bocas se encontram no meio do caminho entre os dois, em qualquer combinação de corpos', () => {
    const middle = BESIDE / CHARACTER_SCALE;
    const mouths = FIGURE_IDS.map((figure) => mouthOf(solve('kiss', 0.5, 'healthy', figure, 0)));
    for (const [, , ahead] of mouths) expect(Math.abs(ahead - middle)).toBeLessThan(0.6);
    const heights = mouths.map(([, up]) => up);
    expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(1);
    // E as barrigas não se atravessam
    for (const { waist, belly } of Object.values(FIGURES)) expect(waist * 0.74 + belly + 1.5).toBeLessThan(middle);
  });

  it('ao subir na cama, ninguém bate a cabeça na de cima, nem o pé na beirada, e acaba atrás da cortina', () => {
    for (const figure of FIGURE_IDS) {
      for (let t = 0; t <= 1; t += 0.02) {
        const { joints, headAt } = solve('climb', t, 'healthy', figure, 0);
        const place = ([, up, ahead]: readonly number[]) => (
          { up: up! * CHARACTER_SCALE + bunkHeight(t), depth: bunkDepth(t) - ahead! * CHARACTER_SCALE });
        const head = place(headAt);
        if (head.depth + 9 > BUNK.front) expect(head.up + 9).toBeLessThan(BUNK.rise);
        for (const ankle of [joints[11]!, joints[14]!]) {
          const { up, depth } = place(ankle);
          if (depth > BUNK.front - 2) expect(up).toBeGreaterThan(PHONE_BOX.height);
          if (t > 0.99) expect(depth - 7).toBeGreaterThan(CLOTH.front);
        }
      }
    }
  });

  it('a cortina só se fecha com os dois lá dentro, e se abre antes de eles descerem', () => {
    const layout = new Layout(readPlan(['is|i']));
    const curtains = curtainsOf(layout);
    const [curtain, other] = curtains;
    const lover = {
      romance: { partner: 2, bunk: curtain!.x, side: 1 as const }, state: 'doing' as const, spot: 'bedside' as const,
      elapsed: 0, targetFloor: curtain!.floor,
    };
    const { climbIn, climbOut, hidden, seconds } = ROMANCE;
    let beating = 0;
    for (; lover.elapsed < seconds; lover.elapsed += 0.1) {
      drawCurtains(curtains, [lover], 100);
      if (lover.elapsed < climbIn.to || lover.elapsed > climbOut.from) expect(curtain!.closed).toBe(0);
      if (lover.elapsed > hidden.from && lover.elapsed < hidden.to) expect(curtain!.closed).toBe(1);
      if (curtain!.hearts !== null) beating++;
    }
    // Os cinco segundos de corações
    expect(beating / 10).toBeCloseTo(5, 0);
    expect(other).toMatchObject({ closed: 0, hearts: null, used: false });
    expect(drawCurtains(curtains, [], 100)).toBe(false);
  });

  it('os corações nascem aos poucos e somem antes de a cortina se abrir', () => {
    const at: Heart = { x: 0, y: 0, size: 0 };
    const flying = (seconds: number) =>
      Array.from({ length: HEARTS.count }, (_, i) => heartAt(at, i, seconds)).filter(Boolean).length;
    expect(flying(0)).toBe(0);
    for (let seconds = 0.3; seconds < 4.9; seconds += 0.1) expect(flying(seconds)).toBeGreaterThan(0);
    expect(flying(ROMANCE.hidden.to - ROMANCE.hidden.from + 0.001)).toBe(0);
  });
});
