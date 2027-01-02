import { describe, expect, it } from 'vitest';
import { GYM } from '../../../sim/furniture/index.ts';
import { CHARACTER_SCALE } from '../characters.ts';
import { ARM, ANKLE, SPINE } from './body.ts';
import { barFor, GRAB, gripFor, hopAt } from './gymWork.ts';
import { FIGURE_IDS, FIGURES } from './index.ts';
import { solve } from './solve.ts';

const HANDS = [5, 8] as const;
const TIMES = Array.from({ length: 101 }, (_, i) => i / 100);

describe('treinar na academia', () => {
  it.each(['lift', 'pull'] as const)('%s: a série se fecha sem salto, porque se repete', (clip) => {
    const [end, start] = [0.9999, 0].map((t) => solve(clip, t, 'healthy', 'male-slim', 0).joints);
    end!.forEach((joint, i) => joint.forEach((v, k) => expect(v).toBeCloseTo(start![i]![k]!, 1)));
  });

  it('a barra fica sempre nas costas, logo abaixo do pescoço, e as mãos, nela', () => {
    for (const figure of FIGURE_IDS) for (const t of TIMES) {
      const { joints } = solve('lift', t, 'healthy', figure, 0);
      const [, y, z] = barFor(t);
      if (t < 0.1 || t > 0.92) continue;
      for (const hand of HANDS) {
        const [, hy, hz] = joints[hand]!;
        expect(Math.hypot(hy! - y, hz! - z), `${figure} ${t}`).toBeLessThan(2);
      }
    }
  });

  it('pendurado, o Red tira os pés do chão; puxando, está nele', () => {
    for (const figure of FIGURE_IDS) {
      const { hipY } = FIGURES[figure];
      expect(hopAt(0.15, hipY), figure).toBeGreaterThan(3);
      expect(hopAt(0.9, hipY), figure).toBeGreaterThan(3);
      for (const t of [0, 0.34, 0.78, 1]) expect(hopAt(t, hipY), figure).toBe(0);
    }
  });

  it('enquanto segura o pegador, as mãos não saem dele, em nenhum corpo', () => {
    for (const figure of FIGURE_IDS) for (const t of TIMES) {
      if (t < GRAB.from + 0.01 || t > GRAB.to - 0.01) continue;
      const { joints } = solve('pull', t, 'healthy', figure, 0);
      const [, y, z] = gripFor(t);
      for (const hand of HANDS) {
        const [, hy, hz] = joints[hand]!;
        expect(Math.hypot(hy! - y, hz! - z), `${figure} ${t}`).toBeLessThan(2.6);
      }
    }
  });

  it('nada estica, e os pés nunca entram no chão', () => {
    for (const clip of ['lift', 'pull'] as const) for (const figure of FIGURE_IDS) for (const t of TIMES) {
      const { joints } = solve(clip, t, 'healthy', figure, 0);
      for (const [x, y, z] of joints) expect([x, y, z].every(Number.isFinite)).toBe(true);
      for (const hand of HANDS) expect(Math.hypot(...joints[hand]!.map((v, i) => v - joints[hand - 1]![i]!)), `${clip} ${figure} ${t}`).toBeLessThan(ARM + 0.1);
      expect(Math.min(...joints.map(([, y]) => y!))).toBeGreaterThan(-0.3);
    }
    expect(ANKLE + SPINE).toBeLessThan(GYM.bar.low / CHARACTER_SCALE);
  });
});
