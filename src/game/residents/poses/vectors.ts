import { lerp } from '../../../sim/math.ts';

// Contas com vetores e giros. Um vetor (Vec3) são três números: um lugar no espaço ou uma direção. Uma matriz (Mat3) são
// três vetores que descrevem um giro. `apply` gira um ponto; `mul` junta dois giros em um. Ângulos em radianos: uma volta
// inteira é 2π, e π/2 é um quarto de volta.

export type Vec3 = [number, number, number];
export type Mat3 = [Vec3, Vec3, Vec3];

/** De `b` até `a`. */
export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
/** Soma: anda `b` a partir de `a`. */
export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
/** O mesmo rumo, `k` vezes mais comprido. */
export const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
/** Quanto dois vetores apontam para o mesmo lado: 0 se formam um ângulo reto. */
export const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** O mesmo rumo, com comprimento 1. */
export const unit = (v: Vec3): Vec3 => scale(v, 1 / (Math.hypot(...v) || 1));
/** Um ponto no caminho de `a` até `b`. */
export const between = (a: Vec3, b: Vec3, t: number): Vec3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** Positivo: inclina para a frente. */
export const rotX = (a: number): Mat3 => [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]];
/** Positivo: vira para +x. */
export const rotY = (a: number): Mat3 => [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]];
/** Positivo: tomba para -x. */
export const rotZ = (a: number): Mat3 => [[Math.cos(a), -Math.sin(a), 0], [Math.sin(a), Math.cos(a), 0], [0, 0, 1]];
/** Um giro só que vale por dois: primeiro `b`, depois `a`. */
export function mul(a: Mat3, b: Mat3): Mat3 {
  const row = (r: Vec3): Vec3 => [
    r[0] * b[0][0] + r[1] * b[1][0] + r[2] * b[2][0],
    r[0] * b[0][1] + r[1] * b[1][1] + r[2] * b[2][1],
    r[0] * b[0][2] + r[1] * b[1][2] + r[2] * b[2][2],
  ];
  return [row(a[0]), row(a[1]), row(a[2])];
}
/** Gira um ponto. */
export const apply = (m: Mat3, v: Vec3): Vec3 => [dot(m[0], v), dot(m[1], v), dot(m[2], v)];
/** O giro contrário. */
export const undo = (m: Mat3, v: Vec3): Vec3 => add(add(scale(m[0], v[0]), scale(m[1], v[1])), scale(m[2], v[2]));
/** Inclinar, virar e tombar, em um giro só. */
export const turned = ([pitch, yaw, roll]: Vec3): Mat3 => mul(rotY(yaw), mul(rotZ(roll), rotX(pitch)));

/** Joelho ou cotovelo: a junta do meio de dois ossos iguais, dobrada para o lado de `pole`. */
export function bend(from: Vec3, to: Vec3, length: number, pole: Vec3): Vec3 {
  const line = sub(to, from);
  const distance = Math.min(length * 2 - 0.01, Math.hypot(...line));
  const along = unit(line);
  const side = unit(sub(pole, scale(along, dot(pole, along))));
  return add(add(from, scale(along, distance / 2)), scale(side, Math.sqrt(length ** 2 - (distance / 2) ** 2)));
}
