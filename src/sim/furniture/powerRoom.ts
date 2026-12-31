// A sala de gerar energia (`generate`): rodas de hamster, engrenagens, motor, carregador de pilhas e os enfeites do chão.

import { CM, MODULE_WIDTH } from '../aquarium/map.ts';
import { POWER } from './installations.ts';
import { type BySize, middlesOf, type Modules } from './modules.ts';
import type { PlacedSpot } from './spots.ts';

/**
 * Roda de hamster de arame, de 16 cm por dentro: um Red corre em pé nela sem bater a cabeça. O eixo fica só atrás,
 * e a frente é aberta, para ele entrar. Medidas de profundidade a partir do vidro.
 */
export const WHEEL = {
  /** Do eixo até onde os pés pisam. */
  radius: 8 * CM,
  front: 122,
  width: 7 * CM,
  /** Altura do degrau: de onde se pisa, embaixo, até o chão. */
  step: 6,
  /** Arame de 3 mm nas travessas, e de 4 mm nos dois aros. */
  bar: 0.15 * CM,
  rim: 0.2 * CM,
  bars: 36,
  spokes: 6,
  /** Do meio do módulo, onde fica o carregador, até o eixo de cada uma das duas rodas. */
  spread: 95,
};

/** Onde se corre: no meio da largura da roda. */
export const WHEEL_DEPTH = WHEEL.front + WHEEL.width / 2;

/** Do eixo até a beirada de fora dos aros. */
export const WHEEL_REACH = WHEEL.radius + WHEEL.bar + WHEEL.rim;

/** Altura do eixo. */
export const WHEEL_AXLE = WHEEL.step + WHEEL.radius;

/** Duas rodas por módulo: 2, 4 ou 6. */
export const wheelsOf = (modules: Modules): number[] =>
  middlesOf(modules).flatMap((middle) => [middle - WHEEL.spread, middle + WHEEL.spread]);

/**
 * Engrenagens no meio de cada roda, girando com ela: a creme fica presa no eixo, onde os raios se juntam, e toca o
 * pinhão de latão, em cima, no eixo de um motorzinho de brinquedo, que ao contrário serve de gerador.
 * `front`: profundidade da face da frente. Os raios passam por dentro da creme e na frente do pinhão.
 * `radius`: até o meio dos dentes, onde uma encosta na outra. A creme tem 4 cm para aparecer atrás de quem corre.
 */
export const GEARS = {
  gear: { radius: 2 * CM, teeth: 40, front: 179, thick: 10 },
  pinion: { radius: 0.5 * CM, teeth: 10, front: 184, thick: 5 },
};

/** Do meio da creme até a ponta dos dentes: ver gearOutline, em wheels.ts. */
export const GEAR_REACH = GEARS.gear.radius + 1.2;

/** Altura do eixo do pinhão e do motor: em cima da creme, com os dentes encaixados. */
export const PINION_HEIGHT = WHEEL_AXLE + GEARS.gear.radius + GEARS.pinion.radius;

/** O motorzinho atrás de cada roda, que faz o papel de gerador. */
export const MOTOR = { radius: 1.05 * CM, length: 2.5 * CM };

/**
 * Carregador de pilhas no meio de cada módulo, em pé, encostado na parede do fundo: recebe os fios das duas rodas.
 * Tem 7 x 11,5 x 2,8 cm, e por isso é mais alto que um Red.
 */
export const CHARGER = { brand: 'DuraVoltz', halfWidth: 3.5 * CM, height: 11.5 * CM, depth: 2.8 * CM };

/** Pilhas AA, de 14,5 x 50,5 mm. `at`: x de cada uma, a partir do meio do carregador; `bottom`: altura em que se apoiam. */
export const BATTERY = { radius: 0.725 * CM, length: 4.95 * CM, bottom: 11.5, at: [-20.7, -6.9, 6.9, 20.7] };

/** Uma pilha solta: `turn` é o quanto está virada, em radianos, se deitada. */
interface LooseBattery { x: number; depth: number; turn: number | 'standing' }

/**
 * Pilhas a mais no chão, só de enfeite (pedido do dono): na sala menor, em frente ao carregador; nas outras, entre as
 * rodas que não têm carregador no meio. Ficam além de onde se caminha (FREE_DEPTH), e por isso não são obstáculo.
 */
export const LOOSE_BATTERIES: BySize<LooseBattery[]> = {
  1: [{ x: 0, depth: 140, turn: 0.2 }],
  2: [{ x: -27, depth: 138, turn: 0.24 }, { x: 27, depth: 146, turn: -0.3 }, { x: 2, depth: 178, turn: 'standing' }],
  3: [
    { x: -MODULE_WIDTH / 2 - 27, depth: 146, turn: -0.26 }, { x: -MODULE_WIDTH / 2 + 26, depth: 138, turn: 0.2 },
    { x: MODULE_WIDTH / 2 - 14, depth: 140, turn: 0.22 }, { x: MODULE_WIDTH / 2 + 24, depth: 168, turn: 'standing' },
  ],
};

/**
 * Rolos de fio de reserva junto das pilhas soltas, só de enfeite, nas três salas (pedido do dono): na menor, ao
 * lado da pilha; nas outras, atrás das deitadas, e empilhados, para aparecer por cima delas, e em frente a
 * cada carregador. É o mesmo fio vermelho de 3 mm do resto da sala, enrolado em `turns` voltas por camada e preso com
 * duas abraçadeiras. `radius`: até a volta de fora. `level`: em que rolo da pilha ele está, a partir de baixo.
 * `onGear`: a pilha está em cima de uma engrenagem deitada, e não no chão. `turn`: para onde sai a ponta desencapada.
 */
export const COIL = { radius: 12, turns: 2, layers: 3, tail: 12 };

/**
 * Um rolo de fio. `level`: 0 no chão, 1 em cima de outro. `turn`: giro no próprio eixo. `onGear`: em cima da
 * engrenagem.
 */
interface WireCoil { x: number; depth: number; level: number; turn: number; onGear?: true }

/**
 * Os três rolos em frente a um carregador, nas salas média e maior: dois empilhados em cima de uma engrenagem de reserva,
 * de um lado, e um sozinho do outro.
 * `side`: 1 = os empilhados à esquerda; -1 = à direita.
 */
const coilsAtCharger = (middle: number, side: 1 | -1): WireCoil[] => [
  { x: middle - side * 24, depth: 142, level: 0, turn: side > 0 ? Math.PI / 2 : 0, onGear: true },
  { x: middle - side * 22.5, depth: 143, level: 1, turn: side > 0 ? 0.9 : 2.2, onGear: true },
  { x: middle + side * 12.5, depth: 146, level: 0, turn: side > 0 ? 0 : Math.PI / 2 },
];

/** Onde estão os rolos de fio, por tamanho de sala. */
export const WIRE_COILS: BySize<WireCoil[]> = {
  1: [
    { x: -38.5, depth: 142, level: 0, turn: Math.PI / 2 },
    { x: -37, depth: 144, level: 1, turn: 0.7 },
    { x: 38.5, depth: 143, level: 0, turn: 0 },
  ],
  2: [
    { x: -34, depth: 180, level: 0, turn: Math.PI / 2 },
    { x: -32.5, depth: 181, level: 1, turn: 0.7 },
    { x: -35, depth: 179, level: 2, turn: 2 },
    { x: 35, depth: 184, level: 0, turn: 0 },
    { x: 33.5, depth: 183, level: 1, turn: 1.2 },
    ...coilsAtCharger(-MODULE_WIDTH / 2, 1),
    ...coilsAtCharger(MODULE_WIDTH / 2, -1),
  ],
  3: [
    { x: -MODULE_WIDTH / 2 - 34, depth: 181, level: 0, turn: Math.PI / 2 },
    { x: -MODULE_WIDTH / 2 - 35.5, depth: 180, level: 1, turn: 1.3 },
    { x: -MODULE_WIDTH / 2 + 34, depth: 180, level: 0, turn: 0 },
    { x: -MODULE_WIDTH / 2 + 32.5, depth: 181, level: 1, turn: 0.6 },
    { x: -MODULE_WIDTH / 2 + 34.5, depth: 179, level: 2, turn: 2 },
    { x: MODULE_WIDTH / 2 - 26, depth: 180, level: 0, turn: Math.PI / 2 },
    { x: MODULE_WIDTH / 2 - 24.5, depth: 181, level: 1, turn: 0.8 },
    { x: MODULE_WIDTH / 2 + 43, depth: 190, level: 0, turn: 0 },
    ...coilsAtCharger(-MODULE_WIDTH, 1),
    ...coilsAtCharger(0, -1),
    ...coilsAtCharger(MODULE_WIDTH, -1),
  ],
};

/** Altura de um rolo de fio, e a da parte de baixo dele, a partir do chão. */
export const COIL_TALL = COIL.layers * POWER.wire * 2;

/** Altura da base de um rolo. */
export const coilBottom = ({ level, onGear }: WireCoil): number => (onGear ? GEARS.gear.thick : 0) + level * COIL_TALL;

/**
 * Engrenagens cremes de reserva, só de enfeite, nas salas média e maior (pedido do dono): uma em frente a cada
 * carregador, deitada no chão, embaixo dos dois rolos de fio empilhados. Sem o eixo, têm um furo no meio.
 */
const gearAtCharger = (middle: number, side: 1 | -1) => ({ x: middle - side * 23, depth: 143 });

/** As engrenagens de reserva, uma em frente a cada carregador. */
export const SPARE_GEARS: BySize<{ x: number; depth: number }[]> = {
  1: [],
  2: [gearAtCharger(-MODULE_WIDTH / 2, 1), gearAtCharger(MODULE_WIDTH / 2, -1)],
  3: [gearAtCharger(-MODULE_WIDTH, 1), gearAtCharger(0, -1), gearAtCharger(MODULE_WIDTH, -1)],
};

/**
 * Motorzinhos de reserva, com o pinhão, só de enfeite (pedido do dono): um por carregador, nas três salas, deitado
 * sobre o lado chato, com o pinhão virado para o vidro. `x` e `depth`: do meio da lata; `turn`: quanto está virado,
 * em radianos; `bottom`: em que altura se apoia. Na sala menor não sobra chão, e ele fica em cima do rolo sozinho.
 */
export const SPARE_MOTORS: BySize<{ x: number; depth: number; turn: number; bottom?: number }[]> = {
  1: [{ x: 33, depth: 145, turn: 0, bottom: COIL_TALL }],
  2: [{ x: -MODULE_WIDTH / 2 + 38.5, depth: 156, turn: -0.25 }, { x: MODULE_WIDTH / 2 - 38.5, depth: 156, turn: 0.25 }],
  3: [
    { x: -MODULE_WIDTH + 38.5, depth: 156, turn: -0.25 }, { x: -38.5, depth: 156, turn: 0.25 },
    { x: MODULE_WIDTH - 38.5, depth: 156, turn: 0.25 },
  ],
};

/** Do meio da lata até a face da frente do pinhão e até o fundo da tampa de trás. */
export const SPARE_MOTOR_ENDS = { front: MOTOR.length / 2 + 2.4 + GEARS.pinion.thick, back: MOTOR.length / 2 + 3.4 };

/** Lugares de trabalho da sala de energia: um dentro de cada roda. */
export const wheelSpotsOf = (modules: Modules): PlacedSpot[] =>
  wheelsOf(modules).map((x) => ({ kind: 'wheel', x, depth: WHEEL_DEPTH }));
