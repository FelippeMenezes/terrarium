// O corte de cada roupa. Camisetas, regatas, calças e bermudas são skins: imagens pintadas sobre o
// corpo (tools/bake/paint-skins.js) a partir destas medidas. Só o calçado é um modelo 3D.
// Mudou ou criou uma? Rode "npm run bake:skins -- nome-da-roupa" (calçado: "bake:models").

import type { ClothesId } from '../sim/wardrobe.ts';

interface Cloth {
  /** 0 = colada no corpo; 1 = larga. O corpo engorda sob a roupa, e a skin ganha volume. */
  fit: number;
}
export interface Top extends Cloth {
  kind: 'top';
  /** Fim da manga: 0 = ombro, 0,5 = cotovelo, 1 = punho. Regata não tem. */
  sleeve: number;
  /** Até onde desce, abaixo do quadril. */
  hem: number;
  /** Meia largura da gola e quanto o decote desce. */
  neck: [half: number, drop: number];
  vNeck?: boolean;
  /** Só regata: onde a alça termina, e quanto a cava desce. */
  strap?: [outer: number, armhole: number];
  print?: 'band' | 'ribs' | 'trim' | 'jersey';
}
export interface Bottom extends Cloth {
  kind: 'bottom';
  /** Fim da perna: 0 = quadril, 0,5 = joelho, 1 = tornozelo. */
  leg: number;
  print?: 'jeans' | 'cargo';
}
export interface Shoes {
  kind: 'shoes';
  model: 'sneaker' | 'flat' | 'flipFlop';
}
export type Garment = Top | Bottom | Shoes;

export const GARMENTS: Record<ClothesId, Garment> = {
  'tee-basic': { kind: 'top', fit: 0.55, sleeve: 0.34, hem: 3, neck: [2.9, 2.6] },
  'tee-vneck': { kind: 'top', fit: 0.3, sleeve: 0.27, hem: 2.4, neck: [2.9, 6], vNeck: true },
  'tee-oversized': { kind: 'top', fit: 1, sleeve: 0.5, hem: 5.2, neck: [3.1, 2.6], print: 'band' },
  'tank-basic': { kind: 'top', fit: 0.3, sleeve: 0, hem: 2.6, neck: [3.1, 5], strap: [4.9, 5], print: 'ribs' },
  'tank-racer': { kind: 'top', fit: 0.22, sleeve: 0, hem: 2.2, neck: [2.7, 4.6], strap: [3.9, 6], print: 'trim' },
  'tank-jersey': { kind: 'top', fit: 0.9, sleeve: 0, hem: 5, neck: [3, 4.4], strap: [5.2, 5.6], print: 'jersey' },
  pants: { kind: 'bottom', fit: 0.6, leg: 1.03, print: 'jeans' },
  shorts: { kind: 'bottom', fit: 1, leg: 0.47, print: 'cargo' },
  sneakers: { kind: 'shoes', model: 'sneaker' },
  flats: { kind: 'shoes', model: 'flat' },
  'flip-flops': { kind: 'shoes', model: 'flipFlop' },
};

/** Roupa de baixo de quem ainda espera a roupa chegar, por gênero. Não faz parte do guarda-roupa. */
export const underwear = (gender: 'female' | 'male') => `underwear-${gender}` as const;
/** Altura do cós, acima do quadril. */
export const WAISTBAND = 2.4;
