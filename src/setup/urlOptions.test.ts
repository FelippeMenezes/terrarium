import { describe, expect, it } from 'vitest';
import { MAX_RESIDENTS } from '../sim/world/settings.ts';
import { readUrlOptions } from './urlOptions.ts';

describe('opções da URL', () => {
  it('sem nada no endereço, vale o padrão', () => {
    expect(readUrlOptions('')).toEqual({ forceCanvas: false, population: 100 });
  });

  it('aceita uma população dentro do limite e o modo sem placa de vídeo', () => {
    expect(readUrlOptions('?reds=12&renderer=canvas')).toEqual({ forceCanvas: true, population: 12 });
    expect(readUrlOptions('?reds=0').population).toBe(0);
  });

  it('nunca passa do máximo de Reds', () => {
    expect(readUrlOptions('?reds=999999').population).toBe(MAX_RESIDENTS);
  });

  it.each(['-5', '1.5', '1e3', 'abc', '', 'Infinity', '99999999999', '<script>'])('recusa %j', (text) => {
    expect(readUrlOptions(`?reds=${encodeURIComponent(text)}`).population).toBe(100);
  });

  it('ignora um modo de desenho que não existe', () => {
    expect(readUrlOptions('?renderer=javascript:alert(1)').forceCanvas).toBe(false);
  });
});
