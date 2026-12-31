import { describe, expect, it } from 'vitest';
import { Footsteps, forceOf, pitchOf, type Walker } from './footsteps.ts';

const walker = (over: Partial<Walker> = {}): Walker =>
  ({ clip: 'walk', cycle: 0, visible: true, resident: { id: 1, spot: null, state: 'moving' }, ...over });

/** Quantas pisadas se ouvem enquanto a animação vai de `from` a `to`. */
function count(from: number, to: number, over: Partial<Walker> = {}, frames = 240): number {
  const footsteps = new Footsteps();
  let steps = 0;
  for (let i = 0; i <= frames; i++) {
    if (footsteps.landed(walker({ ...over, cycle: from + ((to - from) * i) / frames }))) steps++;
  }
  return steps;
}

describe('pisadas', () => {
  it('são duas por ciclo, em qualquer FPS', () => {
    expect(count(0.1, 5.1)).toBe(10);
    expect(count(0.1, 5.1, {}, 40)).toBe(10);
    expect(count(0.1, 5.1, { clip: 'run' })).toBe(10);
    expect(count(0.1, 5.1, { clip: 'carryAway' })).toBe(10);
  });

  it('quem está parado, fora da tela ou na roda de hamster não faz som', () => {
    expect(count(0.1, 5.1, { clip: 'ride' })).toBe(0);
    expect(count(0.1, 5.1, { visible: false })).toBe(0);
    expect(count(0.1, 5.1, { clip: 'run', resident: { id: 1, spot: 'wheel', state: 'doing' } })).toBe(0);
  });

  it('quem volta à tela não solta de uma vez os passos que deu fora dela', () => {
    const footsteps = new Footsteps();
    footsteps.landed(walker({ cycle: 0.1 }));
    footsteps.landed(walker({ cycle: 3, visible: false }));
    expect(footsteps.landed(walker({ cycle: 6.1 }))).toBe(false);
    expect(footsteps.landed(walker({ cycle: 6.6 }))).toBe(true);
  });

  it('o corpo pesado pisa mais grave, e quem corre, mais forte', () => {
    expect(pitchOf({ build: 'heavy', gender: 'male' })).toBeLessThan(pitchOf({ build: 'slim', gender: 'male' }));
    expect(forceOf('run')).toBeGreaterThan(forceOf('walk'));
  });
});
