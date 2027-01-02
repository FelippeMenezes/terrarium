// O corte de cada roupa. Camisetas, regatas, calças e bermudas são skins: imagens pintadas sobre o
// corpo (tools/bake/paint-skins.js) a partir destas medidas. Só o calçado é um modelo 3D.
// Mudou ou criou uma? Rode "npm run bake:skins -- nome-da-roupa" (calçado: "bake:models").

import type { ClothesId } from '../../sim/residents/wardrobe.ts';

/** O que toda roupa de pano tem. */
interface Cloth {
  /** 0 = colada no corpo; 1 = larga. O corpo engorda sob a roupa, e a skin ganha volume. */
  fit: number;
}
/** Corte de uma parte de cima. */
interface Top extends Cloth {
  kind: 'top';
  /** Fim da manga: 0 = ombro, 0,5 = cotovelo, 1 = punho. Um dos valores de HEMS. Regata não tem. */
  sleeve: number;
  /** Até onde desce, abaixo do quadril. Também de HEMS. */
  hem: number;
  /** Meia largura da gola e quanto o decote desce. */
  neck: [half: number, drop: number];
  vNeck?: boolean;
  /** Só regata: onde a alça termina, e quanto a cava desce. */
  strap?: [outer: number, armhole: number];
  print?: 'band' | 'ribs' | 'trim' | 'jersey' | 'puffer';
}
/** Corte de uma parte de baixo. */
interface Bottom extends Cloth {
  kind: 'bottom';
  /** Fim da perna: 0 = quadril, 0,5 = joelho, 1 = tornozelo. Também de HEMS. */
  leg: number;
  print?: 'jeans' | 'cargo';
}
/** Os calçados são modelos 3D, e não têm corte. */
interface Shoes {
  kind: 'shoes';
  model: 'sneaker' | 'flat' | 'flipFlop';
}
type Garment = Top | Bottom | Shoes;

/** O corte de cada roupa do guarda-roupa. */
export const GARMENTS: Record<ClothesId, Garment> = {
  'tee-basic': { kind: 'top', fit: 0.55, sleeve: 0.36, hem: 1.6, neck: [2.7, 1.9] },
  'tee-vneck': { kind: 'top', fit: 0.35, sleeve: 0.36, hem: -0.8, neck: [2.7, 4.8], vNeck: true },
  'tee-oversized': { kind: 'top', fit: 1, sleeve: 0.5, hem: 1.6, neck: [2.9, 1.8], print: 'band' },
  'tank-basic': { kind: 'top', fit: 0.35, sleeve: 0, hem: -0.8, neck: [2.9, 4], strap: [4.8, 5], print: 'ribs' },
  'tank-racer': { kind: 'top', fit: 0.3, sleeve: 0, hem: -0.8, neck: [2.6, 3.6], strap: [4.1, 6], print: 'trim' },
  'tank-jersey': { kind: 'top', fit: 0.9, sleeve: 0, hem: 1.6, neck: [2.8, 3.8], strap: [5.1, 5.4], print: 'jersey' },
  // Jaqueta aberta sobre uma camisa polo, em uma pintura só.
  'puffer-jacket': { kind: 'top', fit: 0.5, sleeve: 0.93, hem: 1.6, neck: [2.3, 1.7], print: 'puffer' },
  pants: { kind: 'bottom', fit: 0.5, leg: 0.82, print: 'jeans' },
  shorts: { kind: 'bottom', fit: 0.75, leg: 0.44, print: 'cargo' },
  sneakers: { kind: 'shoes', model: 'sneaker' },
  flats: { kind: 'shoes', model: 'flat' },
  'flip-flops': { kind: 'shoes', model: 'flipFlop' },
};

/** A skin do Uniforme de todo Red: a camada de baixo, sob qualquer roupa. Cobre do pescoço aos punhos e aos tornozelos. */
export const UNIFORM_SKIN = 'uniform';
/** O vermelho dele. Mais fechado que o da seleção: senão, o contorno de quem foi escolhido sumiria na roupa. */
export const UNIFORM_COLOR = '#c8161e';
/** Onde a manga dele acaba: um dos valores de HEMS. */
export const UNIFORM_SLEEVE = 0.93;
/** Roupa de baixo de quem ainda espera a roupa chegar, por gênero. Não faz parte do guarda-roupa. */
export const underwear = (gender: 'female' | 'male') => `underwear-${gender}` as const;
/** Altura do cós, acima do quadril. */
export const WAISTBAND = 3;
