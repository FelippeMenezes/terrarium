import { DESK_PATH, STORAGE, STORAGE_POSTS, type StorageTask } from '../../../sim/furniture/index.ts';
import { lerp, smooth } from '../../../sim/math.ts';
import { gripPoint, searchOpening, type Spot3 } from '../../mechanisms/storageDoors.ts';
import { CHARACTER_SCALE } from '../characters.ts';
import { ANKLE, SPINE, thighOf } from './body.ts';
import { seenFrom } from './cooking.ts';
import { TAU, wave } from './curves.ts';
import { type Act, type Arm, type Body, type Foot, planted, roomy } from './pose.ts';
import { add, scale, sub, unit, type Vec3 } from './vectors.ts';
import { WORK_YAW } from './workYaw.ts';

// O depósito: abrir a gaveta, a lata e a tampinha, olhar dentro e fechar; sentar-se à mesa e escrever.

/** Um ponto do módulo, visto por quem está neste lugar. */
export const seen = (post: { x: number; depth: number }, yaw: number, { x, y, depth }: Spot3): Vec3 => {
  const [aside, ahead] = seenFrom(post, yaw, x, depth);
  return [aside, y / CHARACTER_SCALE, ahead];
};
/** Do punho até a ponta dos dedos, que é quem segura. */
const FINGERS = 2.4;

/** Onde a mão de quem abre segura o móvel, em cada ponto da visita. */
export const gripAt = (task: Exclude<StorageTask, 'desk'>, t: number): Vec3 =>
  seen(STORAGE_POSTS[task], WORK_YAW[task], gripPoint(task, searchOpening(t)));

/** Quanto a mão já segura o móvel. */
export const holdAt = (t: number) => smooth(t, 0, 0.12) * (1 - smooth(t, 0.92, 1));

/**
 * O mesmo gesto para os três: estica o braço até o puxador, puxa, inclina-se para olhar dentro e fecha. `side`: a mão que
 * segura, 1 = esquerda. O corpo se inclina só o que falta para ela chegar.
 */
const search = (task: Exclude<StorageTask, 'desk'>, side: 1 | -1): Act => (t, b) => {
  const grip = gripAt(task, t);
  const hold = holdAt(t);
  const look = smooth(t, 0.36, 0.46) * (1 - smooth(t, 0.58, 0.68));
  const shoulder: Vec3 = [side * b.chest * 0.92, b.hipY + SPINE + 1.9, 0];
  const far = Math.hypot(...sub(grip, shoulder)) - FINGERS;
  const lean = Math.min(1, Math.max(0, (far - 11) / 11)) * hold;
  const low = smooth(shoulder[1] - grip[1], 4, 14) * hold;
  const hip: Vec3 = [Math.sign(grip[0]) * lean * 1.4, b.hipY - 0.3 - low * 3.4 - lean * 0.8, lean * 2.4 + look * 0.5];
  const wrist = sub(grip, scale(unit(sub(grip, add(shoulder, [0, 0, lean * 9]))), FINGERS));
  /** Vira os ombros para o móvel. */
  const twist = Math.atan2(grip[0], Math.max(4, grip[2])) * 0.45 * hold;
  const holder: Arm = { swing: 0.5, out: 0.22 + roomy(b), bend: 0.9, to: wrist, reach: hold, wrist: [0.25, 0] };
  const free: Arm = {
    swing: 0.12 + look * 0.5, out: 0.2 + roomy(b), bend: 0.35 + look * 0.9, wrist: [0.15, 0],
    // Na gaveta, a outra mão se apoia na coxa: ele está agachado
    ...(task === 'drawer' ? { to: [-side * (b.hip * 0.6 + 1), hip[1] - 6, 6.4 + b.belly * 0.3] as Vec3, reach: low } : {}),
  };
  return {
    hip,
    pelvis: [0.03 + lean * 0.34 + low * 0.1, twist * 0.4, 0],
    chest: [0.05 + lean * 0.62 + low * 0.12, twist, 0],
    head: [0.08 + low * 0.3 + look * 0.16, twist * 1.2 + wave(t * 5) * 0.12 * look, 0],
    feet: [planted(b, 1, side > 0 ? 2 : -1.6, 0.28), planted(b, -1, side > 0 ? -1.6 : 2, 0.28)],
    arms: side > 0 ? [holder, free] : [free, holder],
    gaze: [0, -0.3 * low], breath: look * 0.3,
  };
};
export const drawer = search('drawer', 1);
export const tin = search('tin', -1);
export const pills = search('pills', -1);

/** A altura do assento e quanto o quadril fica atrás dos pés, em unidades do Red. */
const SEAT = { height: STORAGE.chair.seat / CHARACTER_SCALE, behind: 10 };
const seatHip = (b: Body) => SEAT.height + b.hip * 0.72 + 0.2;
/** Os pés não saem do lugar, como à mesa da cozinha. */
const foot = (b: Body, side: number): Foot => ({ at: [side * (thighOf(b)[0] + 0.8), ANKLE, side * 0.6], pitch: 0, out: 0.12 });
const KNEES: [Vec3, Vec3] = [[0.12, 1, 0.8], [-0.12, 1, 0.8]];
/** Altura do papel, em cima dos pinos da mesa. */
const PAPER_TOP = STORAGE.paper.height + 0.4;

/** Um ponto do papel, visto por quem escreve: `right` e `down`, a partir do meio dele, em unidades do mapa. */
export const onPaper = (right: number, down: number): Vec3 => {
  const { paper } = STORAGE;
  const [aside, ahead] = seenFrom(DESK_PATH.at(-1)!, WORK_YAW.write, paper.x, paper.depth);
  return [aside - right / CHARACTER_SCALE, PAPER_TOP / CHARACTER_SCALE, ahead - down / CHARACTER_SCALE];
};

/** De em pé até sentado, de mãos vazias. De trás para a frente, levanta. */
export const settle: Act = (t, b) => {
  const down = smooth(t, 0.08, 0.8);
  const lean = Math.sin(down * Math.PI);
  const rest = (side: number): Arm => ({
    swing: lerp(0.1, 0.5, down) + lean * 0.5, out: 0.2 + roomy(b), bend: lerp(0.3, 1.1, down), reach: down, wrist: [0.2, 0],
    to: [side * 5.4, PAPER_TOP / CHARACTER_SCALE + 1.6, 7.6],
  });
  return {
    hip: [0, lerp(b.hipY - 0.3, seatHip(b), down), -SEAT.behind * smooth(t, 0, 0.7)],
    pelvis: [lean * 0.3 + down * 0.16, 0, 0], chest: [lean * 0.4 + down * 0.34, 0, 0], head: [0.1, 0, 0],
    feet: [foot(b, 1), foot(b, -1)], knees: KNEES, arms: [rest(1), rest(-1)],
  };
};

/** Escreve linha por linha, inclinado sobre o papel, e de vez em quando ergue a cabeça para pensar. */
export const write: Act = (t, b) => {
  const think = smooth(t, 0.66, 0.73) * (1 - smooth(t, 0.9, 0.98));
  const writing = 1 - think;
  const line = (t * 6) % 1;
  const tip = add(onPaper(lerp(-6, 6, line) * writing, -4 + ((t * 6) | 0) * 1.4), [0, think * 1.6, 0]);
  const wiggle = wave(t * 40) * 0.12 * writing;
  const breathing = Math.sin(t * 2 * TAU);
  return {
    hip: [0, seatHip(b), -SEAT.behind],
    pelvis: [0.2 - think * 0.06, 0, 0],
    chest: [0.44 - think * 0.16 + breathing * 0.01, -0.06, 0],
    head: [0.34 - think * 0.42, think * 0.3, 0.05 * writing],
    feet: [foot(b, 1), foot(b, -1)], knees: KNEES,
    arms: [
      // A esquerda segura o papel; a direita escreve
      { swing: 0.6, out: 0.3 + roomy(b), bend: 1.2, to: add(onPaper(-7, 5), [1.4, 1.2, -1.6]), reach: 1, wrist: [0.2, 0] },
      { swing: 0.6, out: 0.3 + roomy(b), bend: 1.2, to: add(tip, [-2.4, 2.6 + wiggle, -2.6]), reach: 1, wrist: [0.35, 0] },
    ],
    pencil: tip,
    gaze: [0, -0.35 + think * 0.7], breath: breathing * 0.3,
  };
};
