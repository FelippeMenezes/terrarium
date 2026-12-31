import { lerp, smooth } from '../../../sim/math.ts';

// Como um número muda ao longo de uma animação. O tempo `t` vai de 0, o começo, a 1, o fim do ciclo.

/** Uma volta inteira, em radianos. */
export const TAU = Math.PI * 2;
/** Vai e volta: 0, 1, 0, -1 e 0 de novo, a cada ciclo. */
export const wave = (t: number) => Math.sin(t * TAU);
/** Só a parte do ciclo atual: 2,3 vira 0,3. */
export const loop = (t: number) => ((t % 1) + 1) % 1;
/** Curva suave que passa por pontos [tempo, valor] de um ciclo de 0 a 1. */
export function curve(points: readonly (readonly [number, number])[], t: number): number {
  const next = points.findIndex(([at]) => at >= t);
  if (next <= 0) return points[next === 0 ? 0 : points.length - 1]![1];
  const [a, b] = [points[next - 1]!, points[next]!];
  return lerp(a[1], b[1], smooth(t, a[0], b[0]));
}

/** Como `curve`, mas sem parar em cada ponto: passa por eles embalado, com a velocidade `ends` nas pontas. */
export function sweep(points: readonly (readonly [number, number])[], t: number, ends: readonly [number, number]): number {
  const i = Math.min(points.length - 2, Math.max(0, points.findIndex(([at]) => at >= t) - 1));
  const slope = (k: number) => {
    if (k === 0) return ends[0];
    if (k === points.length - 1) return ends[1];
    const [a, b] = [points[k - 1]!, points[k + 1]!];
    return (b[1] - a[1]) / (b[0] - a[0]);
  };
  const [[t0, from], [t1, to]] = [points[i]!, points[i + 1]!];
  const [gap, s] = [t1 - t0, (t - t0) / (t1 - t0)];
  const [s2, s3] = [s * s, s * s * s];
  return (2 * s3 - 3 * s2 + 1) * from + (s3 - 2 * s2 + s) * gap * slope(i)
    + (3 * s2 - 2 * s3) * to + (s3 - s2) * gap * slope(i + 1);
}

/** Um gesto que começa, dura e termina, dentro de um ciclo. */
export const during = (t: number, from: number, to: number, ease = 0.07) =>
  smooth(t, from, from + ease) * (1 - smooth(t, to - ease, to));
