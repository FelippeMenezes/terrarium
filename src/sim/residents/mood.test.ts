import { describe, expect, it } from 'vitest';
import { sampleEnergies } from '../../setup/sampleReds.ts';
import { Layout } from '../aquarium/layout.ts';
import { readPlan } from '../aquarium/readPlan.ts';
import { createRandom } from '../random.ts';
import { sendToWork, someone } from '../world/testHelpers.ts';
import { World } from '../world/World.ts';
import { type Attributes } from './attributes.ts';
import { dislikes, energyMood, moodOf } from './mood.ts';

const ONES: Attributes = { vigor: 1, agility: 1, charm: 1, observation: 1, reasoning: 1, stamina: 1, luck: 1 };
/** Trabalhando em `activity`, com estes VALORES e bem disposto. */
const worker = (activity: 'generate' | 'cook' | 'water' | 'idle' | 'eat' | 'drink', best: Partial<Attributes>) => (
  { energy: 90, activity, state: 'doing', meal: null, attributes: { ...ONES, ...best } } as const);

describe('jeito que vem da energia', () => {
  it.each([[100, 'healthy'], [75.1, 'healthy'], [75, 'tired'], [50, 'tired'], [25, 'tired'], [24.9, 'exhausted'], [0, 'exhausted']] as const)(
    'com %s%% de energia: %s', (energy, mood) => { expect(energyMood({ energy })).toBe(mood); });
});

describe('insatisfeito', () => {
  it.each([['generate', 'vigor'], ['cook', 'agility'], ['water', 'observation']] as const)(
    'em %s, só quem não tem %s como maior habilidade', (activity, id) => {
      expect(moodOf(worker(activity, { [id]: 2 }))).toBe('healthy');
      expect(moodOf(worker(activity, { charm: 2 }))).toBe('dissatisfied');
    });

  it('no empate, gosta dos trabalhos de todas as habilidades empatadas, e só deles', () => {
    const tied = { vigor: 2, agility: 2 };
    expect(['generate', 'cook', 'water'].map((activity) => moodOf(worker(activity as 'cook', tied)))).toEqual(['healthy', 'healthy', 'dissatisfied']);
  });

  it('só enquanto trabalha: no caminho, à toa, comendo ou bebendo, não', () => {
    expect(moodOf({ ...worker('generate', { luck: 2 }), state: 'moving' })).toBe('healthy');
    for (const activity of ['idle', 'eat', 'drink'] as const) expect(moodOf(worker(activity, { luck: 2 }))).toBe('healthy');
  });

  it('continua ao levar a comida da geladeira à chapa', () => {
    expect(moodOf({ ...worker('cook', { luck: 2 }), state: 'moving', meal: 'cheese' })).toBe('dissatisfied');
  });

  it('cobre o saudável e o cansado, mas não o exausto', () => {
    const moodWith = (energy: number) => moodOf({ ...worker('cook', { luck: 2 }), energy });
    expect([90, 50, 10].map(moodWith)).toEqual(['dissatisfied', 'dissatisfied', 'exhausted']);
  });

  it('em um aquário de verdade, aparece nos três trabalhos, e nunca em quem gosta do que faz', () => {
    const world = new World(5, new Layout(readPlan(['ig|gg', 'ic|cc', 'iw|ww', 'i|i'])));
    for (let i = 0; i < 30; i++) world.add({ ...someone, attributes: { ...ONES, [i % 2 ? 'luck' : 'vigor']: 2 } });
    const seen = new Set<string>();
    for (let i = 0; i < 6000; i++) {
      sendToWork(world, i, 'generate', 'cook', 'water');
      world.step();
      for (const resident of world.residents) {
        if (moodOf(resident) !== 'dissatisfied') continue;
        expect(dislikes(resident)).toBe(true);
        seen.add(resident.activity);
      }
    }
    expect([...seen].sort()).toEqual(['cook', 'generate', 'water']);
  });
});

describe('energia dos Reds iniciais', () => {
  it('um quarto exausto, um quarto bem disposto e metade no meio, embaralhados', () => {
    const energies = sampleEnergies(200, createRandom(1));
    const moods = energies.map((energy) => energyMood({ energy }));
    const count = (mood: string, list: string[] = moods) => list.filter((other) => other === mood).length;
    expect([count('exhausted'), count('healthy'), count('tired')]).toEqual([50, 50, 100]);
    expect(energies.every((energy) => energy > 0 && energy < 100)).toBe(true);
    // Os 50 primeiros da lista não são todos do mesmo jeito
    expect(count('exhausted', moods.slice(0, 50))).toBeLessThan(30);
  });

  it('funciona com poucos, ou nenhum', () => {
    for (const total of [0, 1, 2, 3, 5]) expect(sampleEnergies(total, createRandom(1))).toHaveLength(total);
  });
});
