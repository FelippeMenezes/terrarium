// Formato dos arquivos de public/models, combinado entre tools/bake/bake-models.mjs, que grava, e
// ResidentModels.ts, que lê.

/**
 * Por vértice: posição (3 Int16), 2 ossos, normal (3 Int8), peso, luz, material, parte do corpo
 * (REGIONS), folga de um pano largo (LOOSE_MAX) e lugar na skin (2 Uint16).
 */
export const VERTEX_BYTES = 20;
/** Unidades do Red x este número = valor gravado. */
export const POSITION_SCALE = 512;

/** De que é feito cada ponto da malha: é por este número que o shader escolhe a pintura. */
export const MATERIALS = {
  SKIN: 1, HAIR: 2, CLOTH: 3, BREAD: 7, LEAF: 8, MEAT: 9, SOLE: 11, FACE: 14, METAL: 15, DARK: 16,
} as const;
