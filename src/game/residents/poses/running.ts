import { smooth } from '../../../sim/math.ts';
import type { Mood } from '../../../sim/residents/mood.ts';
import { RUN_REACH, RUN_STANCE } from '../characters.ts';
import { isHeavy, thighOf } from './body.ts';
import { curve, loop, sweep, TAU, wave } from './curves.ts';
import { type Act, type Arm, type Body, type Foot, roomy } from './pose.ts';
import { rolling, toesOf, type Tread } from './walking.ts';

// A corrida: entre um pé e outro, o corpo está no ar.

/** Como em GAIT, mas correndo: `pump` é a força dos braços, e `lift`, o quanto o calcanhar sobe. */
const RUN: Record<Mood, { pump: number; lean: number; chin: number; lift: number; bounce: number }> = {
  healthy: { pump: 1.1, lean: 0.17, chin: -0.06, lift: 1.05, bounce: 1.15 },
  tired: { pump: 0.6, lean: 0.24, chin: 0.05, lift: 0.75, bounce: 0.8 },
  exhausted: { pump: 0.35, lean: 0.34, chin: 0.22, lift: 0.6, bounce: 0.65 },
  dissatisfied: { pump: 1.15, lean: 0.27, chin: 0.02, lift: 1, bounce: 0.85 },
};
/** O do corpo robusto, como em walking.ts: `pump`, `lift` e `bounce` multiplicam; os outros somam. */
const HEAVY = { pump: 0.77, lean: -0.07, chin: 0.06, lift: 0.81, bounce: 0.96 };
/** O jeito de correr, já com o do corpo. */
function strideOf(name: Mood, b: Body) {
  const { pump, lean, chin, lift, bounce } = RUN[name];
  if (!isHeavy(b)) return RUN[name];
  return {
    pump: pump * HEAVY.pump, lean: lean + HEAVY.lean, chin: chin + HEAVY.chin, lift: lift * HEAVY.lift, bounce: bounce * HEAVY.bounce,
  };
}
/** Ângulo do pé: pisa quase chato, sai pela ponta e fica apontado para trás enquanto a perna dobra. */
const RUN_PITCH = [[0, 0.12], [0.05, 0], [0.17, 0], [0.35, -1], [0.5, -1.35], [0.72, -0.5], [0.9, 0.18], [1, 0.12]] as const;
/** Velocidade do chão em relação ao corpo, por ciclo. */
const RUN_BACK = -(RUN_REACH.front + RUN_REACH.back) / RUN_STANCE;
const TOE_OFF = rolling(-RUN_REACH.back, -1);
const TOUCHDOWN = rolling(RUN_REACH.front, 0.12);

/** Um pé ao longo da corrida. No ar: calcanhar ao bumbum, joelho à frente, e já recuando ao pisar. */
function bound(phase: number, lift: number): Tread {
  const p = loop(phase);
  const pitch = curve(RUN_PITCH, p);
  if (p <= RUN_STANCE) {
    const [z, y] = rolling(RUN_REACH.front + RUN_BACK * p, pitch);
    return { z, y, pitch, toes: toesOf(pitch, 1) };
  }
  const z = sweep(
    [[RUN_STANCE, TOE_OFF[0]], [0.5, -15.5], [0.68, -3], [0.85, 9], [0.94, 9.6], [1, TOUCHDOWN[0]]],
    p,
    [RUN_BACK * 0.7, RUN_BACK * 0.7],
  );
  const y = sweep(
    [
      [RUN_STANCE, TOE_OFF[1]],
      [0.5, 5 + 8 * lift],
      [0.66, 5 + 9 * lift],
      [0.84, 4 + 4.5 * lift],
      [0.94, 5],
      [1, TOUCHDOWN[1]],
    ],
    p,
    [20, -14],
  );
  return { z, y, pitch, toes: toesOf(pitch, 1 - smooth(p, RUN_STANCE, RUN_STANCE + 0.12)) };
}

/** Correr. */
export const run: Act = (t, b, name) => {
  const style = strideOf(name, b);
  const feet = [bound(t, style.lift), bound(t + 0.5, style.lift)] as const;
  const line = thighOf(b)[0] * 0.45 + 0.4;
  // Mais alto no meio do salto; mais baixo quando a perna de apoio cede, com o corpo em cima dela.
  const bounce = Math.cos((t - (RUN_STANCE + 0.5) / 2) * 2 * TAU);
  /** 1 com o peso no pé esquerdo; -1, no direito. */
  const weight = Math.cos((t - RUN_STANCE / 2) * TAU);
  /** 1 quando o joelho esquerdo está todo à frente. */
  const ahead = Math.cos((t + 0.12) * TAU);
  const arm = (side: number): Arm => {
    const swing = -side * ahead;
    const late = -side * Math.cos((t + 0.07) * TAU);
    // Cotovelo dobrado: atrás abre um pouco, à frente a mão sobe até o peito.
    return {
      swing: (swing * 0.72 - 0.12) * style.pump, out: 0.2 + roomy(b), bend: 1.5 + late * 0.3 * style.pump,
      turn: 0.26, wrist: [0.3, 0],
    };
  };
  return {
    hip: [weight * 0.5, b.hipY - 1.4 + bounce * 1.1 * style.bounce, 0],
    pelvis: [0.1, -ahead * 0.17, weight * 0.06],
    // Quem corre cai para a frente, e os ombros giram contra a bacia.
    chest: [style.lean - bounce * 0.025, ahead * 0.22, -weight * 0.04],
    head: [style.chin + 0.03 + bounce * 0.03, ahead * 0.03, 0],
    feet: feet.map(({ z, y, pitch, toes }, i) => ({ at: [(i ? -1 : 1) * line, y, z], pitch, toes, out: 0.05 })) as [Foot, Foot],
    arms: [arm(1), arm(-1)],
    mouthOpen: name === 'dissatisfied' ? 0 : 0.3 + bounce * 0.12, breath: wave(t * 2) * 0.4,
  };
};
