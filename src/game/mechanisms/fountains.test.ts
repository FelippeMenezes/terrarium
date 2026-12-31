import { describe, expect, it } from 'vitest';
import { Layout } from '../../sim/aquarium/layout.ts';
import { readPlan } from '../../sim/aquarium/readPlan.ts';
import { FOUNTAIN, FOUNTAIN_POST } from '../../sim/furniture/index.ts';
import { DRINK_SECONDS } from '../../sim/world/settings.ts';
import { CHARACTER_SCALE, DRINK_JET } from '../residents/characters.ts';
import { add, apply, ARM, FIGURE_IDS, FIGURES, HEAD_SCALE, legOf, solve, type Vec3 } from '../residents/poses/index.ts';
import { fountainsOf, JET_PATH, runFountains } from './fountains.ts';

/** Boca, a partir do meio da cabeça: a mesma que o shader pinta (`face`, em residentShaders.ts). */
const MOUTH: Vec3 = [0, -5.35 * HEAD_SCALE, 9.4 * HEAD_SCALE];

const layout = new Layout(readPlan(['iw|i']));

describe('bebedouro', () => {
  it('o jato só corre enquanto alguém aperta o botão', () => {
    const [fountain] = fountainsOf(layout);
    const drinkerAt = (t: number) => ({
      spot: 'fountain' as const,
      state: 'doing' as const,
      targetX: fountain!.x + FOUNTAIN_POST.x,
      targetFloor: 0,
      remaining: DRINK_SECONDS * (1 - t),
    });
    const flows = (t: number) => { runFountains([fountain!], [drinkerAt(t)]); return fountain!.flowing; };
    expect([0.02, 0.4, 0.95].map(flows)).toEqual([false, true, false]);
    flows(0.4);
    // Ao fechar, ainda pede um último desenho
    expect(runFountains([fountain!], [])).toBe(true);
    expect(fountain!.flowing).toBe(false);
    expect(runFountains([fountain!], [])).toBe(false);
  });

  it('enquanto há água, a boca de qualquer Red está no jato, e o jato cai dentro da bacia', () => {
    for (const figure of FIGURE_IDS) for (let t = DRINK_JET.from + 0.05; t < DRINK_JET.to; t += 0.05) {
      const { head, headAt } = solve('drink', t, 'healthy', figure, 0);
      const [, y, z] = add(headAt, apply(head, MOUTH));
      const [x, height] = [FOUNTAIN_POST.x + z * CHARACTER_SCALE, y * CHARACTER_SCALE];
      const near = Math.min(...JET_PATH.map(([jx, jy]) => Math.hypot(jx - x, jy - height)));
      expect(near, `${figure} ${t}`).toBeLessThan(3);
    }
    const [x, height] = JET_PATH.at(-1)!;
    expect(Math.abs(x)).toBeLessThan(FOUNTAIN.radius - 3);
    expect(height).toBeLessThan(FOUNTAIN.height + FOUNTAIN.tall);
  });

  it('curva-se sem tirar os pés do lugar nem esticar pernas e braços', () => {
    for (const figure of FIGURE_IDS) {
      const start = solve('drink', 0, 'healthy', figure, 0).joints;
      for (let t = 0; t <= 1; t += 0.02) {
        const { joints } = solve('drink', t, 'healthy', figure, 0);
        for (const ankle of [11, 14]) {
          joints[ankle]!.forEach((v, axis) => expect(v).toBeCloseTo(start[ankle]![axis]!, 4));
          expect(Math.hypot(...joints[ankle]!.map((v, i) => v - joints[ankle - 2]![i]!))).toBeLessThan(
            legOf(FIGURES[figure]) + 0.01,
          );
        }
        for (const wrist of [5, 8])
          expect(Math.hypot(...joints[wrist]!.map((v, i) => v - joints[wrist - 2]![i]!))).toBeLessThan(ARM * 2 + 0.01);
      }
    }
  });
});
