import { lerp, smooth } from '../../../sim/math.ts';
import { FLIP, handHeight, HANDS, strideAt, tireAt, tireFace } from '../../mechanisms/circuitMachines.ts';
import { CHARACTER_SCALE } from '../characters.ts';
import { ANKLE, thighOf } from './body.ts';
import { curve, during, wave } from './curves.ts';
import type { Act, Foot } from './pose.ts';
import type { Vec3 } from './vectors.ts';

// A sala de circuito. A altura das mãos na corda e o lugar do pneu vêm de circuitMachines.ts, e aqui o corpo é que os segue: por isso as mãos não
// saem deles, em nenhum dos seis corpos.

const units = (value: number) => value / CHARACTER_SCALE;

/** Onde cada mão segura a corda, vista por quem a balança. `t`: uma onda. */
export const ropeGrip = (t: number, side: number): Vec3 => [side * units(HANDS.apart), units(handHeight(t, side)), units(HANDS.ahead)];

/** Meio agachado, balança as duas pontas, uma de cada vez. O corpo vai atrás dos braços. */
export const ropes: Act = (t, b) => {
  const beat = wave(t);
  // Afunda um pouco a cada braço que desce: duas vezes por onda
  const dip = Math.abs(wave(t + 0.08));
  const foot = (side: number): Foot => ({ at: [side * (thighOf(b)[0] + 3.4), ANKLE, side * 1.4 - 1], pitch: 0, out: 0.4 });
  const hand = (side: number) => ({
    swing: 0.9, out: 0.2, bend: 0.8, to: ropeGrip(t, side), reach: 1, elbow: [0.7, -1, -0.5] as Vec3, wrist: [0.2, 0] as [number, number],
  });
  return {
    hip: [beat * 0.35, b.hipY - 7.9 - dip * 1.1, -4.2],
    pelvis: [0.34, -beat * 0.07, 0], chest: [0.57 + dip * 0.05, beat * 0.16, beat * 0.07],
    head: [0.12, -beat * 0.05, 0],
    feet: [foot(1), foot(-1)],
    knees: [[0.5, 0, 1], [-0.5, 0, 1]],
    arms: [hand(1), hand(-1)],
    mouthOpen: 0.3 + dip * 0.25, eyeOpen: b.eye * 0.85, smile: b.smile - 0.5, breath: 0.4 + dip * 0.5, gaze: [0, 0.1],
  };
};

/** Quanto falta para a mão chegar à beirada: no começo, segura a ponta do pneu; com ele mais alto, empurra mais perto do meio. */
const ALONG: readonly (readonly [number, number])[] = [[0.2, 1], [0.27, 1], [FLIP.upright, 0.8]];
/** Onde as mãos tocam o pneu, vistas por quem o joga, que já andou `strideAt`. */
export const tireGrip = (t: number): Vec3 => {
  const { ahead, y } = tireFace(tireAt(t), curve(ALONG, t));
  return [0, units(y) + lerp(HOOK, 0, smooth(tireAt(t), 0, 0.3)), units(ahead - strideAt(t)) - 0.9];
};
/** Com ele deitado, os dedos entram só um pouco embaixo: os punhos ficam mais altos. */
const HOOK = 4.6;
/** Do meio do corpo até cada mão. */
const APART = 5.6;

/** Os passos: quando cada pé sai do chão, quando pisa e onde, a partir do posto. Entre um e outro, ele não se mexe na sala. */
type Step = readonly [lifts: number, lands: number, at: number];
const STEPS: readonly (readonly Step[])[] = [
  [[0.28, 0.32, 17], [0.37, 0.41, 36], [0.66, 0.71, 21], [0.77, 0.82, 1]],
  [[0.15, 0.2, 9], [0.325, 0.37, 27], [0.415, 0.46, 29], [0.71, 0.765, 10], [0.825, 0.88, -1]],
];
const START = [1, -1];
/** Onde um pé está na sala, a partir do posto, e a altura dele. */
export function footAt(foot: 0 | 1, t: number): { ahead: number; lift: number } {
  let ahead = START[foot]!;
  for (const [lifts, lands, at] of STEPS[foot]!) {
    if (t <= lifts) break;
    if (t < lands) return { ahead: lerp(ahead, at, smooth(t, lifts, lands)), lift: Math.sin(((t - lifts) / (lands - lifts)) * Math.PI) * 2.6 };
    ahead = at;
  }
  return { ahead, lift: 0 };
}

/** Agacha, ergue o pneu, trava, entra embaixo dele e o empurra até tombar; confere a queda, volta de costas ao lugar e comemora. */
export const flip: Act = (t, b) => {
  const part = tireAt(Math.min(t, FLIP.upright));
  const down = smooth(t, 0, 0.07);
  const risen = smooth(part, 0.02, 0.36);
  const pushing = smooth(part, 0.25, 0.48);
  const free = smooth(t, FLIP.release, FLIP.release + 0.07);
  const hold = smooth(t, 0.03, 0.085) * (1 - free);
  const strain = during(t, 0.11, FLIP.release, 0.04);
  const shake = wave(t * 61) * strain * (1 - pushing * 0.5);
  const cheer = during(t, 0.885, 1, 0.045);
  // Quão agachado está: todo, com o pneu no chão; em pé, depois de soltá-lo
  const deep = down * (1 - risen) ** 1.2;
  const lean = (deep * 0.98 + down * (1 - deep) * (0.3 + pushing * 0.22)) * (1 - free);
  const body = units(strideAt(t));
  const foot = (i: 0 | 1, side: number): Foot => {
    const { ahead, lift } = footAt(i, t);
    return { at: [side * (thighOf(b)[0] + 2.2), ANKLE + lift, ahead - body], pitch: 0, out: 0.34 };
  };
  const grip = tireGrip(t);
  const hand = (side: number) => ({
    swing: 0.12 + cheer * 2.5, out: 0.2 + cheer * 0.35, bend: 0.35 + cheer * 0.5, to: [side * APART, grip[1], grip[2]] as Vec3, reach: hold,
    elbow: [0.8, lerp(0.1, -1, pushing), -0.4] as Vec3, wrist: [0.15, pushing * -0.9 * (1 - free)] as [number, number],
  });
  return {
    hip: [shake * 0.14, b.hipY - 0.2 - deep * 16.5 - down * (1 - deep) * (1 - free) * 2.4, -deep * 6.4 - pushing * (1 - free) * 2],
    pelvis: [lean * 0.72, 0, shake * 0.02], chest: [lean * 1.05 - cheer * 0.06, 0, shake * 0.025],
    head: [deep * 0.15 - pushing * 0.1 * (1 - free) + during(t, 0.5, 0.64) * 0.14 - cheer * 0.1, 0, 0],
    feet: [foot(0, 1), foot(1, -1)],
    knees: [[0.4, 0, 1], [-0.4, 0, 1]],
    arms: [hand(1), hand(-1)],
    mouthOpen: strain * 0.55 + cheer * 0.5, eyeOpen: b.eye * (1 - strain * 0.5), smile: b.smile - strain * 1.1 + cheer * 0.8,
    breath: 0.3 + strain * 0.7, gaze: [0, 0.12],
  };
};
