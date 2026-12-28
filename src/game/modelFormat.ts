// Formato de public/models/residents.bin, combinado entre tools/bake/bake-models.mjs, que
// grava, e ResidentModels.ts, que lê.

/** Por vértice: posição (3 Int16), 2 ossos, normal (3 Int8), peso, luz, material e 2 de sobra. */
export const VERTEX_BYTES = 16;
/** Unidades do boneco x este número = valor gravado. */
export const POSITION_SCALE = 512;

export const MATERIALS = {
  SKIN: 1, HAIR: 2, SHIRT: 3, PANTS: 4, SHOE: 5, EYE: 6, BREAD: 7, LEAF: 8, MEAT: 9, PILLOW: 10,
  SOLE: 11, BROW: 12, BLANKET: 13, FACE: 14,
} as const;
