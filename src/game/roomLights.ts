import type { Activity } from '../sim/types';

// As lâmpadas de cada sala, com os mesmos valores usados para gerar os ambientes
// (lightAt e ambient, em tools/bake/rooms.glsl). Assim o boneco recebe a luz do lugar.

type Color = [number, number, number];
interface Lamp {
  /** A partir do meio da sala: x, altura e profundidade. */
  at: [number, number, number];
  tint: Color;
  reach: number;
}
interface Lighting { ambient: Color; lamps: [Lamp, Lamp, Lamp] }

const lamp = (at: Lamp['at'], [r, g, b]: Color, power: number, reach: number): Lamp =>
  ({ at, tint: [r * power, g * power, b * power], reach });

const LIGHTING: Record<Activity | 'shaft', Lighting> = {
  sleep: {
    ambient: [0.2, 0.25, 0.46],
    lamps: [
      lamp([-230, 56, 194], [1, 0.58, 0.25], 1.15, 105),
      lamp([230, 56, 194], [1, 0.58, 0.25], 1.15, 105),
      lamp([0, 150, 34], [0.42, 0.52, 0.95], 0.85, 420),
    ],
  },
  party: {
    ambient: [0.38, 0.2, 0.36],
    lamps: [
      lamp([-250, 120, 64], [1, 0.3, 0.62], 1.05, 230),
      lamp([255, 125, 64], [0.4, 0.5, 1], 1.1, 230),
      lamp([0, 140, 24], [1, 0.66, 0.5], 0.8, 330),
    ],
  },
  eat: {
    ambient: [0.42, 0.33, 0.24],
    lamps: [
      lamp([-30, 124, 160], [1, 0.74, 0.42], 1.2, 190),
      lamp([190, 124, 160], [1, 0.74, 0.42], 1.2, 190),
      lamp([0, 150, 14], [1, 0.86, 0.66], 0.8, 420),
    ],
  },
  shaft: {
    ambient: [0.34, 0.38, 0.42],
    lamps: [
      lamp([-90, 190, -56], [1, 0.94, 0.85], 1.2, 400),
      lamp([130, 60, -76], [0.5, 0.65, 0.8], 0.7, 400),
      lamp([0, 150, 114], [0.7, 0.9, 1], 0.3, 90),
    ],
  },
};

/** Luz ambiente e, para cada lâmpada, direção e cor: 7 trios de números. */
export const LIGHT_SIZE = 21;
/** Altura do peito, onde a luz é medida. */
const CHEST = 40;

/** Escreve em `out` a luz que chega em um ponto da sala. */
export function lightAt(
  out: Float32Array, place: Activity | 'shaft', x: number, height: number, depth: number,
): void {
  const { ambient, lamps } = LIGHTING[place];
  out.set(ambient, 0);
  lamps.forEach(({ at, tint, reach }, i) => {
    const [dx, dy, dz] = [at[0] - x, at[1] - height - CHEST, depth - at[2]];
    const size = Math.hypot(dx, dy, dz) || 1;
    const fall = 1 / (1 + (size * size * 1.6) / (reach * reach));
    out.set([dx / size, dy / size, dz / size], 3 + i * 6);
    out.set([tint[0] * fall, tint[1] * fall, tint[2] * fall], 6 + i * 6);
  });
}
