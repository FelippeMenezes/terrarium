import { describe, expect, it } from 'vitest';
import { pedalPitch } from '../../mechanisms/cardioMachines.ts';
import { ANKLE, ARM, legOf } from './body.ts';
import { handleFor, soleFor } from './cardioWork.ts';
import { FIGURE_IDS, FIGURES } from './index.ts';
import { solve } from './solve.ts';
import { add, apply, rotX } from './vectors.ts';

const TIMES = Array.from({ length: 48 }, (_, i) => i / 48);
const MOODS = ['healthy', 'tired', 'exhausted', 'dissatisfied'] as const;

describe('pedalar', () => {
  it('a volta se fecha sem salto, porque se repete', () => {
    const [end, start] = [0.9999, 0].map((t) => solve('pedal', t, 'healthy', 'male-slim', 0).joints);
    end!.forEach((joint, i) => joint.forEach((v, k) => expect(v).toBeCloseTo(start![i]![k]!, 1)));
  });

  it('as mãos não saem do guidão, e nenhum braço estica, em nenhum corpo nem jeito', () => {
    for (const figure of FIGURE_IDS) for (const mood of MOODS) for (const t of TIMES) {
      const { joints } = solve('pedal', t, mood, figure, 0);
      [5, 8].forEach((hand, i) => {
        const grip = handleFor(i ? -1 : 1);
        expect(Math.hypot(...joints[hand]!.map((v, k) => v! - grip[k]!)), `${figure} ${mood} ${t}`).toBeLessThan(2.8);
        expect(Math.hypot(...joints[hand]!.map((v, k) => v! - joints[hand - 1]![k]!))).toBeLessThan(ARM + 0.1);
      });
    }
  });

  it('os tornozelos ficam em cima dos pedais, e a perna alcança, em todos os corpos', () => {
    for (const figure of FIGURE_IDS) for (const t of TIMES) {
      const { joints } = solve('pedal', t, 'healthy', figure, 0);
      for (const side of [1, -1]) {
        const sole = soleFor(side, t);
        const ankle = add(sole, apply(rotX(-pedalPitch(t + (side > 0 ? 0 : 0.5))), [0, ANKLE, -3.4]));
        const near = Math.min(...joints.map((joint) => Math.hypot(...joint.map((v, k) => v! - ankle[k]!))));
        expect(near, `${figure} ${side} ${t}`).toBeLessThan(0.6);
      }
      expect(joints.flat().every(Number.isFinite)).toBe(true);
      expect(legOf(FIGURES[figure])).toBeGreaterThan(0);
    }
  });
});
