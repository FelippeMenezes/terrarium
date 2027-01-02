import { describe, expect, it } from 'vitest';
import { CLOTHES_IDS, WARDROBE } from '../../sim/residents/wardrobe.ts';
import { GARMENTS, underwear, UNIFORM_SKIN, UNIFORM_SLEEVE } from './garments.ts';
import { HEMS } from './skinLayout.ts';

// Só os nomes dos arquivos: nada é carregado.
const files = Object.keys({
  ...import.meta.glob('/public/models/shoes/*.bin'),
  ...import.meta.glob('/public/skins/*.webp', { query: '?url' }),
});

describe('corte das roupas', () => {
  it('toda roupa tem um corte do tipo certo e o arquivo dela', () => {
    for (const id of CLOTHES_IDS) {
      expect(GARMENTS[id].kind, id).toBe(WARDROBE[id].slot);
      // Faltou? Rode "npm run bake:skins -- <roupa>", ou "bake:models" para um calçado.
      expect(files, id).toContain(WARDROBE[id].slot === 'shoes' ? `/public/models/shoes/${id}.bin` : `/public/skins/${id}.webp`);
    }
  });

  it('toda barra fica onde a malha tem anéis para formar a dobra', () => {
    for (const [id, cut] of Object.entries(GARMENTS)) {
      if (cut.kind === 'top') {
        expect(HEMS.torso, id).toContain(-cut.hem);
        if (cut.sleeve) expect(HEMS.arm, id).toContain(cut.sleeve);
      }
      if (cut.kind === 'bottom') expect(HEMS.leg, id).toContain(cut.leg);
    }
  });

  it('o Uniforme existe, e a manga dele acaba onde a malha tem anéis', () => {
    expect(files).toContain(`/public/skins/${UNIFORM_SKIN}.webp`);
    expect(HEMS.arm).toContain(UNIFORM_SLEEVE);
  });

  it('a roupa de baixo, que cobre a espera, existe para os dois gêneros', () => {
    for (const gender of ['female', 'male'] as const) expect(files).toContain(`/public/skins/${underwear(gender)}.webp`);
  });
});
