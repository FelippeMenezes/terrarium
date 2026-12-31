import { describe, expect, it } from 'vitest';
import { ATTRIBUTE_LABELS } from '../../labels.ts';
import { sampleRed } from '../../setup/sampleReds.ts';
import { World } from '../world/World.ts';
import { ATTRIBUTE_IDS, type Attributes, canRaise, isFairStart, NO_ATTRIBUTES, pointsLeft } from './attributes.ts';

const points = (some: Partial<Attributes>): Attributes => ({ ...NO_ATTRIBUTES, ...some });
const ONES = { vigor: 1, agility: 1, charm: 1, observation: 1, reasoning: 1, stamina: 1, luck: 1 };

describe('VALORES', () => {
  it('as iniciais dos nomes formam a palavra', () => {
    expect(ATTRIBUTE_IDS.map((id) => ATTRIBUTE_LABELS[id][0]).join('')).toBe('VALORES');
  });

  it('aceita os 8 pontos com uma ou duas habilidades em 2', () => {
    expect(isFairStart({ ...ONES, vigor: 2 })).toBe(true);
    expect(isFairStart({ ...ONES, vigor: 2, luck: 2, charm: 0 })).toBe(true);
  });

  it('recusa pontos a mais, a menos, três habilidades em 2 ou uma em 3', () => {
    expect(isFairStart(ONES)).toBe(false);
    expect(isFairStart({ ...ONES, vigor: 2, luck: 2 })).toBe(false);
    expect(isFairStart({ ...ONES, vigor: 2, luck: 2, charm: 2, agility: 0, stamina: 0 })).toBe(false);
    expect(isFairStart({ ...ONES, vigor: 3, luck: 0 })).toBe(false);
  });

  it('recusa número negativo, quebrado ou que falta', () => {
    expect(isFairStart({ ...ONES, vigor: 2, luck: 2, charm: 2, agility: -1 })).toBe(false);
    expect(isFairStart({ ...ONES, vigor: 1.5, luck: 1.5 })).toBe(false);
    expect(isFairStart({ vigor: 2 } as Attributes)).toBe(false);
  });

  it('só deixa pôr um ponto que respeite os limites', () => {
    expect(canRaise(NO_ATTRIBUTES, 'luck')).toBe(true);
    expect(canRaise(points({ luck: 2 }), 'luck')).toBe(false);
    const twoFavorites = points({ luck: 2, vigor: 2, charm: 1 });
    expect(canRaise(twoFavorites, 'charm')).toBe(false);
    expect(canRaise(twoFavorites, 'agility')).toBe(true);
    expect(canRaise({ ...ONES, vigor: 2 }, 'luck')).toBe(false);
  });

  it('em qualquer ordem de cliques, dá para gastar todos os pontos', () => {
    for (let shift = 0; shift < ATTRIBUTE_IDS.length; shift++) {
      const attributes = { ...NO_ATTRIBUTES };
      for (let id; (id = ATTRIBUTE_IDS.find((_, i) => canRaise(attributes, ATTRIBUTE_IDS[(i + shift) % 7]!)));) {
        attributes[ATTRIBUTE_IDS[(ATTRIBUTE_IDS.indexOf(id) + shift) % 7]!]++;
      }
      expect(pointsLeft(attributes)).toBe(0);
      expect(isFairStart(attributes)).toBe(true);
    }
  });

  it('os Reds iniciais são variados', () => {
    const kinds = new Set(Array.from({ length: 200 }, (_, i) => JSON.stringify(sampleRed(i).attributes)));
    expect(kinds.size).toBeGreaterThan(100);
  });

  it('o Red chega no nível 1, com os próprios pontos, e não os do formulário', () => {
    const world = new World(1);
    const data = sampleRed(0);
    const red = world.add(data)!;
    expect(red.level).toBe(1);
    expect(red.attributes).toEqual(data.attributes);
    expect(red.attributes).not.toBe(data.attributes);
  });
});
