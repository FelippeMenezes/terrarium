// O molde das skins: que ponto da imagem veste que ponto do corpo. A mesma imagem serve aos 6
// corpos, porque as medidas aqui são relativas: "na altura do peito", "no meio da coxa".
// Quem usa: bake-models.mjs (grava o lugar de cada vértice), paint-skins.js (pinta) e o jogo.

/** Tamanho da imagem de uma roupa. Potência de 2, por causa do mipmap no WebGL 1. */
export const SKIN_WIDTH = 512;
/** Altura da imagem de uma roupa, em pontos. */
export const SKIN_HEIGHT = 256;

export type Region = 'torso' | 'arm' | 'leg';
/**
 * Cada parte aparece duas vezes, lado a lado: frente e costas. Na horizontal, a imagem dá meia
 * volta no corpo. Na vertical, vai de `top` (alto da imagem) a `bottom`.
 * Tronco: altura a partir do quadril. Braço: 0 = ombro, 1 = punho. Perna: 0 = quadril,
 * 1 = tornozelo. Os dois lados usam o mesmo desenho.
 */
export const CHARTS: Record<Region, { x: number; width: number; top: number; bottom: number }> = {
  torso: { x: 0, width: 140, top: 19, bottom: -5 },
  arm: { x: 280, width: 44, top: -0.15, bottom: 1.05 },
  leg: { x: 368, width: 72, top: -0.1, bottom: 1.05 },
};
/** Comprimento do braço e da perna que o pintor e o shader usam para medir a partir da barra. */
export const LIMB = { arm: 16, leg: 24 };

/** Número de cada parte do corpo, gravado no vértice. 0 = não é pele que se veste. */
export const REGIONS: Record<Region, number> = { torso: 1, arm: 2, leg: 3 };
/** Maior distância que um pano largo fica do corpo, gravada em um byte por vértice. */
export const LOOSE_MAX = 4;

/**
 * Onde uma roupa pode terminar. Ali a malha tem anéis bem juntos, e a barra dobrada sai redonda, em
 * vez de serrilhada.
 */
export const HEMS: Record<Region, number[]> = { torso: [-1.6, 0.8], arm: [0.36, 0.5, 0.93], leg: [0.44, 0.82] };
/** Altura da dobra na barra das mangas e das calças, e quanto ela salta. */
export const CUFF = { height: 2, thick: 0.5 };

/** Lugar na imagem, de 0 a 1. `around`: -1 e 1 são os lados do corpo; 0, o meio. */
export function skinPoint(region: Region, back: boolean, around: number, along: number): [u: number, v: number] {
  const { x, width, top, bottom } = CHARTS[region];
  const left = x + (back ? width : 0);
  // Sem encostar na borda: o vizinho vazaria com a imagem reduzida.
  const inside = Math.min(1, Math.max(-1, around));
  return [
    (left + 2 + (inside * 0.5 + 0.5) * (width - 4)) / SKIN_WIDTH,
    Math.min(1, Math.max(0, (top - along) / (top - bottom))),
  ];
}
