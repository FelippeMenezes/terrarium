import type { Mood } from '../../../sim/residents/mood.ts';
import { ANKLE, type Face, type Figure, thighOf } from './body.ts';
import type { Mat3, Vec3 } from './vectors.ts';

// O que uma animação precisa dizer. O tronco é descrito por giros, os pés pelo lugar em que pisam e os braços por giros ou
// pelo lugar que a mão alcança. Joelhos e cotovelos são calculados (solve.ts), e por isso pé e mão não escorregam.
//
// Espaço do corpo: x = lado (+x é o esquerdo do Red), y = altura, z = frente. O chão fica em y = 0.

/**
 * `at`: tornozelo, no espaço do corpo. `pitch` positivo ergue a ponta. `out`: ponta para fora. `toes`: quanto os dedos
 * dobram para cima.
 */
export interface Foot { at: Vec3; pitch: number; out?: number; toes?: number }
/** `swing`: para a frente. `out`: para o lado. `bend`: cotovelo. `turn`: leva a mão para dentro. */
export interface Arm {
  swing: number; out: number; bend: number; turn?: number;
  /** Lugar que o punho alcança, e quanto ele vale sobre os giros (0 a 1). */
  to?: Vec3; reach?: number;
  /** Para onde o cotovelo cai quando a mão alcança algo, com x para fora. */
  elbow?: Vec3;
  /** Mão: dobra para a palma, e para a frente. */
  wrist?: [palm: number, forward: number];
}
/** Uma pose: o que uma animação devolve para um instante. O que falta fica no descanso. */
export interface Pose {
  hip: Vec3;
  pelvis?: Vec3; chest?: Vec3; head?: Vec3;
  feet: [Foot, Foot];
  /** Para onde os joelhos apontam. */
  knees?: [Vec3, Vec3];
  arms: [Arm, Arm];
  food?: boolean;
  /** A prancheta: onde está e como está virada. */
  board?: Board;
  /** A espátula: onde fica o cabo e para onde aponta. */
  tool?: Tool;
  /** Os óculos de proteção. `at`: o meio da cabeça que os usaria, no espaço do corpo; `worn`: 0 = nas mãos; 1 = no rosto. */
  goggles?: { at: Vec3; worn: number };
  /** O controle remoto do drone: onde está e como está virado. */
  remote?: { at: Vec3; turn: Mat3 };
  /** O alfinete que serve de martelo, e a agulha de costura: onde a mão os segura e para onde apontam. */
  hammer?: Tool;
  needle?: Tool;
  /** A arma: onde a mão a segura e como está virada, com o cano para a frente. Qual delas, diz WEAPON_IN (rangeWork.ts). */
  weapon?: { at: Vec3; turn: Mat3 };
  /** A corda do arco: as duas pontas e onde os dedos a puxam. */
  cord?: { high: Vec3; low: Vec3; at: Vec3 };
  /** A flecha: o encaixe da corda, e para onde aponta. */
  arrow?: { at: Vec3; turn: Mat3 };
  /** A ponta do lápis, quando se escreve sem a prancheta. */
  pencil?: Vec3;
  /** A comida, quando não está entre as duas mãos. */
  foodAt?: Vec3;
  breath?: number;
  eyeOpen?: number; smile?: number; mouthOpen?: number; gaze?: [number, number];
}
/** `tip`: onde a ponta do lápis encosta no papel. */
interface Board { at: Vec3; turn: Mat3; tip: Vec3 }
/** O lápis, a espátula, o martelo ou a agulha: onde está e para onde aponta. */
interface Tool { at: Vec3; way: Vec3 }
/** A pose já calculada: o lugar de cada junta e o giro de cada parte. */
export interface Solved {
  food: boolean;
  board?: Board;
  tool?: Tool;
  pencil?: Vec3;
  goggles?: Pose['goggles'];
  remote?: Pose['remote'];
  hammer?: Tool;
  needle?: Tool;
  weapon?: Pose['weapon'];
  cord?: Pose['cord'];
  arrow?: Pose['arrow'];
  foodAt?: Vec3;
  /** quadril, peito, pescoço, 2x (ombro, cotovelo, punho), 2x (coxa, joelho, tornozelo) */
  joints: Vec3[];
  body: Mat3; hips: Mat3; spine: Mat3; chest: Mat3; neck: Mat3; head: Mat3; headAt: Vec3;
  /** Onde a coluna dobra, na cintura. */
  spineAt: Vec3;
  /** Clavículas: levam o ombro junto quando o braço sobe ou avança. */
  collars: [Mat3, Mat3];
  feet: [Mat3, Mat3]; toes: [Mat3, Mat3];
  wrists: [[number, number], [number, number]];
  breath: number; eyeOpen: number; smile: number; mouthOpen: number; gaze: [number, number];
}

export type Body = Figure & Face;
export type Act = (t: number, b: Body, name: Mood) => Pose;

/** Quanto um corpo largo afasta os braços do tronco. */
export const roomy = (b: Body) => Math.max(0, Math.max(b.hip, b.waist) - b.chest * 0.9) * 0.05;
/** Pés parados, um pouco abertos. */
export const planted = (b: Body, side: number, z = 0, out = 0.22): Foot => (
  { at: [side * (thighOf(b)[0] + 0.9), ANKLE, z], pitch: 0, out }
);

/** Em pé, o cotovelo cai para baixo e para fora. */
export const ELBOW: Vec3 = [0.55, -1, -0.35];
