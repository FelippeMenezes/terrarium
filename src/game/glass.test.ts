import { describe, expect, it } from 'vitest';
import { Layout, readPlan } from '../sim/layout';
import { CELL_WIDTH } from '../sim/map';
import { glassJoints } from './glass';

/** Casas em que há emenda no primeiro andar. */
const cells = (plan: string) => glassJoints(new Layout(readPlan([plan]))).map(({ x }) => x / CELL_WIDTH);

describe('emendas do vidro', () => {
  it('fica no meio de cada elevador', () => {
    expect(cells('s|s')).toEqual([3.5]);
  });

  it('fica na parede entre duas salas, uma vez só', () => {
    expect(cells('sp')).toEqual([3]);
    // O quarto módulo igual já é outra sala.
    expect(cells('ssss')).toEqual([9]);
  });

  it('não aparece dentro de uma sala fundida, nem ao lado de uma casa vazia', () => {
    expect(cells('sss')).toEqual([]);
    expect(cells('s.s')).toEqual([]);
  });
});
