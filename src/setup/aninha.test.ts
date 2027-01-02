import { describe, expect, it } from 'vitest';
import { problemWith } from '../sim/residents/newResident.ts';
import { UNIFORM } from '../sim/residents/wardrobe.ts';
import { startingRed } from './aninha.ts';
import { sampleRed } from './sampleReds.ts';

const starting = Array.from({ length: 100 }, (_, i) => startingRed(i));

describe('a Aninha', () => {
  it('mora no aquário desde o começo, e é uma só', () => {
    expect(starting.filter(({ name }) => name === 'Aninha')).toHaveLength(1);
  });

  it('segue as mesmas regras dos outros', () => {
    for (const red of starting) expect(problemWith(red)).toBeNull();
  });

  it('não muda nenhum dos outros 99, nem os VALORES do lugar que ocupa', () => {
    starting.forEach((red, i) => {
      if (red.name !== 'Aninha') expect(red).toEqual(sampleRed(i));
      expect(red.attributes).toEqual(sampleRed(i).attributes);
    });
  });

  it('é a única sem o Uniforme, e continua com a roupa dela (regra do dono)', () => {
    const [aninha, ...others] = starting;
    expect(aninha!.look.noUniform).toBe(true);
    const { top, bottom, shoes } = aninha!.look.outfit;
    expect([top?.item, bottom?.item, shoes.item]).toEqual(['puffer-jacket', 'pants', 'sneakers']);
    for (const { look } of others) {
      expect(look.noUniform).toBeUndefined();
      expect(look.outfit).toEqual(UNIFORM);
    }
  });

  it('ninguém mais tem a aparência dela, nem quem chega depois', () => {
    for (let i = 0; i < 400; i++) {
      const { name, look } = sampleRed(i);
      expect(name).not.toBe('Aninha');
      expect(look.hairStyle).not.toBe('wavy');
      expect(look.hairTips ?? look.grin ?? look.eyes ?? look.noUniform).toBeUndefined();
      expect(look.outfit).toEqual(UNIFORM);
    }
  });
});
