// O que se escolhe ao criar um Red, e a conferência do que foi escolhido.
// O painel só oferece opções boas, mas a simulação não confia nele: quando houver jogo salvo ou servidor, estes dados virão
// de fora, e quem os envia pode mandar qualquer coisa.

import type { NewResident } from '../types.ts';
import { isFairStart } from './attributes.ts';
import { isWearable } from './wardrobe.ts';

/** As cores de pele que o jogador pode escolher. */
export const SKINS = ['#f6cfae', '#d9a074', '#9c6440', '#5f3b26'];
/** As cores de cabelo. */
export const HAIRS = ['#2b1d18', '#8a4b22', '#e0b04a', '#c9c9d1'];
/** Quantas letras cabem no nome. */
export const MAX_NAME_LENGTH = 16;

/** Uma cor escrita como #rrggbb: vermelho, verde e azul, dois algarismos cada. */
const isColor = (text: string) => /^#[0-9a-f]{6}$/i.test(text);

/** O que há de errado com estes dados, ou null se servem. */
export function problemWith({ name, look, attributes }: NewResident): string | null {
  if (!name.trim()) return 'O nome está vazio';
  if (name.length > MAX_NAME_LENGTH) return `O nome passa de ${MAX_NAME_LENGTH} letras`;
  if (!isColor(look.skin) || !isColor(look.hair)) return 'A cor da pele ou do cabelo não existe';
  if (look.hairTips !== undefined && !isColor(look.hairTips)) return 'A cor das pontas do cabelo não existe';
  if (look.eyes !== undefined && !isColor(look.eyes)) return 'A cor dos olhos não existe';
  if (look.pregnant) return 'Ninguém chega ao aquário grávida';
  if (!isWearable(look.outfit, look.gender)) return `A roupa de ${name} não serve`;
  if (look.noUniform && !(look.outfit.top && look.outfit.bottom)) return `Sem o Uniforme, ${name} precisa de roupa em cima e embaixo`;
  if (!isFairStart(attributes)) return `Os VALORES de ${name} não seguem as regras de quem chega`;
  return null;
}
