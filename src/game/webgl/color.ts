// Cores como a placa de vídeo as recebe: três números, de 0 a 255.

export type Color = [red: number, green: number, blue: number];

/** Lê uma cor escrita como no CSS: "#ff8000" vira [255, 128, 0]. */
export const hex = (color: string): Color => [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16)) as Color;

/** A mesma cor com mais ou menos luz: `light` = 1 não muda nada; 0,5 deixa pela metade. */
export const lit = (color: Color, light: number): Color => color.map((channel) => Math.min(255, channel * light)) as Color;
