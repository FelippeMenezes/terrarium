import { CARDIO, CARDIO_POSTS } from '../../../sim/furniture/index.ts';
import { PEDAL_HALF, pedalAt, pedalPitch, PERCH } from '../../mechanisms/cardioMachines.ts';
import { CHARACTER_SCALE } from '../characters.ts';
import { ANKLE } from './body.ts';
import { wave } from './curves.ts';
import type { Act, Foot } from './pose.ts';
import { apply, rotX, sub, type Vec3 } from './vectors.ts';

// A bicicleta ergométrica. Cada ciclo é uma volta dos pedais. Os pés seguem a mesma conta que os move (cardioMachines.ts), e por isso não escapam, em
// nenhum dos seis corpos. Na esteira não há pose própria: vale a de correr.

const { bike } = CARDIO;
/** Um ponto da bicicleta, a partir do eixo dos pedais, visto por quem está nela: x para a esquerda dele, y a partir do pedal mais baixo, z à frente. */
const onBike = (aside: number, x: number, y: number): Vec3 => [
  aside / CHARACTER_SCALE, (y - PERCH.bike.height) / CHARACTER_SCALE, (x + bike.x - CARDIO_POSTS.bike.x) / CHARACTER_SCALE,
];
/** Do tornozelo até a sola, embaixo da parte da frente do pé, que é a que empurra. */
const SOLE: Vec3 = [0, -ANKLE, 3.4];

/** Onde cada mão segura o guidão. `side`: 1 = a esquerda. */
export const handleFor = (side: number): Vec3 => onBike(side * bike.grip.apart, bike.grip.x, bike.grip.y);
/** Onde a sola encosta no pedal. */
export function soleFor(side: number, t: number): Vec3 {
  const turns = t + (side > 0 ? 0 : 0.5);
  const { x, y } = pedalAt(turns);
  return onBike(side * bike.pedal, x, bike.axle + y + PEDAL_HALF);
}

/** Pedala curvado sobre o guidão, com o corpo jogando de um lado para o outro, ofegante. */
export const pedal: Act = (t, b, mood) => {
  const worn = mood === 'exhausted' ? 1 : mood === 'tired' ? 0.45 : 0;
  /** 1 com o pé esquerdo no meio da descida, que é quando ele faz força. */
  const push = wave(t);
  const pant = wave(t * 2);
  const [, seat, back] = onBike(0, bike.saddle.x, bike.saddle.y);
  const foot = (side: number): Foot => {
    const pitch = pedalPitch(t + (side > 0 ? 0 : 0.5));
    return { at: sub(soleFor(side, t), apply(rotX(-pitch), SOLE)), pitch, out: 0.04 };
  };
  const hand = (side: number) => ({
    swing: 0.9, out: 0.15, bend: 0.5, to: handleFor(side), reach: 1, elbow: [0.6, -1, -0.2] as Vec3, wrist: [0.3, 0] as [number, number],
  });
  return {
    hip: [push * 0.35, seat + b.hip * 0.72 + 0.2, back],
    pelvis: [0.16, 0, push * 0.05],
    chest: [0.42 + worn * 0.08 + pant * 0.015, push * 0.05, -push * 0.05],
    head: [0.04 + worn * 0.26 + pant * 0.04, 0, push * 0.05],
    feet: [foot(1), foot(-1)],
    knees: [[0.16, 0, 1], [-0.16, 0, 1]],
    arms: [hand(1), hand(-1)],
    mouthOpen: 0.3 + pant * 0.12, breath: 0.5 + pant * 0.5, gaze: [0, 0.05 - worn * 0.2],
  };
};
