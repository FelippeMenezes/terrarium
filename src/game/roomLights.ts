import { type Modules, ROOMS } from '../sim/furniture.ts';
import type { Room } from '../sim/layout.ts';
import { MODULE_WIDTH } from '../sim/map.ts';
import type { Activity } from '../sim/types.ts';

// As lâmpadas de cada sala. Servem para gravar a luz nos ambientes (tools/bake) e para
// iluminar os Reds na hora. Assim os dois recebem a mesma luz.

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

const ROOM_LIGHTS: Partial<Record<Activity, (modules: Modules) => Lighting>> = {
  sleep: (modules) => {
    const half = (modules * MODULE_WIDTH) / 2;
    // Luz quente e baixa, como a de um abajur, dos dois lados do closet
    const warm = (x: number) => lamp([x, 150, 110], [1, 0.72, 0.45], 0.62, 130 + half * 0.25);
    return {
      ambient: [0.2, 0.25, 0.46],
      lamps: [warm(-half * 0.45), warm(half * 0.45), lamp([0, 172, 34], [0.42, 0.52, 0.95], 0.85, 300 + half * 0.3)],
    };
  },
};

/** Luz de uma sala. A ferramenta que gera a arte usa os mesmos valores. */
export function lightingOf(activity: Activity, modules: Modules): Lighting {
  const light = ROOM_LIGHTS[activity];
  if (!light) throw new Error(`Falta a luz do ambiente ${activity}`);
  return light(modules);
}

const SHAFT: Lighting = {
  ambient: [0.34, 0.38, 0.42],
  lamps: [
    lamp([-90, 190, -56], [1, 0.94, 0.85], 1.2, 400),
    lamp([130, 60, -76], [0.5, 0.65, 0.8], 0.7, 400),
    lamp([0, 150, 114], [0.7, 0.9, 1], 0.3, 90),
  ],
};

const SIZES: Modules[] = [1, 2, 3];
/** Prontas de antemão, para não criar objetos a cada quadro. */
const LIGHTING: Partial<Record<Activity, Lighting[]>> = Object.fromEntries(
  ROOMS.map((activity) => [activity, SIZES.map((modules) => lightingOf(activity, modules))]),
);

/** Luz ambiente e, para cada lâmpada, direção e cor: 7 trios de números. */
export const LIGHT_SIZE = 21;
/** Altura do peito, onde a luz é medida. */
const CHEST = 40;

/** Escreve em `out` a luz que chega em um ponto da sala, ou do elevador, se `room` é null. */
export function lightAt(
  out: Float32Array, room: Pick<Room, 'activity' | 'modules'> | null, x: number, height: number, depth: number,
): void {
  const { ambient, lamps } = (room && LIGHTING[room.activity]?.[room.modules - 1]) ?? SHAFT;
  out.set(ambient, 0);
  lamps.forEach(({ at, tint, reach }, i) => {
    const [dx, dy, dz] = [at[0] - x, at[1] - height - CHEST, depth - at[2]];
    const size = Math.hypot(dx, dy, dz) || 1;
    const fall = 1 / (1 + (size * size * 1.6) / (reach * reach));
    out.set([dx / size, dy / size, dz / size], 3 + i * 6);
    out.set([tint[0] * fall, tint[1] * fall, tint[2] * fall], 6 + i * 6);
  });
}
