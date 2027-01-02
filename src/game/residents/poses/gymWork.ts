import { GYM, GYM_POSTS } from '../../../sim/furniture/index.ts';
import { smooth } from '../../../sim/math.ts';
import { barAt, handleAt } from '../../mechanisms/gymMachines.ts';
import { ANKLE, SPINE, SPINE_BENDS, thighOf } from './body.ts';
import { during, wave } from './curves.ts';
import type { Act, Foot } from './pose.ts';
import { seen } from './storageWork.ts';
import { add, apply, between, turned, type Vec3 } from './vectors.ts';
import { WORK_YAW } from './workYaw.ts';

// A academia: um exercício por aparelho. A altura da barra e a do pegador vêm de gymMachines.ts, e aqui o corpo é que as segue: por isso a barra não
// sai das costas nem as mãos do pegador, em nenhum dos seis corpos.

/** Onde a barra se apoia, a partir do peito: atrás do pescoço, em cima dos ombros. */
const NAPE: Vec3 = [0, 3.2, -3.9];
/** De quanto em quanto a barra é segurada, do meio até cada mão. */
const GRIP = 8.6;

/** O meio da barra, visto por quem agacha. */
export const barFor = (t: number): Vec3 => seen(GYM_POSTS.lift, WORK_YAW.lift, { x: GYM.bar.x, y: barAt(t), depth: GYM.bar.depth });

/** Do quadril até este ponto das costas, com a bacia e o peito nestes giros. A mesma coluna de solve.ts. */
function alongSpine(pelvis: Vec3, chest: Vec3, point: Vec3): Vec3 {
  const [low, high] = SPINE_BENDS;
  const parts: [Vec3, number][] = [[pelvis, low], [between(pelvis, chest, 0.5), high - low], [chest, 1 - high]];
  const top = parts.reduce<Vec3>((sum, [turn, part]) => add(sum, apply(turned(turn), [0, SPINE * part, 0])), [0, 0, 0]);
  return add(top, apply(turned(chest), point));
}

/** Três agachamentos com a barra nas costas. No terceiro, treme, trava no meio, e sobe com muito custo; depois, sorri. */
export const lift: Act = (t, b) => {
  const at = barFor(t);
  const { top, low } = GYM.bar;
  const deep = (top - barAt(t)) / (top - low);
  const strain = during(t, 0.62, 0.87, 0.05);
  const proud = smooth(t, 0.86, 0.9) * (1 - smooth(t, 0.95, 1));
  const hold = smooth(t, 0, 0.08) * (1 - smooth(t, 0.94, 1));
  const shake = wave(t * 47) * strain;
  const pelvis: Vec3 = [0.04 + deep * 0.5, 0, shake * 0.02];
  const chest: Vec3 = [0.06 + deep * 0.42 - proud * 0.06, 0, shake * 0.025];
  const back = alongSpine(pelvis, chest, NAPE);
  const foot = (side: number): Foot => ({ at: [side * (thighOf(b)[0] + 2.6), ANKLE, 0.6], pitch: 0, out: 0.42 });
  const hand = (side: number) => ({
    swing: 0.1, out: 0.3, bend: 0.5, to: add(at, [side * (GRIP + b.chest * 0.25), -0.4, 0.8]) as Vec3, reach: hold,
    elbow: [0.5, -1, -0.1] as Vec3, wrist: [0.3, 0] as [number, number],
  });
  return {
    // O quadril vai para onde for preciso para a barra continuar nas costas
    hip: [shake * 0.12, at[1] - back[1], at[2] - back[2]],
    pelvis, chest,
    // Olha para a frente, mesmo inclinado
    head: [-0.08 * deep + 0.02 - proud * 0.05, shake * 0.03, wave(t * 2) * 0.03 * (1 - strain)],
    feet: [foot(1), foot(-1)],
    knees: [[0.55, 0, 1], [-0.55, 0, 1]],
    arms: [hand(1), hand(-1)],
    mouthOpen: 0.15 * deep + strain * 0.55, eyeOpen: b.eye * (1 - strain * 0.55), smile: b.smile - strain * 1.1 + proud * 0.8,
    breath: 0.3 + deep * 0.7, gaze: [0, 0.1 + strain * 0.25],
  };
};

/** O meio do pegador, visto por quem puxa. */
export const gripFor = (t: number): Vec3 => seen(GYM_POSTS.pull, WORK_YAW.pull, { x: GYM.handle.x, y: handleAt(t), depth: GYM.handle.depth });
/** Do meio do pegador até cada punho, e do punho até onde a mão o segura. */
const [APART, KNUCKLES] = [6.4, 1.2];
/** Do pegador até os ombros, com os braços esticados. */
const HANGING = 11.6;
/** Quando alcança o pegador, pulando, e quando o larga. */
export const GRAB = { from: 0.1, to: 0.93 };

/** Quanto os pés saem do chão para as mãos alcançarem o pegador. */
export const hopAt = (t: number, hipY: number): number => {
  const needed = Math.max(0, gripFor(t)[1] - HANGING - SPINE - 1.9 - hipY);
  return needed * smooth(t, GRAB.from - 0.04, GRAB.from) * (1 - smooth(t, GRAB.to, GRAB.to + 0.03));
};

/** Pula, fica pendurado esperneando, puxa três vezes, e na última os pesos vencem: ele sobe com os pés no ar, e solta. */
export const pull: Act = (t, b) => {
  const grip = gripFor(t);
  const { up, low, top } = GYM.handle;
  const hop = hopAt(t, b.hipY);
  const airborne = Math.min(1, hop / 2.5);
  const effort = Math.min(1, Math.max(0, (up - handleAt(t)) / (up - low)));
  const strain = during(t, 0.6, 0.82, 0.04);
  const beaten = smooth(t, 0.83, 0.87) * (1 - smooth(t, 0.95, 1));
  // Agacha para pular e ao cair
  const crouch = during(t, 0.02, GRAB.from, 0.035) * 3.2 + during(t, GRAB.to + 0.015, 1, 0.03) * 2;
  const hold = smooth(t, 0.03, GRAB.from - 0.01) * (1 - smooth(t, GRAB.to, 0.99));
  const kick = wave(t * 13) * airborne;
  const shake = wave(t * 47) * strain;
  const hip: Vec3 = [shake * 0.1, b.hipY - 0.2 - crouch - effort * 2.4 * (1 - airborne) + hop, -effort * 1.8 - crouch * 0.4];
  const foot = (side: number): Foot => ({
    at: [side * (thighOf(b)[0] + 1.2), ANKLE + hop + airborne * (0.5 + side * kick * 0.8), side * (1 + kick * 3.4) - airborne * 1.2],
    pitch: -0.55 * airborne, out: 0.26,
  });
  const hand = (side: number) => ({
    swing: 0.5, out: 0.24, bend: 0.5, to: add(grip, [side * APART, -KNUCKLES, -0.6]) as Vec3, reach: hold,
    elbow: [0.75, -1, 0.1] as Vec3, wrist: [0.35, 0] as [number, number],
  });
  const looking = (handleAt(t) - low) / (top - low);
  return {
    hip,
    pelvis: [0.02 - effort * 0.08, 0, kick * 0.05], chest: [0.04 - effort * 0.16 + crouch * 0.05, 0, shake * 0.03],
    head: [0.1 - looking * 0.4 * hold, shake * 0.04 - beaten * 0.25, beaten * wave(t * 9) * 0.08],
    feet: [foot(1), foot(-1)],
    arms: [hand(1), hand(-1)],
    mouthOpen: strain * 0.5 + beaten * 0.8, eyeOpen: b.eye * (1 - strain * 0.5 + beaten * 0.25), smile: b.smile - strain * 1.1,
    breath: 0.3 + effort * 0.6, gaze: [0, 0.1 + looking * 0.3],
  };
};
