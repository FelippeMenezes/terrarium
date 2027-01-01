import { describe, expect, it } from 'vitest';
import { findByName } from './findByName.ts';

const reds = ['Saulo', 'Fábio', 'Ana', 'Mariana', 'Aninha', 'Ana'].map((name, i) => ({ id: i + 1, name }));
const idsFor = (text: string) => findByName(reds, text).map(({ id }) => id);

describe('busca de um Red pelo nome', () => {
  it('sem texto, traz todos em ordem alfabética, e os de mesmo nome por ordem de chegada', () => {
    expect(idsFor('  ')).toEqual([3, 6, 5, 2, 4, 1]);
  });

  it('ignora acentos e maiúsculas', () => {
    expect(idsFor('FABIO')).toEqual([2]);
    expect(idsFor('fáb')).toEqual([2]);
  });

  it('põe na frente quem começa pelo texto', () => {
    expect(idsFor('ana')).toEqual([3, 6, 4]);
  });

  it('não acha quem não existe, e não muda a lista do jogo', () => {
    expect(idsFor('zé')).toEqual([]);
    expect(reds[0]!.name).toBe('Saulo');
  });
});
