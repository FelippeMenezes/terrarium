import { describe, expect, it } from 'vitest';
import { CARD_TURNS, FIGURE_IDS, SKELETON_TURN, solve, WATCH_TURN } from './index.ts';

describe('no ambiente clínico', () => {
  it('as cartelas são olhadas da esquerda para a direita, e a cabeça nunca gira além do que um pescoço alcança', () => {
    const [first, second, third] = CARD_TURNS as [number, number, number];
    expect(first).toBeGreaterThan(second);
    expect(second).toBeGreaterThan(third);
    // O relógio fica à esquerda de quem pensa, e o esqueleto, à direita dele
    expect(WATCH_TURN).toBeGreaterThan(SKELETON_TURN);
    for (const turn of [...CARD_TURNS, WATCH_TURN, SKELETON_TURN]) expect(Math.abs(turn)).toBeLessThan(1.35);
  });

  it('ao pensar, a mão direita fica no queixo, sem entrar na cabeça', () => {
    for (const figure of FIGURE_IDS) for (const t of [0.7, 0.8, 0.9]) {
      const { joints, headAt } = solve('ponder', t, 'healthy', figure, 0);
      const away = Math.hypot(...joints[8]!.map((v, i) => v - headAt[i]!));
      expect(away, `${figure} em ${t}`).toBeGreaterThan(6);
      expect(away, `${figure} em ${t}`).toBeLessThan(15);
    }
  });
});
