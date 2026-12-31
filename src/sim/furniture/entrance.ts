// A tampa de rosca da sala de entrada, por onde o jogador põe no aquário quem ele encolheu.

/**
 * Tampa de pote de biscoito, de uns 16 cm: o dobro da largura das outras portas, que têm 68 (pedido do dono). O dobro da
 * altura não caberia: 196, em uma sala de 190. `depth`: do vidro até o meio dela. O meio fica à altura do raio, e por isso
 * a boca encosta no piso: ninguém tropeça.
 * `neck` e `reach`: grossura do gargalo de vidro e quanto ele avança para dentro da sala.
 * `outside` e `inside`: de onde o Red parte e até onde vai para ter passado por ela, a partir da borda esquerda da sala.
 * Lá fora, ele fica atrás da claridade, e não aparece.
 */
export const HATCH = { depth: 84, radius: 68, neck: 7, reach: 10, outside: -30, inside: 75 };
