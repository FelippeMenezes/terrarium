import type { Clip } from '../characters.ts';
import { SPINE } from './body.ts';
import { wave } from './curves.ts';
import type { Arm, Body, Pose } from './pose.ts';

// O jeito de corpo da grávida, somado a qualquer animação de andar ou de ficar parado. O peso na frente puxa o corpo, e ela o
// equilibra: joga as costas para trás, abre os pés e apoia a mão na lombar.

/** Quanto o exausto se curva ao andar (`stoop`, em walking.ts). Curvada assim, ela dobraria a barriga: por isso se desfaz. */
const UNSTOOP = 0.34;
/** Quanto as costas vão para trás e a bacia, para a frente: juntas, dão a curva funda da lombar. */
const LEAN = 0.1;
const TILT = 0.07;

/** A mão na lombar, com o cotovelo para trás. */
const onBack = (b: Body, side: number, arm: Arm): Arm => ({
  ...arm, to: [side * b.waist * 0.72, b.hipY + 4.6, -b.waist * 0.95], reach: 1, elbow: [1, 0, -0.7], wrist: [0.2, 0],
});

/** A mão que alisa a barriga por cima, devagar. */
const onBelly = (b: Body, side: number, t: number, arm: Arm): Arm => ({
  ...arm,
  to: [side * 2.6, b.hipY + SPINE - 5.2 + wave(t * 4) * 0.7, 10.4 - wave(t * 4) * 0.5],
  reach: 1, elbow: [1, -0.5, 0], wrist: [0.5, 0],
});

const isWalk = (clip: Clip) => clip === 'walk' || clip === 'away' || clip === 'toward';
const isCarry = (clip: Clip) => clip === 'carry' || clip === 'carryAway' || clip === 'carryToward';

/** Acerta a pose para o corpo da grávida. Nas animações de trabalho nada muda: as mãos têm lugar certo. */
export function withBelly(pose: Pose, clip: Clip, t: number, b: Body): Pose {
  if (!isWalk(clip) && !isCarry(clip) && clip !== 'ride') return pose;
  const [px, py, pz] = pose.pelvis ?? [0, 0, 0];
  const [cx, cy, cz] = pose.chest ?? [0, 0, 0];
  const [hx, hy, hz] = pose.head ?? [0, 0, 0];
  const walking = isWalk(clip);
  const [left, right] = pose.arms;
  return {
    ...pose,
    pelvis: [px + TILT, py, pz],
    chest: [cx - LEAN - (walking ? UNSTOOP : 0), cy, cz],
    // A cabeça volta para a frente, para olhar o caminho; cansada, pende só um pouco
    head: [hx + (walking ? -0.14 : 0.04), hy, hz],
    feet: pose.feet.map((foot, i) => ({
      ...foot, at: [foot.at[0] + (i ? -0.7 : 0.7), foot.at[1], foot.at[2]], out: (foot.out ?? 0) + 0.16,
    })) as Pose['feet'],
    arms: isCarry(clip) ? pose.arms
      : walking ? [left, onBack(b, -1, right)] : [onBelly(b, 1, t, left), onBack(b, -1, right)],
  };
}
