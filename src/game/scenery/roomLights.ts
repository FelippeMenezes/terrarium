import type { Room } from '../../sim/aquarium/layout.ts';
import { MODULE_WIDTH } from '../../sim/aquarium/map.ts';
import { CLINIC, isAllGlass, LAB, ledsOf, type Modules, POWER, RADAR, ROOMS } from '../../sim/furniture/index.ts';
import type { Activity } from '../../sim/types.ts';
import { ROOM_INNER } from './rooms.ts';

// As lâmpadas de cada sala. Servem para gravar a luz nos ambientes (tools/bake) e para
// iluminar os Reds na hora. Assim os dois recebem a mesma luz.

type Color = [number, number, number];
/** Uma lâmpada: onde está, que cor tem e até onde alcança. */
interface Lamp {
  /** A partir do meio da sala: x, altura e profundidade. */
  at: [number, number, number];
  tint: Color;
  reach: number;
}
/** A luz de uma sala: a que vem de todo lado e as três lâmpadas. */
interface Lighting { ambient: Color; lamps: [Lamp, Lamp, Lamp] }

const lamp = (at: Lamp['at'], [r, g, b]: Color, power: number, reach: number): Lamp =>
  ({ at, tint: [r * power, g * power, b * power], reach });

/** A luz de cada LED do teto sai logo abaixo da ponta dela. */
const leds = (modules: Modules, tint: Color, power: number): Lamp[] => {
  const height = ROOM_INNER.height - POWER.led.height - 10;
  // Uma sozinha clareia a sala menor; nas outras, cada uma cuida do seu módulo.
  return ledsOf(modules).map((x) => lamp([x, height, POWER.led.depth], tint, power, 330));
};
/** São sempre três luzes, por causa do shader: onde faltam lâmpadas, `fill` completa com luz refletida. */
const withFill = (modules: Modules, lamps: Lamp[], fill: (x: number) => Lamp): Lighting['lamps'] => {
  const [a, b, c] = lamps;
  if (modules === 3) return [a!, b!, c!];
  if (modules === 2) return [fill(0), a!, b!];
  return [fill(-MODULE_WIDTH * 0.225), fill(MODULE_WIDTH * 0.225), a!];
};

// Luz neutra e fraca: ninguém mora aqui, e os quartos precisam se destacar
const plain = (modules: Modules): Lighting => ({
  ambient: [0.27, 0.27, 0.32],
  lamps: withFill(modules, leds(modules, [0.8, 0.88, 1], 0.95), (x) => lamp([x, 150, 110], [1, 0.9, 0.76], 0.55, 185)),
});

// Sem lâmpada nenhuma: a luz da casa atravessa o vidro por todos os lados
const daylight = (): Lighting => ({
  ambient: [0.5, 0.54, 0.55],
  lamps: [
    lamp([-90, 170, 0], [1, 0.97, 0.9], 0.75, 420),
    lamp([90, 170, 0], [1, 0.97, 0.9], 0.55, 420),
    lamp([0, 60, 200], [0.7, 0.9, 0.95], 0.3, 300),
  ],
});

/** A luz da lanterna do ambiente clínico sai um pouco à frente da lente, na direção em que ela aponta. */
const torchLight = (({ head, tail }) => {
  const ahead = 0.12;
  return lamp([head.x + (head.x - tail.x) * ahead, head.y + (head.y - tail.y) * ahead, head.depth + (head.depth - tail.depth) * ahead], [1, 0.97, 0.88], 1.1, 90);
})(CLINIC.torch);

const ROOM_LIGHTS: Partial<Record<Activity, (modules: Modules) => Lighting>> = {
  idle: plain,
  glass: daylight,
  entrance: daylight,
  // A mesma das salas vazias: neutra, para o verde das placas-mãe não mudar de cor
  generate: plain,
  // Um pouco mais quente que as outras, para dar fome
  cook: (modules) => ({
    ambient: [0.3, 0.28, 0.29],
    lamps: withFill(modules, leds(modules, [1, 0.94, 0.84], 0.95), (x) =>
      lamp([x, 150, 110], [1, 0.86, 0.66], 0.6, 185),
    ),
  }),
  // Também neutra: os azulejos já são claros
  water: plain,
  storage: plain,
  // Branca e mais clara que as outras, como a de um consultório. Na pequena, uma das luzes de enchimento é a
  // lanterna. Nas outras, as três luzes que o shader aceita já são das LEDs
  clinic: (modules) => ({
    ambient: [0.32, 0.34, 0.36],
    lamps: withFill(modules, leds(modules, [0.9, 0.97, 1], 1.02), (x) => (x < 0 ? torchLight : lamp([x, 150, 110], [0.94, 1, 0.98], 0.55, 185))),
  }),
  // Branca e fria. Uma das luzes de enchimento é o brilho azulado do telão
  lab: (modules) => ({
    ambient: [0.29, 0.31, 0.36],
    lamps: withFill(modules, leds(modules, [0.88, 0.96, 1], 1.05), (x) => (x < 0
      ? lamp([LAB.phone.x, LAB.phone.y, 195], [0.45, 0.8, 1], 0.6, 110)
      : lamp([x, 150, 110], [0.9, 0.95, 1], 0.6, 185))),
  }),
  // Branca, como a de um galpão. Mais fraca que a do laboratório: o alumínio claro já devolve muita luz
  factory: (modules) => ({
    ambient: [0.27, 0.29, 0.32],
    lamps: withFill(modules, leds(modules, [0.94, 0.97, 1], 0.95), (x) => lamp([x, 150, 110], [1, 0.95, 0.88], 0.55, 185)),
  }),
  // Um pouco quente, como a de uma sala de costura
  atelier: (modules) => ({
    ambient: [0.31, 0.3, 0.31],
    lamps: withFill(modules, leds(modules, [1, 0.96, 0.88], 1), (x) => lamp([x, 150, 110], [1, 0.9, 0.76], 0.55, 185)),
  }),
  // Branca e forte, como a de toda academia, com um pouco de luz quente embaixo
  gym: (modules) => ({
    ambient: [0.32, 0.33, 0.36],
    lamps: withFill(modules, leds(modules, [0.94, 0.98, 1], 1.1), (x) => lamp([x, 130, 90], [1, 0.9, 0.78], 0.62, 200)),
  }),
  // Clara e um pouco quente, com a luz de enchimento perto dos alvos
  range: (modules) => ({
    ambient: [0.31, 0.3, 0.3],
    lamps: withFill(modules, leds(modules, [1, 0.97, 0.9], 1.05), (x) => lamp([x, 145, 130], [1, 0.95, 0.86], 0.6, 190)),
  }),
  // Clara e fresca, como a luz do dia, com a de enchimento entre os dois aparelhos
  cardio: (modules) => ({
    ambient: [0.33, 0.34, 0.35],
    lamps: withFill(modules, leds(modules, [0.97, 1, 0.98], 1.1), (x) => lamp([x, 130, 95], [1, 0.95, 0.86], 0.62, 200)),
  }),
  // Branca e forte, de galpão de tijolos, com a de enchimento entre a corda e o pneu
  circuit: (modules) => ({
    ambient: [0.31, 0.32, 0.34],
    lamps: withFill(modules, leds(modules, [0.96, 0.98, 1], 1.1), (x) => lamp([x - 10, 130, 95], [1, 0.93, 0.82], 0.62, 200)),
  }),
  // Penumbra, como em toda sala de radar: LEDs fracas e, no meio, o brilho verde da tela
  radar: (modules) => ({
    ambient: [0.23, 0.27, 0.28],
    lamps: withFill(modules, leds(modules, [0.84, 0.95, 1], 0.84), () =>
      lamp([RADAR.screen.x, RADAR.screen.y, 185], [0.35, 1, 0.55], 0.75, 130)),
  }),
  // Penumbra azulada, com um pouco de luz quente e baixa, como a de um abajur, perto do armário
  bedroom: (modules) => ({
    ambient: [0.2, 0.25, 0.46],
    lamps: withFill(modules, leds(modules, [0.55, 0.66, 1], 0.95), (x) =>
      lamp([x, 150, 110], [1, 0.72, 0.45], 0.62, 175),
    ),
  }),
};

/** Luz de uma sala. A ferramenta que gera a arte usa os mesmos valores. */
export function lightingOf(activity: Activity, modules: Modules): Lighting {
  const light = ROOM_LIGHTS[activity];
  if (!light) throw new Error(`Falta a luz do ambiente ${activity}`);
  return light(modules);
}

/** Luz apagada: a de toda sala trancada, menos a de vidro, que não tem lâmpada para apagar. */
export const isUnlit = ({ locked, activity }: Pick<Room, 'locked' | 'activity'>): boolean => locked && !isAllGlass(activity);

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
  // Roda para cada Red, a cada quadro: escreve número por número, sem criar listas pelo caminho
  for (let i = 0; i < lamps.length; i++) {
    const { at, tint, reach } = lamps[i]!;
    const dx = at[0] - x;
    const dy = at[1] - height - CHEST;
    const dz = depth - at[2];
    const size = Math.hypot(dx, dy, dz) || 1;
    // Quanto mais longe da lâmpada, mais fraca a luz
    const fall = 1 / (1 + (size * size * 1.6) / (reach * reach));
    const first = 3 + i * 6;
    out[first] = dx / size;
    out[first + 1] = dy / size;
    out[first + 2] = dz / size;
    for (let channel = 0; channel < 3; channel++) out[first + 3 + channel] = tint[channel]! * fall;
  }
}
