// O molde das skins: que ponto da imagem veste que ponto do corpo. A mesma imagem serve aos 6
// corpos, porque as medidas aqui são relativas: "na altura do peito", "no meio da coxa".
// Quem usa: bake-models.mjs (grava o lugar de cada vértice), paint-skins.js (pinta) e o jogo.

/** Tamanho da imagem de uma roupa. Potência de 2, por causa do mipmap no WebGL 1. */
export const SKIN_WIDTH = 512;
export const SKIN_HEIGHT = 256;

export type Region = 'torso' | 'arm' | 'leg';
/**
 * Cada parte aparece duas vezes, lado a lado: frente e costas. Na horizontal, a imagem dá meia
 * volta no corpo. Na vertical, vai de `top` (alto da imagem) a `bottom`.
 * Tronco: altura a partir do quadril, em um corpo padrão com o peito em 13 e o pescoço em 18.
 * Braço: 0 = ombro, 1 = punho. Perna: 0 = quadril, 1 = tornozelo. Os dois lados usam o mesmo desenho.
 */
export const CHARTS: Record<Region, { x: number; width: number; top: number; bottom: number }> = {
  torso: { x: 0, width: 140, top: 20, bottom: -10 },
  arm: { x: 280, width: 44, top: -0.12, bottom: 1.08 },
  leg: { x: 368, width: 72, top: -0.12, bottom: 1.08 },
};
/** A imagem passa um pouco da meia volta, para a costura do lado não mostrar o vazio. */
export const SPREAD = 1.25;
export const TORSO_CHEST = 13;

/** Número de cada parte do corpo, gravado no vértice. 0 = não é pele que se veste. */
export const REGIONS: Record<Region, number> = { torso: 1, arm: 2, leg: 3 };
/** Maior distância que um pano largo fica do corpo, gravada em um byte por vértice. */
export const LOOSE_MAX = 4;

/** Altura em uma parte do corpo, de 0 (alto da imagem) a 1. */
export function skinHeight(region: Region, along: number): number {
  const { top, bottom } = CHARTS[region];
  return Math.min(1, Math.max(0, (top - along) / (top - bottom)));
}

/** Direção em que o pano se afasta da pele: quase só para os lados. Embaixo da barriga, seguir a
 * pele levaria a barra da camisa para baixo. */
export const CLOTH_LIFT = 0.25;

/** Lugar na imagem, de 0 a 1. `around`: -1 e 1 são os lados do corpo; 0, o meio. */
export function skinPoint(region: Region, back: boolean, around: number, along: number): [u: number, v: number] {
  const { x, width } = CHARTS[region];
  const left = x + (back ? width : 0);
  // Sem encostar na borda: o vizinho vazaria com a imagem reduzida.
  const inside = Math.min(SPREAD, Math.max(-SPREAD, around)) / SPREAD;
  return [
    (left + 1 + (inside * 0.5 + 0.5) * (width - 2)) / SKIN_WIDTH,
    skinHeight(region, along),
  ];
}
