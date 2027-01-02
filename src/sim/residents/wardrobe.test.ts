import { describe, expect, it } from 'vitest';
import {
  CLOTHES_IDS, type ClothesId, clothesFor, GENDERS, isWearable, type Outfit, SLOTS, UNIFORM, WARDROBE,
} from './wardrobe.ts';

const outfit = (shoes: ClothesId): Outfit => ({
  top: { item: 'tee-basic', color: WARDROBE['tee-basic'].colors[0] },
  bottom: { item: 'pants', color: WARDROBE.pants.colors[0] },
  shoes: { item: shoes, color: WARDROBE[shoes].colors[0] },
});

describe('guarda-roupa', () => {
  it('tem 3 cores diferentes para cada peça que se pode escolher', () => {
    for (const id of CLOTHES_IDS.filter((item) => !WARDROBE[item].exclusive)) expect(new Set(WARDROBE[id].colors).size, id).toBe(3);
  });

  it('veste os dois gêneros da cabeça aos pés', () => {
    for (const gender of GENDERS) {
      for (const slot of SLOTS) expect(clothesFor(slot, gender).length, `${slot} ${gender}`).toBeGreaterThan(0);
    }
  });

  it('oferece camisetas, regatas, calça e bermuda a todos', () => {
    for (const slot of ['top', 'bottom'] as const) {
      expect(clothesFor(slot, 'female')).toEqual(clothesFor(slot, 'male'));
    }
  });

  it('separa tênis e sapatilha por gênero, e deixa o chinelo para todos', () => {
    expect(clothesFor('shoes', 'male')).toEqual(['sneakers', 'flip-flops']);
    expect(clothesFor('shoes', 'female')).toEqual(['flats', 'sneakers', 'flip-flops']);
  });

  it('a peça exclusiva serve na dona, mas não é oferecida a ninguém', () => {
    const jacket = { item: 'puffer-jacket', color: WARDROBE['puffer-jacket'].colors[0] } as const;
    expect(isWearable({ ...outfit('flats'), top: jacket }, 'female')).toBe(true);
    for (const gender of GENDERS) expect(clothesFor('top', gender)).not.toContain('puffer-jacket');
  });

  it('o Uniforme basta, com tênis branco, e qualquer roupa pode ir por cima dele', () => {
    expect(UNIFORM.shoes).toEqual({ item: 'sneakers', color: '#e8e8ec' });
    for (const gender of GENDERS) {
      expect(isWearable(UNIFORM, gender)).toBe(true);
      expect(isWearable({ ...UNIFORM, top: outfit('flats').top }, gender)).toBe(true);
      expect(isWearable({ ...UNIFORM, bottom: outfit('flats').bottom }, gender)).toBe(true);
    }
  });

  it('recusa peça que não serve ou no lugar errado', () => {
    expect(isWearable(outfit('flats'), 'female')).toBe(true);
    expect(isWearable(outfit('flats'), 'male')).toBe(false);
    expect(isWearable({ ...outfit('flats'), top: outfit('flats').bottom }, 'female')).toBe(false);
  });
});
