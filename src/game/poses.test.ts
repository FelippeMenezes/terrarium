import { describe, expect, it } from 'vitest';
import type { Personality } from '../sim/types.ts';
import { CLIPS, type Clip, RUN_REACH, RUN_STANCE, STANCE, STEP_REACH } from './characters.ts';
import { ANKLE, ARM, FACES, FIGURE_IDS, FIGURES, legOf, solve } from './poses.ts';

const PERSONALITIES = Object.keys(FACES) as Personality[];
const LEFT_ANKLE = 11;
const RIGHT_ANKLE = 14;

describe('caminhada', () => {
  it('o pé assentado recua na velocidade em que o corpo avança: não patina', () => {
    const from = 0.12;
    const to = 0.34;
    for (const figure of FIGURE_IDS) {
      const z = (t: number) => solve('walk', t, 'social', figure, 0).joints[LEFT_ANKLE]![2];
      expect(z(from) - z(to)).toBeCloseTo((2 * STEP_REACH * (to - from)) / STANCE, 1);
    }
  });

  it('um pé repete o outro, meio ciclo depois', () => {
    const left = solve('walk', 0.2, 'lazy', 'female-slim', 0).joints[LEFT_ANKLE]!;
    const right = solve('walk', 0.7, 'lazy', 'female-slim', 0).joints[RIGHT_ANKLE]!;
    expect(right[1]).toBeCloseTo(left[1], 5);
    expect(right[2]).toBeCloseTo(left[2], 5);
  });

  it('nenhum pé afunda no chão', () => {
    for (let t = 0; t < 1; t += 0.02) {
      expect(solve('walk', t, 'grumpy', 'male-heavy', 0).joints[LEFT_ANKLE]![1]).toBeGreaterThan(ANKLE - 0.15);
    }
  });
});

describe('corrida', () => {
  const left = (t: number, figure = FIGURE_IDS[0]!) => solve('run', t, 'social', figure, 0).joints[LEFT_ANKLE]!;

  it('o pé assentado não patina', () => {
    const [from, to] = [0.06, 0.16];
    for (const figure of FIGURE_IDS) {
      const travelled = ((RUN_REACH.front + RUN_REACH.back) * (to - from)) / RUN_STANCE;
      expect(left(from, figure)[2] - left(to, figure)[2]).toBeCloseTo(travelled, 1);
    }
  });

  it('entre um passo e outro, os dois pés saem do chão', () => {
    for (const personality of PERSONALITIES) for (const figure of FIGURE_IDS) {
      const { joints } = solve('run', (RUN_STANCE + 0.5) / 2, personality, figure, 0);
      // O de trás está com a ponta para baixo, e por isso o tornozelo dele precisa estar mais alto.
      expect(joints[LEFT_ANKLE]![1]).toBeGreaterThan(ANKLE + 4);
      expect(joints[RIGHT_ANKLE]![1]).toBeGreaterThan(ANKLE + 0.8);
    }
  });

  it('o pé não dá saltos: nem ao sair do chão, nem ao pisar', () => {
    const step = 0.005;
    for (let t = 0; t < 1; t += step) {
      const [a, b] = [left(t), left(t + step)];
      expect(Math.hypot(b[1] - a[1], b[2] - a[2]), `t = ${t}`).toBeLessThan(0.8);
    }
  });
});

describe('poses', () => {
  it('quem dorme de costas descansa as duas mãos na barriga, na mesma altura', () => {
    for (const figure of FIGURE_IDS) {
      const { joints } = solve('sleep', 0, 'social', figure);
      expect(joints[8]![1]).toBeCloseTo(joints[5]![1], 3);
    }
  });

  it('nenhum braço ou perna estica além do osso, em nenhuma animação', () => {
    for (const clip of Object.keys(CLIPS) as Clip[]) for (const personality of PERSONALITIES) for (const figure of FIGURE_IDS) {
      for (let t = 0; t < 1; t += 0.1) {
        const { joints } = solve(clip, t, personality, figure);
        const reach = (a: number, b: number) => Math.hypot(...joints[a]!.map((v, i) => v - joints[b]![i]!));
        for (const shoulder of [3, 6]) expect(reach(shoulder, shoulder + 2), `${clip} ${t}`).toBeLessThanOrEqual(ARM * 2 + 1e-6);
        for (const thigh of [9, 12]) expect(reach(thigh, thigh + 2), `${clip} ${t}`).toBeLessThanOrEqual(legOf(FIGURES[figure]) + 1e-6);
      }
    }
  });
});
