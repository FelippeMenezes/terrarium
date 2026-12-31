import { describe, expect, it } from 'vitest';
import { createRandom } from '../random.ts';
import {
  CLOTHES_IDS, type ClothesId, clothesFor, GENDERS, isWearable, type Outfit, PAJAMAS, pickOutfit, SLOTS, WARDROBE,
} from './wardrobe.ts';

const outfit = (shoes: ClothesId): Outfit => ({
  top: { item: 'tee-basic', color: WARDROBE['tee-basic'].colors[0] },
  bottom: { item: 'pants', color: WARDROBE.pants.colors[0] },
  shoes: { item: shoes, color: WARDROBE[shoes].colors[0] },
});

describe('guarda-roupa', () => {
  it('tem 3 cores diferentes para cada peça', () => {
    for (const id of CLOTHES_IDS) expect(new Set(WARDROBE[id].colors).size, id).toBe(3);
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
    expect(clothesFor('shoes', 'female')).toEqual(['flats', 'flip-flops']);
  });

  it('recusa peça que não serve ou no lugar errado', () => {
    expect(isWearable(outfit('flats'), 'female')).toBe(true);
    expect(isWearable(outfit('flats'), 'male')).toBe(false);
    expect(isWearable({ ...outfit('flats'), top: outfit('flats').bottom }, 'female')).toBe(false);
  });

  it('o pijama não se escolhe ao criar um Red, mas usa peças que existem', () => {
    for (const gender of GENDERS) {
      expect(isWearable(PAJAMAS, gender)).toBe(false);
      expect(clothesFor('top', gender)).toContain(PAJAMAS.top.item);
      expect(clothesFor('bottom', gender)).toContain(PAJAMAS.bottom.item);
    }
  });

  it('a roupa do dia serve, varia e nunca repete o modelo da camisa de ontem nem o pijama', () => {
    const random = createRandom(3);
    for (const gender of GENDERS) {
      let yesterday: Outfit = outfit(gender === 'male' ? 'sneakers' : 'flats');
      const seen = new Set<string>();
      for (let day = 0; day < 300; day++) {
        const today = pickOutfit(gender, yesterday, random);
        expect(isWearable(today, gender)).toBe(true);
        expect(today.top.item).not.toBe(yesterday.top.item);
        for (const slot of SLOTS) expect(WARDROBE[today[slot].item].colors).toContain(today[slot].color);
        expect(today.top.color).not.toBe(PAJAMAS.top.color);
        seen.add(JSON.stringify(today));
        yesterday = today;
      }
      expect(seen.size).toBeGreaterThan(150);
    }
  });
});
