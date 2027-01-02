import { describe, expect, it } from 'vitest';
import { sampleRed } from '../../setup/sampleReds.ts';
import type { NewResident } from '../types.ts';
import { World } from '../world/World.ts';
import { MAX_NAME_LENGTH, problemWith } from './newResident.ts';

const good = sampleRed(0);
const withLook = (look: Partial<NewResident['look']>): NewResident => ({ ...good, look: { ...good.look, ...look } });

describe('dados de um Red novo', () => {
  it('aceita todos os Reds de exemplo', () => {
    for (let i = 0; i < 48; i++) expect(problemWith(sampleRed(i))).toBeNull();
  });

  it('recusa nome vazio, só com espaços ou comprido demais', () => {
    expect(problemWith({ ...good, name: '' })).not.toBeNull();
    expect(problemWith({ ...good, name: '   ' })).not.toBeNull();
    expect(problemWith({ ...good, name: 'a'.repeat(MAX_NAME_LENGTH + 1) })).not.toBeNull();
    expect(problemWith({ ...good, name: 'a'.repeat(MAX_NAME_LENGTH) })).toBeNull();
  });

  it('recusa cor que não seja #rrggbb', () => {
    for (const color of ['red', '#fff', '#12345g', 'url(https://exemplo)']) {
      expect(problemWith(withLook({ skin: color }))).not.toBeNull();
      expect(problemWith(withLook({ hair: color }))).not.toBeNull();
      expect(problemWith(withLook({ hairTips: color }))).not.toBeNull();
      expect(problemWith(withLook({ eyes: color }))).not.toBeNull();
    }
  });

  it('recusa quem ficaria sem roupa, por não usar o Uniforme', () => {
    expect(problemWith(withLook({ noUniform: true }))).not.toBeNull();
  });

  it('recusa quem já chega com barriga de grávida', () => {
    expect(problemWith(withLook({ pregnant: true }))).not.toBeNull();
  });

  it('recusa VALORES fora das regras', () => {
    expect(problemWith({ ...good, attributes: { ...good.attributes, luck: 10 } })).not.toBeNull();
  });

  it('o mundo não cria um Red com dados errados', () => {
    const world = new World(1);
    expect(() => world.add({ ...good, name: '' })).toThrow();
    expect(world.residents).toHaveLength(0);
  });
});
