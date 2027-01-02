import { describe, expect, it } from 'vitest';
import { CHARACTER_SCALE } from '../characters.ts';
import { ATELIER_AT, blowAt, HAMMER, HAMMER_HEAD, ringFor, tipAt } from './atelierWork.ts';
import { ARM, SPINE } from './body.ts';
import { FIGURE_IDS, FIGURES } from './index.ts';
import { solve } from './solve.ts';
import type { Vec3 } from './vectors.ts';

const HANDS = [5, 8] as const;
const CLIPS = Object.keys(ATELIER_AT) as (keyof typeof ATELIER_AT)[];
const far = (a: Vec3, b: Vec3) => Math.hypot(...a.map((v, i) => v - b[i]!));

describe('trabalhar no ateliê', () => {
  it.each(CLIPS)('%s: uma das mãos está sempre no objeto, em todos os corpos', (clip) => {
    for (const figure of FIGURE_IDS) for (let t = 0; t < 1; t += 0.1) {
      // Depois de apertar o botão ou de prender o alfinete, as mãos saem dali
      if (clip === 'wire' && t > 0.17 && t < 0.89) continue;
      if (clip === 'fit' && t > 0.45) continue;
      // Quem desenha segue o contorno: ver abaixo
      if (clip === 'design') continue;
      const { joints } = solve(clip, t, 'healthy', figure, 0);
      expect(Math.min(...HANDS.map((hand) => far(joints[hand]!, ATELIER_AT[clip]))), `${figure} ${t}`).toBeLessThan(11);
      expect(joints[HANDS[0]]![1]).toBeLessThan(FIGURES[figure].hipY + SPINE + ARM);
    }
  });

  it('as mãos não largam as argolas da tesoura, aberta ou fechada', () => {
    for (const figure of FIGURE_IDS) for (let t = 0; t <= 1; t += 0.05) {
      const { joints } = solve('cut', t, 'healthy', figure, 0);
      HANDS.forEach((hand, i) => expect(far(joints[hand]!, ringFor(t, i ? 1 : -1)), `${figure} ${t} ${hand}`).toBeLessThan(5.5));
    }
  });

  it('a ponta do lápis anda sobre a folha, e a mão a acompanha, em todos os corpos', () => {
    for (const figure of FIGURE_IDS) for (let t = 0; t <= 1; t += 0.05) {
      // No meio, ele afasta o lápis para olhar
      if (t > 0.41 && t < 0.57) continue;
      const { joints, pencil } = solve('design', t, 'healthy', figure, 0);
      expect(far(pencil!, tipAt(t)), `${figure} ${t}`).toBeLessThan(0.01);
      expect(far(joints[8]!, pencil!), `${figure} ${t}`).toBeLessThan(4.6);
    }
  });

  it('a cabeça do martelo bate em cima da peça, e fora do golpe fica no alto', () => {
    const t = Array.from({ length: 200 }, (_, i) => i / 200).find((one) => blowAt(one) === 1)!;
    const headAt = (time: number) => {
      const { hammer } = solve('forge', time, 'healthy', 'male-slim', 0);
      return hammer!.at.map((v, i) => v + hammer!.way[i]! * HAMMER) as Vec3;
    };
    const [x, y, z] = ATELIER_AT.forge;
    expect(far(headAt(t), [x, y + HAMMER_HEAD, z])).toBeLessThan(0.5);
    expect(headAt(0)[1]).toBeGreaterThan(y + 10);
  });

  it.each(['cut', ...CLIPS] as const)('%s: o ciclo se fecha sem salto, porque o gesto se repete', (clip) => {
    const [end, start] = [0.9999, 0].map((t) => solve(clip, t, 'healthy', 'male-slim', 0).joints);
    end!.forEach((joint, i) => joint.forEach((v, k) => expect(v).toBeCloseTo(start![i]![k]!, 1)));
  });

  it('o objeto fica ao alcance do braço, à frente do corpo', () => {
    const points = { ...ATELIER_AT, 'argola de cima': ringFor(0, 1), 'argola de baixo': ringFor(0, -1) };
    for (const [name, [x, , z]] of Object.entries(points)) {
      expect(z, name).toBeGreaterThan(10);
      expect(Math.hypot(x, z) * CHARACTER_SCALE, name).toBeLessThan(36);
    }
  });
});
