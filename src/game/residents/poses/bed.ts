import { BUNK } from '../../../sim/furniture/index.ts';
import { lerp, smooth } from '../../../sim/math.ts';
import type { Personality } from '../../../sim/types.ts';
import { CHARACTER_SCALE, CLIPS, lieFall, lieRoll, lieSeat, lieSwing, RUNG } from '../characters.ts';
import { ANKLE, legOf, SPINE, thighOf } from './body.ts';
import { loop, TAU, wave } from './curves.ts';
import { type Act, type Arm, type Body, ELBOW, type Foot, type Pose, roomy } from './pose.ts';
import { between, mul, rotX, rotZ, type Vec3 } from './vectors.ts';

// O beliche: deitar, dormir e subir a escada. O corpo, as mãos e o caminho até a cama usam as mesmas curvas (lieSeat,
// lieSwing e lieFall, em characters.ts), senão a mão descolaria do colchão.

/** Altura do colchão, em unidades do Red. */
const MATTRESS = BUNK.height / CHARACTER_SCALE;
/** Um pouco menos que um quarto de volta: o travesseiro ergue os ombros. */
const RECLINE = 1.42;

/**
 * De costas para a cama: olha para trás, inclina o tronco, apoia as mãos e senta. Boceja, puxa as
 * pernas e deita de costas, com a sola dos pés virada para o vidro.
 */
export const lie = (t: number, b: Body): Pose => {
  // O último quadro da folha já é deitado por completo.
  const k = Math.min(1, (t * CLIPS.lie.length) / (CLIPS.lie.length - 1));
  const [seat, swing, fall] = [lieSeat(k), lieSwing(k), lieFall(k)];
  const deep = b.hip * 0.72;
  const hip: Vec3 = [0, lerp(b.hipY, deep + 0.4, seat), 0];
  const root = rotX(-fall * RECLINE);
  /** Ninguém senta de tronco reto: ele vai à frente para o peso continuar sobre os pés. */
  const hinge = Math.sin(smooth(k, 0.08, 0.46) * Math.PI);
  // Arredondado: sin(π) não dá zero exato, e o bocejo nunca terminaria.
  const yawn = Math.max(0, Math.sin(smooth(k, 0.43, 0.68) * Math.PI) - 1e-6);
  const brace = smooth(k, 0.1, 0.24) * (1 - smooth(k, 0.42, 0.5));
  const prop = smooth(k, 0.6, 0.7) * (1 - smooth(k, 0.8, 0.95));
  /** No fim, as mãos descansam na barriga. */
  const rest = smooth(k, 0.84, 1);
  const half = legOf(b) / 2;
  const [thighX] = thighOf(b);
  const foot = (side: number): Foot => {
    // Uma perna sobe um pouco depois da outra.
    const up = smooth(k, side > 0 ? 0.55 : 0.59, side > 0 ? 0.76 : 0.8);
    // Em pé, a perna alcança o chão inteira; sentado, só a canela pende da beirada.
    const floor = Math.max(ANKLE - MATTRESS * seat, hip[1] - lerp(legOf(b), half, seat) - 1);
    const sitting: Vec3 = [side * (thighX + 0.8), floor, lerp(0, half + 0.5, seat)];
    const lying: Vec3 = [side * (thighX + 0.6), ANKLE + 0.4, legOf(b) - 0.35];
    const at = between(sitting, lying, up);
    at[1] += Math.sin(up * Math.PI) * 5;
    return { at, pitch: lerp(-0.12 * seat, 1.3, up), out: 0.25 };
  };
  const arm = (side: number): Arm => {
    const mouth = side < 0 ? yawn : 0;
    return {
      swing: lerp(0.05, 0.32, fall),
      out: lerp(0.16, 0.3, seat) + roomy(b),
      bend: lerp(0.3, 0.95, fall),
      turn: lerp(0.2, 0.55, fall),
      to:
        mouth > 0
          ? [side * 1.6, hip[1] + SPINE + 7, 7.2]
          : between(
              [side * (b.hip + 2), lerp(MATTRESS * (1 - seat) + 1.4, 1.4, Math.max(seat, prop)), lerp(-5, -8, prop)],
              [side * 3.4, hip[1] + b.waist * 0.8 + b.belly + 1.9, -6],
              rest,
            ),
      reach: Math.max(mouth, brace, prop * 0.8, rest),
      // Deitado, o cotovelo cai para o colchão, que está às costas.
      elbow: between(ELBOW, [1.1, -0.1, -1], rest),
      wrist: [0.15, brace * -0.7],
    };
  };
  return {
    hip, root,
    pelvis: [hinge * 0.35 - seat * (1 - fall) * 0.1, 0, 0],
    chest: [hinge * 0.62 + seat * (1 - fall) * 0.1 - yawn * 0.14 + Math.sin(fall * Math.PI) * 0.3, 0, 0],
    head: [hinge * 0.3 - yawn * 0.2 + Math.sin(fall * Math.PI) * 0.35 + fall * 0.08, hinge * (1 - seat) * 0.5, 0],
    feet: [foot(1), foot(-1)],
    knees: [[0.15, 0.2 + swing * 3, 1], [-0.15, 0.2 + swing * 3, 1]],
    arms: [arm(1), arm(-1)],
    mouthOpen: yawn, smile: lerp(b.smile, 0.3, seat),
    eyeOpen: lerp(b.eye, 0, Math.max(smooth(k, 0.75, 0.95), yawn * 0.9)),
  };
};

/** O mesmo começo, mas termina de ladinho: joelhos dobrados e uma mão embaixo do rosto. */
export const lieSide = (t: number, b: Body): Pose => {
  const back = lie(t, b);
  const k = Math.min(1, (t * CLIPS.lie.length) / (CLIPS.lie.length - 1));
  const roll = lieRoll(k);
  // De lado, quem encosta no colchão é a largura do quadril. A frente do corpo vira para -x.
  const hip: Vec3 = [roll * 4, lerp(back.hip[1], b.hip * 0.92 + 0.4, roll), 0];
  const aside = rotZ(roll * 1.42);
  const half = legOf(b) / 2;
  const curl = (foot: Foot, x: number, y: number, z: number): Foot => (
    { at: between(foot.at, [x, y, z], roll), pitch: lerp(foot.pitch, 0.9, roll), out: 0.1 }
  );
  const tuck = (arm: Arm, to: Vec3): Arm => ({
    ...arm,
    elbow: ELBOW,
    to: between(arm.to!, to, roll),
    reach: Math.max(arm.reach!, roll),
    wrist: [0.2, 0],
  });
  const chest = SPINE * 0.98;
  return {
    ...back,
    hip, root: mul(aside, back.root!),
    head: [back.head![0] + roll * 0.18, 0, roll * 0.12],
    // A perna de cima dobra mais que a de baixo.
    feet: [curl(back.feet[0], -1.5, 2.6, half * 1.25), curl(back.feet[1], -3, b.hip * 1.25 + 1.4, half * 0.95)],
    knees: [between(back.knees![0], [-1, 0, 0.3], roll), between(back.knees![1], [-1, 0.1, 0.2], roll)],
    footing: aside,
    arms: [tuck(back.arms[0], [-4.6, 2.2, -chest - 7.5]), tuck(back.arms[1], [-5.4, b.chest * 0.9 + 1.5, -chest + 1.5])],
  };
};

/** De olhos fechados, com a boca acompanhando a respiração. */
export const asleep = (pose: Pose, t: number, name: Personality): Pose => ({
  ...pose, breath: wave(t), eyeOpen: 0, smile: name === 'grumpy' ? -0.6 : 0.5, mouthOpen: Math.max(0, wave(t - 0.05)) * 0.4,
});

// ---------- Escada ----------

/**
 * Escada do beliche. Enquanto o corpo sobe, o pé de apoio desce em relação a ele na mesma medida:
 * assim fica parado no degrau. Pés e mãos se alternam, em cruz.
 */
export const climb: Act = (t, b) => {
  const rung = RUNG / CHARACTER_SCALE;
  /** Altura em relação ao corpo: um degrau acima no começo do apoio, e zero no fim. */
  const grip = (phase: number) => { const p = loop(phase); return p < 0.5 ? rung * (1 - p * 2) : rung * smooth(p, 0.52, 0.96); };
  /** Fora do apoio, afasta-se da escada para passar pelo degrau. */
  const clear = (phase: number) => { const p = loop(phase); return p < 0.5 ? 0 : Math.sin((p - 0.5) * TAU); };
  const push = Math.cos(t * TAU);
  const foot = (side: number, phase: number): Foot => ({
    at: [side * (thighOf(b)[0] + 0.5), ANKLE + grip(phase), 3.4 - clear(phase) * 3], pitch: -clear(phase) * 0.35, out: 0.15,
  });
  const arm = (side: number, phase: number): Arm => ({
    swing: 1.6, out: 0.3, bend: 0.8, to: [side * 5.4, b.hipY + SPINE + 1.5 + grip(phase), 9.6 - clear(phase) * 2.2], reach: 1,
    wrist: [0.1 + clear(phase) * 0.2, 0],
  });
  return {
    // O peso passa para o lado do pé que empurra.
    hip: [wave(t) * 1.1, b.hipY - 0.6, -1.6 - b.belly * 0.4],
    pelvis: [0.08, push * 0.05, wave(t) * 0.07],
    chest: [0.13, -push * 0.09, -wave(t) * 0.07],
    head: [-0.22, push * 0.1, 0],
    feet: [foot(1, t), foot(-1, t + 0.5)],
    knees: [[0.5, 0, 1], [-0.5, 0, 1]],
    arms: [arm(1, t + 0.5), arm(-1, t)],
  };
};
