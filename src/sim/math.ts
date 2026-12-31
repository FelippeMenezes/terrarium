// Contas pequenas que aparecem no projeto inteiro. Ficam em um lugar só para terem um nome, em vez de serem reescritas.

/** Prende um valor entre um mínimo e um máximo. */
export const clamp = (value: number, least: number, most: number): number => Math.min(most, Math.max(least, value));

/** Um ponto entre `from` e `to`: `part` = 0 dá o primeiro; 1, o segundo; 0,5, o meio. */
export const lerp = (from: number, to: number, part: number): number => from + (to - from) * part;

/** Aproxima `from` de `to` em até `maxDelta`, sem passar do ponto. É o que move tudo que anda aos poucos. */
export function approach(from: number, to: number, maxDelta: number): number {
  const distance = to - from;
  return Math.abs(distance) <= maxDelta ? to : from + Math.sign(distance) * maxDelta;
}

/**
 * Passagem de 0 a 1 enquanto `value` vai de `from` a `to`, com partida e chegada macias, como um carro que acelera e
 * freia. Antes de `from` vale 0; depois de `to`, 1.
 */
export function smooth(value: number, from: number, to: number): number {
  const part = clamp((value - from) / (to - from), 0, 1);
  return part * part * (3 - 2 * part);
}
