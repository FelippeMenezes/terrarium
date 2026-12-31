// Ingredientes da cozinha, no tamanho real: perto de um Red de 10 cm, um tomate-cereja é quase do tamanho da cabeça.

/** As comidas que existem. Cada uma tem um modelo 3D e duas cores, crua e pronta. */
export const FOOD_IDS = ['sausage', 'cheese', 'tomato', 'carrot', 'broccoli'] as const;
export type Food = (typeof FOOD_IDS)[number];

/** A maior medida de cada um, em centímetros. Os modelos (tools/bake/bake-models.mjs) partem dela. */
export const FOOD_SIZE: Record<Food, number> = { sausage: 1.9, cheese: 1.3, tomato: 1.8, carrot: 2, broccoli: 2 };
