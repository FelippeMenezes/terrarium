import { CM } from '../../../sim/aquarium/map.ts';
import { FACTORY, FACTORY_POSTS, VISE_HEIGHT } from '../../../sim/furniture/index.ts';
import { clamp, smooth } from '../../../sim/math.ts';
import { flightAt, punchAt, ROBOT_FACE } from '../../mechanisms/factoryMachines.ts';
import { CHARACTER_SCALE } from '../characters.ts';
import { HEAD, NECK, SPINE } from './body.ts';
import { turnTo } from './clinicWork.ts';
import { during, TAU, wave } from './curves.ts';
import { type Act, type Arm, type Body, planted, type Pose, roomy } from './pose.ts';
import { seen } from './storageWork.ts';
import { add, between, rotX, scale, sub, unit, type Vec3 } from './vectors.ts';
import { WORK_YAW } from './workYaw.ts';

// A fábrica de armas: um gesto por posto. Diante do robô da impressora, o Red anota na prancheta (`inspect`, em waterWork.ts). Todos se
// repetem: com a sala cheia, quem acabou antes continua trabalhando até a hora da troca.

const { bench, meter, belt } = FACTORY;

/** Onde cada gesto acontece, visto por quem trabalha. */
export const WORK_AT = {
  // O meio do arco preso no torno
  assemble: seen(FACTORY_POSTS.bench, WORK_YAW.assemble, { x: bench.x, y: VISE_HEIGHT, depth: bench.depth - 6 }),
  // O meio do botão giratório, na frente do multímetro
  tune: seen(FACTORY_POSTS.panel, WORK_YAW.tune, { x: meter.x + 7, y: meter.dial, depth: meter.depth - meter.thick / 2 - 3 }),
  pack: seen(FACTORY_POSTS.belt, WORK_YAW.pack, { x: belt.x, y: belt.height + CM, depth: belt.depth - 4 }),
};

/** O corpo de quem trabalha em uma bancada: pernas firmes, costas e cabeça inclinadas para ela. */
export const atBench = (b: Body, lean: number, breathing: number): Pick<Pose, 'hip' | 'pelvis' | 'chest' | 'feet' | 'breath'> => ({
  hip: [0, b.hipY - 0.3 - lean, -lean * 0.8],
  pelvis: [0.06 + lean * 0.12, 0, 0], chest: [0.16 + lean * 0.24 + breathing * 0.012, 0, 0],
  feet: [planted(b, 1, 1), planted(b, -1, -1.2, 0.34)], breath: breathing * 0.4,
});
/** A mão neste lugar. */
export const handAt = (b: Body, to: Vec3, wrist: Arm['wrist'] = [0.3, 0]): Arm => ({ swing: 0.6, out: 0.28 + roomy(b), bend: 1.2, to, reach: 1, wrist });
/** Enrola a linha vermelha no meio do arco preso no torno: a esquerda o segura, e a direita dá a volta; depois, puxa para apertar. */
export const assemble: Act = (t, b) => {
  const winding = during(t, 0.04, 0.74, 0.08);
  const pull = during(t, 0.74, 1, 0.1);
  const around = t * 4 * TAU;
  return {
    ...atBench(b, 0.5 - pull * 0.2, wave(t)),
    head: [0.3 - pull * 0.08, 0, 0.06 + Math.cos(around) * 0.03 * winding],
    arms: [
      handAt(b, add(WORK_AT.assemble, [6, 0, -2.4])),
      handAt(b, add(WORK_AT.assemble, [-1.5 - pull * 2, 1.4 + Math.sin(around) * 2 * winding + pull * 1.5, -2.6 + Math.cos(around) * 1.5 * winding - pull * 3]),
        [0.35, Math.cos(around) * 0.35 * winding]),
    ],
    gaze: [0, -0.3],
  };
};

/** Gira o botão do multímetro com a esquerda, aperta os de baixo com a direita, e confere o número na tela. */
export const tune: Act = (t, b) => {
  const turn = smooth(t, 0.05, 0.22) - smooth(t, 0.28, 0.42);
  const press = Math.max(0, wave(t * 8)) * during(t, 0.42, 0.66, 0.04);
  const read = during(t, 0.64, 0.98, 0.08);
  const around = -0.6 + turn * 1.5;
  const dial = add(WORK_AT.tune, [Math.cos(around) * 3.4, Math.sin(around) * 3.4, -2.2]);
  const key = add(WORK_AT.tune, [-4, -6.5, -2.4 + press * 0.9]);
  return {
    ...atBench(b, 0.3 * (1 - read), wave(t * 2)),
    head: [0.16 - read * 0.34, 0.14, read * 0.05 + wave(t * 7) * 0.02 * read],
    arms: [handAt(b, dial, [0.3, turn * 0.4]), handAt(b, key)],
    gaze: [0.1, -0.3 + read * 0.8],
  };
};

/** Pega uma peça de um lado da esteira e a assenta do outro, com as duas mãos, e dá dois tapinhas para alinhá-la. */
export const pack: Act = (t, b) => {
  const over = smooth(t, 0.12, 0.46);
  const home = smooth(t, 0.76, 1);
  const at = over - home;
  const lift = Math.sin(over * Math.PI) * 4 + Math.sin(home * Math.PI) * 1.5;
  const pat = Math.abs(wave(t * 4)) * during(t, 0.5, 0.74, 0.05);
  const middle = add(WORK_AT.pack, [5 - at * 9, 0.6 + lift, -2.6]);
  const hand = (side: number) => handAt(b, add(middle, [side * (3.6 - pat * 0.5), (side > 0 ? pat : 0) * 1.5, 0]), [0.45, 0]);
  const pose = atBench(b, 0.6, wave(t));
  return {
    ...pose, hip: add(pose.hip, [1 - at * 2, 0, 0]), chest: [pose.chest![0], 0.16 - at * 0.34, 0],
    head: [0.32 - Math.sin(over * Math.PI) * 0.08, 0.2 - at * 0.42, 0], arms: [hand(1), hand(-1)], gaze: [0, -0.35],
  };
};

/** Onde o soco passa, visto por quem luta. */
export const PUNCH_AT: Vec3 = seen(FACTORY_POSTS.spar, WORK_YAW.spar, ROBOT_FACE);
/** Do punho até os nós dos dedos. */
const KNUCKLES = 2.4;

/** Ergue a guarda, gingando, e solta um direto de direita. O robô sai da frente, e o Red fica olhando, sem entender. */
export const spar: Act = (t, b) => {
  const guard = smooth(t, 0.05, 0.17) * (1 - smooth(t, 0.84, 0.97));
  const wind = smooth(t, 0.27, 0.38) * (1 - smooth(t, 0.42, 0.48));
  const hit = punchAt(t);
  const missed = smooth(t, 0.52, 0.6) * (1 - smooth(t, 0.8, 0.9));
  const bounce = wave(t * 11) * 0.45 * guard * (1 - hit) * (1 - missed);
  const twist = hit * 0.75 - wind * 0.4 - guard * (1 - hit) * 0.2;
  const chin = b.hipY + SPINE + 3.4;
  const front = 7.6 + b.bust * 0.4 + b.belly * 0.3;
  const target = sub(PUNCH_AT, scale(unit(sub(PUNCH_AT, [-b.chest * 0.6, b.hipY + SPINE + 2, 5])), KNUCKLES));
  const fist = (side: number, to: Vec3): Arm => ({
    swing: 0.12, out: 0.18 + roomy(b), bend: 0.35, to, reach: guard, elbow: [0.35, -1, -0.1], wrist: [0.45, 0.1 * side],
  });
  return {
    hip: [0, b.hipY - 0.3 - guard * 0.9 + bounce, hit * 3.6 - wind * 1.2],
    pelvis: [0.04 + guard * 0.05 + hit * 0.12, twist * 0.5, 0],
    chest: [0.05 + guard * 0.1 + hit * 0.2, twist, 0],
    head: [0.04 + guard * 0.06 - hit * 0.12, missed * 0.22 * wave(t * 5), missed * 0.12],
    feet: [planted(b, 1, guard * 3.4, 0.1), { ...planted(b, -1, -guard * 3.4, 0.5), toes: 0 }],
    arms: [fist(1, [2.8, chin, front + 0.8]), fist(-1, between([-2.8, chin - 0.6 - wind, front - wind * 2.5], target, hit))],
    gaze: [0, 0.1 - missed * 0.5], mouthOpen: missed * 0.6, breath: guard * 0.4,
  };
};

/** Altura dos olhos, em unidades do mapa. */
const eyesOf = (b: Body) => (b.hipY + SPINE + NECK + HEAD) * CHARACTER_SCALE;

const DRONE_TURN = turnTo(FACTORY_POSTS.fly, WORK_YAW.fly, FACTORY.drone);
/** Quanto se ergue o rosto para olhar o drone, em radianos: negativo = para baixo. */
export const droneLift = (t: number, b: Body): number =>
  Math.atan2(flightAt(t) + 9 - eyesOf(b), Math.hypot(FACTORY.drone.x - FACTORY_POSTS.fly.x, FACTORY.drone.depth - FACTORY_POSTS.fly.depth));

/** Segura o controle com as duas mãos, mexe nas alavancas e segue o drone com os olhos. */
export const fly: Act = (t, b) => {
  const hold = smooth(t, 0, 0.07) * (1 - smooth(t, 0.93, 1));
  const lift = droneLift(t, b) * hold;
  const steer = wave(t * 9) * 0.5 * during(t, 0.12, 0.9);
  const at: Vec3 = [0, b.hipY + 8.6, 9.4 + b.belly * 0.8 + b.bust * 0.5];
  const hand = (side: number): Arm => ({
    swing: 0.1, out: 0.18 + roomy(b), bend: 0.4, reach: hold, elbow: [0.6, -1, -0.2], wrist: [0.3, 0],
    to: add(at, [side * 5.6, -0.6 + side * steer * 0.5, -1.4]),
  });
  return {
    hip: [0, b.hipY - 0.2, 0], pelvis: [0.02, 0, 0.02],
    chest: [0.03 - Math.max(0, lift) * 0.22, DRONE_TURN * 0.3 * hold, 0],
    head: [clamp(-lift * 0.85, -0.8, 0.6), DRONE_TURN * 0.9 * hold, steer * 0.06],
    feet: [planted(b, 1, 0.8), planted(b, -1, -0.8, 0.34)],
    arms: [hand(1), hand(-1)],
    // Aparece já nas mãos, e some quando elas descem
    remote: t > 0.05 && t < 0.95 ? { at, turn: rotX(0.45) } : undefined,
    gaze: [0, clamp(lift, -0.5, 0.6)], smile: 1.1, breath: wave(t * 3) * 0.3,
  };
};
