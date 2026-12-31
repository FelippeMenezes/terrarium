import { describe, expect, it } from 'vitest';
import { closeness, focus, INAUDIBLE, panOf, ZOOM } from './hearing.ts';

describe('o que se ouve', () => {
  it('de longe, nada; aproximando, cada vez mais, até o máximo', () => {
    expect(closeness(0.1)).toBe(0);
    expect(closeness(ZOOM.silent)).toBe(0);
    const levels = [0.5, 0.65, 0.8, 0.95, ZOOM.full].map(closeness);
    expect(levels).toEqual([...levels].sort((a, b) => a - b));
    expect(levels[0]).toBeGreaterThan(0);
    expect(closeness(ZOOM.full)).toBe(1);
    expect(closeness(1.7)).toBe(1);
  });

  it('o centro da tela se ouve inteiro, e o som cai para todos os lados', () => {
    expect(focus(0, 0)).toBe(1);
    expect(focus(0.5, 0)).toBeLessThan(0.5);
    expect(focus(-0.5, 0)).toBe(focus(0.5, 0));
    expect(focus(0, 0.5)).toBe(focus(0.5, 0));
  });

  it('na borda quase não se ouve, e no canto, nada', () => {
    expect(focus(1, 0)).toBeLessThan(INAUDIBLE);
    expect(focus(1, 1)).toBe(0);
  });

  it('o som vem do lado em que o Red está, sem sair de uma caixa só', () => {
    expect(panOf(0)).toBe(0);
    expect(panOf(-0.5)).toBeLessThan(0);
    expect(panOf(3)).toBeLessThan(1);
  });
});
