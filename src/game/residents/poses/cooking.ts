import { CM } from '../../../sim/aquarium/map.ts';
import { BUFFET_SIDE, KITCHEN, KITCHEN_POSTS } from '../../../sim/furniture/index.ts';
import { smooth } from '../../../sim/math.ts';
import { CHARACTER_SCALE } from '../characters.ts';
import { SPINE } from './body.ts';
import { TAU } from './curves.ts';
import { type Act, type Arm, type Body, planted, type Pose, roomy } from './pose.ts';
import { add, between, sub, unit, type Vec3 } from './vectors.ts';
import { walk } from './walking.ts';
import { WORK_YAW } from './workYaw.ts';

// A cozinha: pegar a comida na geladeira, cozinhar, levar e pôr no buffet.

/** As duas mãos em volta de uma comida, que para um Red é do tamanho da cabeça. `up` e `front`: a partir do peito. */
export const holding = (b: Body, side: number, up: number, front: number, hip = b.hipY): Arm => ({
  swing: 0.5, out: 0.25 + roomy(b), bend: 1.6,
  to: [side * 4.5, hip + SPINE + up, front + b.belly * 0.5 + b.bust * 0.5], reach: 1, wrist: [0.2, 0],
});
/** O mesmo andar, mais empertigado: quem leva algo grande joga o corpo um pouco para trás. */
export const carry: Act = (t, b, name) => {
  const step_ = walk(t, b, name);
  const [pitch, yaw, roll] = step_.chest!;
  return {
    ...step_, chest: [pitch * 0.5 - 0.05, yaw * 0.35, roll], food: true,
    arms: [holding(b, 1, -2.5, 9.2, step_.hip[1]), holding(b, -1, -2.5, 9.2, step_.hip[1])],
  };
};

/** Puxa a porta com a mão esquerda, enfia a direita lá dentro, sai com a comida e empurra a porta com o cotovelo. */
export const fetch: Act = (t, b) => {
  const pull = smooth(t, 0.1, 0.32);
  const search = smooth(t, 0.32, 0.44) * (1 - smooth(t, 0.56, 0.68));
  const hold = smooth(t, 0.58, 0.7);
  const chest = b.hipY + SPINE;
  const front = 9.2 + b.belly * 0.5 + b.bust * 0.5;
  const left: Vec3 = between([2 + pull * 7, chest + 1, 12 - pull * 5], [4.5, chest - 2.5, front], hold);
  const right: Vec3 = between([-3 + search * 3, chest - 3 + search * 5, 7 + search * 7], [-4.5, chest - 2.5, front], hold);
  return {
    hip: [0, b.hipY - 0.3 - search * 0.8, search * 1.2 - pull * (1 - hold) * 0.6],
    pelvis: [0.05 + search * 0.12, 0, 0], chest: [0.06 + search * 0.3, pull * (1 - hold) * 0.2, 0],
    head: [0.1 + search * 0.1, search * 0.25, 0],
    feet: [planted(b, 1, 1.6), planted(b, -1, -1.8, 0.35)],
    arms: [
      { swing: 0.6, out: 0.3 + roomy(b), bend: 1.2, to: left, reach: smooth(t, 0, 0.1), wrist: [0.25, 0] },
      { swing: 0.3, out: 0.25 + roomy(b), bend: 0.9, to: right, reach: Math.max(search, hold), wrist: [0.2, 0] },
    ],
    food: t > 0.66, smile: 1,
  };
};

const { pan: PAN, stove: STOVE, buffet: BUFFET, dish: DISH } = KITCHEN;
/** Um ponto do chão, visto por quem trabalha em `post`: para a esquerda e para a frente dele, em unidades do Red. */
export function seenFrom(post: { x: number; depth: number }, yaw: number, x: number, depth: number): [aside: number, ahead: number] {
  const [dx, deep] = [(x - post.x) / CHARACTER_SCALE, (depth - post.depth) / CHARACTER_SCALE];
  const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
  return [dx * cos + deep * sin, dx * sin - deep * cos];
}
/** Punho no cabo, a partir do meio do fundo da frigideira deitada. O cabo sobe em direção à mão. */
export const PAN_GRIP: Vec3 = [0, 9.5, -26.4];
/** O fundo da frigideira, que nunca sai da chapa, visto por quem cozinha. */
export const PAN_AT: Vec3 = (([aside, ahead]): Vec3 => [aside, STOVE.height / CHARACTER_SCALE + 0.4, ahead])(
  seenFrom(KITCHEN_POSTS.stove, WORK_YAW.cook, PAN.x, PAN.depth));
const PAN_HANDLE = add(PAN_AT, PAN_GRIP);
/** Tamanho da espátula, do punho à ponta: ver bake-models.mjs. */
export const SPATULA = 27;

/** Segura o cabo com a mão direita e, com a esquerda, joga a comida na frigideira, que não sai do lugar. */
export const pan: Act = (t, b) => {
  const toss = smooth(t, 0.5, 1);
  const hand: Vec3 = [4.6, b.hipY + 9.5, 9.6 + b.belly * 0.5 + b.bust * 0.5 + toss * 2.5];
  const inHand = add(hand, [-0.6, 2, 2.4]);
  return {
    hip: [0, b.hipY - 0.3, 0], pelvis: [0.05, 0, 0], chest: [0.14, 0, 0], head: [0.2, 0, 0],
    feet: [planted(b, 1, 0.8), planted(b, -1, -0.8, 0.36)],
    arms: [
      { swing: 0.6, out: 0.3 + roomy(b), bend: 1.4, to: hand, reach: 1, wrist: [0.3, 0] },
      { swing: 0.6, out: 0.3 + roomy(b), bend: 1, to: PAN_HANDLE, reach: smooth(t, 0.05, 0.5), wrist: [0.35, 0] },
    ],
    food: true, foodAt: add(between(inHand, add(PAN_AT, [0, 6, 0]), toss), [0, Math.sin(toss * Math.PI) * 6, 0]),
    gaze: [0, -0.3], smile: 1,
  };
};

/** Segura o cabo com a direita e mexe a comida com a espátula na esquerda; de vez em quando, a joga para o alto. */
export const cook: Act = (t, b) => {
  const flip = smooth(t, 0.62, 0.7) * (1 - smooth(t, 0.74, 0.86));
  const stir = (1 - smooth(t, 0.52, 0.6)) + smooth(t, 0.9, 1);
  const round = t * 4 * TAU;
  const hand: Vec3 = [
    3.4 + Math.cos(round) * 0.6 * stir,
    b.hipY + 11.5 + flip * 2.5,
    10.4 + b.belly * 0.5 + Math.sin(round) * 0.8 * stir - flip,
  ];
  const tip = add(PAN_AT, [2 + Math.cos(round) * 4 * stir, 1.5 + flip * 9, -4 + Math.sin(round) * 3 * stir]);
  return {
    hip: [0.4, b.hipY - 0.15, 0], pelvis: [0.03, 0, 0.04], chest: [0.16 - flip * 0.08, -0.04, -0.03],
    head: [0.24 - flip * 0.2, 0, 0],
    feet: [planted(b, 1, 0.8), planted(b, -1, -0.8, 0.36)],
    arms: [
      { swing: 0.6, out: 0.25 + roomy(b), bend: 1.3, to: hand, reach: 1, wrist: [0.3, 0] },
      { swing: 0.6, out: 0.3 + roomy(b), bend: 1, to: PAN_HANDLE, reach: 1, wrist: [0.35, 0] },
    ],
    tool: { at: hand, way: unit(sub(tip, hand)) },
    food: true, foodAt: add(PAN_AT, [Math.cos(round) * 1.6 * stir, 6 + flip * 11, Math.sin(round) * 1.6 * stir]),
    gaze: [0, -0.3 + flip * 0.4], smile: 1,
  };
};

/** Onde a comida fica na travessa, vista por quem serve. */
export function servedAt(): Vec3 {
  const [aside, ahead] = seenFrom(KITCHEN_POSTS.buffet, WORK_YAW.serve, BUFFET.x + DISH.x, BUFFET.depth + DISH.depth);
  return [aside, (BUFFET.height + 1.2 * CM) / CHARACTER_SCALE, ahead];
}
/** O mesmo, para quem pega: a comida está bem à frente dele. */
export const takenAt = (): Vec3 => {
  const { x, depth, reach } = BUFFET_SIDE;
  return [0, servedAt()[1], Math.hypot(reach.x - x, reach.depth - depth) / CHARACTER_SCALE];
};
/** Debruça sobre o balcão, põe a comida na travessa com as duas mãos, recua e bate uma na outra: serviço feito. */
export const serve: Act = (t, b) => reachBuffet(t, b, servedAt());
/** Pega: o caminho inverso, a partir do ponto em que as mãos ainda estão vazias. Debruça, pega e se endireita. */
export const take: Act = (t, b) => reachBuffet(0.7 * (1 - t), b, takenAt());

/** O gesto dos dois, com a comida em `dish`. */
function reachBuffet(t: number, b: Body, dish: Vec3): Pose {
  const out = smooth(t, 0.1, 0.42);
  const back = smooth(t, 0.56, 0.74);
  const lean = out * (1 - back);
  const front = 9.2 + b.belly * 0.5 + b.bust * 0.5;
  const clap = smooth(t, 0.7, 0.78) * (1 - smooth(t, 0.94, 1)) * Math.abs(Math.cos((t - 0.76) * 5 * TAU));
  const hand = (side: number): Arm => {
    const near: Vec3 = [side * (4.5 - clap * 2.9), b.hipY + SPINE - 2.5, front];
    const far: Vec3 = [dish[0] + side * 4.5, dish[1] - 0.4, dish[2] - 4.6];
    return { swing: 0.7, out: 0.25 + roomy(b), bend: 1.2, to: between(near, far, lean), reach: 1, wrist: [0.2, 0] };
  };
  const held: Vec3 = [0, b.hipY + SPINE - 0.9, front + 2.6];
  return {
    hip: [0, b.hipY - 0.3 - lean * 1.6, lean * 1.2], pelvis: [0.03 + lean * 0.26, 0, 0], chest: [0.02 + lean * 0.42, 0, 0],
    head: [0.12 - lean * 0.16, 0, 0], feet: [planted(b, 1, 1.2), planted(b, -1, -1.6, 0.3)],
    arms: [hand(1), hand(-1)],
    food: true, foodAt: add(between(held, dish, out), [0, Math.sin(out * Math.PI) * 2.5, 0]),
    gaze: [0, -0.35 + back * 0.3], smile: 1,
  };
}
