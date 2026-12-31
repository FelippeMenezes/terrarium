import { lerp, smooth } from '../../../sim/math.ts';
import { ANKLE, SPINE, thighOf } from './body.ts';
import { curve, during, loop, TAU, wave } from './curves.ts';
import { type Act, type Arm, type Body, type Foot, planted, roomy } from './pose.ts';

// Sem sair do lugar: parado, dançando ou pendurado pelo cursor.

/** Para onde se olha, ao longo do ciclo: demora em um lado, volta e depois procura o outro. */
const GLANCE = [
  [0, 0],
  [0.1, 0],
  [0.17, 0.42],
  [0.32, 0.46],
  [0.4, 0.02],
  [0.57, -0.04],
  [0.64, -0.46],
  [0.8, -0.36],
  [0.88, 0],
  [1, 0],
] as const;
/** Braços cruzados na frente do peito. */
const folded = (b: Body): [Arm, Arm] => {
  const fold = (x: number, y: number, z: number, side: number): Arm => ({
    swing: 0.5,
    out: 0.3,
    bend: 1.8,
    to: [side * x, b.hipY + SPINE + y, z + b.belly * 0.6 + b.chest * 0.7],
    reach: 1,
    wrist: [0.3, 0],
  });
  return [fold(-3, -3.4, 4.6, 1), fold(-2.6, -4.8, 3.4, -1)];
};

/**
 * Parado: o peso em uma perna, e no meio do ciclo ele passa para a outra. Respira, olha em volta (os
 * olhos chegam antes da cabeça, e a cabeça, antes dos ombros) e faz um gesto da sua personalidade.
 */
export const ride: Act = (t, b, name) => {
  /** 1 com o peso na perna esquerda; -1, na direita. */
  const weight = 1 - 2 * smooth(t, 0.42, 0.53) + 2 * smooth(t, 0.91, 1);
  const breathing = wave(t * 3);
  const glance = curve(GLANCE, t);
  const eyes = curve(GLANCE, loop(t + 0.015)) - glance;
  const stoop = name === 'lazy' ? 0.17 : name === 'grumpy' ? 0.04 : 0;
  const hang = (side: number): Arm => ({
    // Do lado do quadril alto, o braço encosta no corpo e dobra um pouco mais.
    swing: 0.03 - stoop * 0.5 + breathing * 0.015, out: 0.14 + roomy(b) + breathing * 0.012,
    bend: 0.27 + side * weight * 0.07, turn: 0.25, wrist: [0.15, 0],
  });
  const arms: [Arm, Arm] = [hang(1), hang(-1)];
  let [yawn, tap] = [0, 0];
  if (name === 'grumpy') {
    arms.splice(0, 2, ...folded(b));
    // O pé livre bate no chão, impaciente.
    tap = during(t, 0.6, 0.86) * (0.5 - 0.5 * Math.cos((t - 0.6) * 24 * TAU));
  } else if (name === 'social') {
    // Mão na cintura
    arms[1] = {
      ...arms[1],
      to: [-(b.hip + 1.5), b.hipY + 3.4, 0.6],
      reach: during(t, 0.1, 0.46),
      elbow: [1, 0.1, -0.5],
      wrist: [0.2, 0],
    };
  } else if (name === 'glutton') {
    // Alisa a barriga
    const rub = t * 12 * TAU;
    arms[1] = {
      ...arms[1],
      to: [-0.6 + Math.cos(rub) * 1.3, b.hipY + 5.4 + Math.sin(rub) * 0.9, b.waist * 0.74 + b.belly + 1.9],
      reach: during(t, 0.58, 0.88),
      wrist: [0.4, 0],
    };
  } else {
    // Boceja, com a mão na boca
    yawn = during(t, 0.6, 0.82, 0.08);
    arms[1] = { ...arms[1], to: [-4.4, b.hipY + SPINE + 6, 7.8], reach: yawn, wrist: [0.25, 0] };
  }
  const foot = (side: number): Foot => {
    // A perna sem peso descansa um pouco à frente, com a ponta mais aberta.
    const free = side > 0 ? 0 : 1;
    return { ...planted(b, side, free ? 1.4 : -0.5, free ? 0.38 : 0.2), pitch: free * tap * 0.32 };
  };
  return {
    hip: [weight * 0.95, b.hipY - 0.12 - (1 - weight * weight) * 0.25, 0],
    pelvis: [0.02, weight * 0.05, weight * 0.08],
    chest: [stoop - yawn * 0.12 + breathing * 0.012, glance * 0.2 - weight * 0.03, -weight * 0.07],
    head: [stoop * 0.5 - 0.03 - yawn * 0.14, glance, weight * 0.02 - glance * 0.05],
    feet: [foot(1), foot(-1)],
    arms,
    gaze: [Math.max(-1, Math.min(1, glance * 0.8 + eyes * 5)), 0.04],
    breath: breathing * 0.45,
    mouthOpen: yawn * 0.9, eyeOpen: yawn > 0 ? b.eye * (1 - yawn * 0.85) : undefined,
  };
};

/** Dançar, na festa. */
export const dance: Act = (t, b, name) => {
  const side = wave(t);
  if (name === 'grumpy') {
    // Ranzinza não dança: braços cruzados e o pé batendo no ritmo.
    const tap = Math.max(0, wave(t * 2));
    return {
      hip: [-0.9, b.hipY - 0.1, 0], pelvis: [0, 0, -0.06], chest: [-0.05, 0, 0.06],
      head: [0.06, side * 0.14, 0.05],
      feet: [{ ...planted(b, 1, 1.5, 0.35), pitch: tap * 0.35 }, planted(b, -1)],
      arms: folded(b),
      gaze: [side * 0.4, 0],
    };
  }
  // Passo para o lado, dois por ciclo: os joelhos marcam cada batida e o quadril chega antes do peito.
  const low = name === 'lazy' ? 0.5 : 1;
  const dip = 0.5 - 0.5 * Math.cos(t * 2 * TAU);
  const late = wave(t - 0.07);
  const free = (s: number) => Math.max(0, -s * side) ** 1.5;
  const arm = (s: number): Arm => {
    const up = 0.5 + 0.5 * s * late;
    return {
      swing: lerp(0.2, 2.2, up * low),
      out: 0.4 + up * 0.35 * low,
      bend: lerp(1.5, 0.9, up * low),
      turn: 0.1,
      wrist: [0.1, late * 0.3],
    };
  };
  const foot = (s: number): Foot => ({
    at: [s * (thighOf(b)[0] + 1.8) + side * 0.6, ANKLE + free(s) * 2.6 * low, 0.6 + free(s) * 1.2],
    pitch: -free(s) * 0.5 * low,
    out: 0.3,
  });
  return {
    hip: [side * 2.4, b.hipY - 1.1 - (1 - dip) * 1.3 * low, 0],
    pelvis: [0.02, side * 0.12, side * 0.16 * low],
    chest: [0.04, -late * 0.2, -late * 0.12],
    head: [0.03 + (1 - dip) * 0.07, late * 0.12, late * 0.1],
    feet: [foot(1), foot(-1)],
    arms: [arm(1), arm(-1)],
    mouthOpen: name === 'lazy' ? 0 : 0.6, smile: name === 'lazy' ? 0.6 : 1.3,
  };
};

/** Seguro pelo alto, na ponta do cursor: ombros encolhidos, braços abertos e as pernas soltas, que balançam. */
export const dangle: Act = (t, b) => {
  const leg = (side: number): Foot => {
    const kick = wave(t + (side > 0 ? 0 : 0.5));
    return {
      at: [side * (thighOf(b)[0] + 1.1), ANKLE + 1.6 + Math.max(0, kick) * 1.4, -1.5 + kick * 3.2],
      pitch: -0.75 - kick * 0.15,
      out: 0.25,
    };
  };
  const arm = (side: number): Arm => ({
    swing: 0.2 + wave(t + side * 0.2) * 0.12,
    out: 0.75 + roomy(b) + wave(t * 2 + side * 0.1) * 0.05,
    bend: 0.75,
    turn: 0.1,
    wrist: [0.25, 0],
  });
  return {
    hip: [0, b.hipY, 0],
    pelvis: [-0.08, wave(t) * 0.06, 0], chest: [0.08, -wave(t) * 0.05, 0], head: [0.2, wave(t) * 0.08, 0],
    feet: [leg(1), leg(-1)], arms: [arm(1), arm(-1)],
  };
};
