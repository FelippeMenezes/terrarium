// O treino: o que um Red ganha por se exercitar na academia.
//
// REGRA DO DONO, ainda por escrever. A rotina já chama `skillAfterSet` a cada série completa (5 segundos em um aparelho) e já conta as séries de
// cada Red (`Resident.sets`). Falta só a conta: por enquanto, treinar não muda nada.

/**
 * Quantos pontos a habilidade tem depois de mais uma série. `points`: os de agora; `sets`: quantas séries ele já completou na vida,
 * com esta. O resultado precisa ser inteiro e não passar de MAX_ATTRIBUTE (attributes.ts).
 */
export const skillAfterSet = (points: number, _sets: number): number => points;
