import type { Resident } from '../sim/types.ts';

/** Sem acento e em minúsculas: "fabio" também acha "Fábio". */
const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

/** Compara como um dicionário em português. Um só para todas as buscas: criar um a cada comparação é caro. */
const ALPHABET = new Intl.Collator('pt-BR');

/**
 * Os Reds que têm este texto no nome, em ordem alfabética, com os que começam por ele na frente. Texto vazio: todos.
 * Nomes se repetem, e entre iguais vale a ordem de chegada, para a lista não se embaralhar enquanto é lida.
 */
export function findByName<T extends Pick<Resident, 'id' | 'name'>>(residents: readonly T[], text: string): T[] {
  const wanted = plain(text);
  const late = ({ name }: T) => (plain(name).startsWith(wanted) ? 0 : 1);
  return residents
    .filter(({ name }) => plain(name).includes(wanted))
    .sort((a, b) => late(a) - late(b) || ALPHABET.compare(a.name, b.name) || a.id - b.id);
}
