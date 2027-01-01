// A sala de localização de novos Reds (`radar`): uma central de radar feita de objetos do dia a dia, no tamanho real. Só existe
// no tamanho médio, e uma por aquário (regra do dono; ver sizesOf e isUnique, em modules.ts). Ninguém trabalha nela: é só enfeite, e
// quem está lá fica à toa. Por isso nada aqui é lugar reservável nem obstáculo: tudo fica atrás de onde se anda (há testes).

import { CM } from '../aquarium/map.ts';

/** Os objetos. `x`: a partir do meio da sala; `y`, do piso; `depth`, do vidro até o meio do objeto. */
export const RADAR = {
  /** O radar: um tablet de 8 polegadas, deitado, preso na parede do fundo. */
  screen: { x: 0, y: 105, halfWidth: 9.9 * CM, halfTall: 6.1 * CM, thick: 0.8 * CM },
  /** A mesa de comando: um controle remoto de 17 x 4,8 cm, inclinado, em cima de duas pedras de dominó de 4 x 2 cm. `height`: o meio dele. */
  desk: { x: 0, depth: 190, halfWidth: 8.5 * CM, halfLong: 2.4 * CM, height: 42.1, tilt: 0.5 },
  dominoes: { apart: 44.75, halfWidth: CM, height: 4 * CM, halfDepth: 0.4 * CM },
  /**
   * Dados de 2 cm, no vão entre as pedras de dominó (pedido do dono): vermelhos de pontos brancos e amarelos, alternados. Cada um é do
   * tamanho de meia pedra (pedido do dono; antes, 1,6 cm), com a frente na mesma linha. São 4 por fileira e 2 fileiras, também no shader
   * (fromDie). `pitch`: de um ao outro.
   */
  dice: { half: CM, pitch: 17.9, columns: 4, rows: 2 },
  /**
   * A antena: uma forminha de torta de 9 cm em cima de uma torre de xadrez, com três palitos de dente que se juntam na cabeça de um
   * alfinete. `dish.y`: o fundo da forminha; `aim`: para onde ela olha (lado, alto e vidro).
   */
  antenna: {
    x: -316, depth: 190, tower: { radius: 1.9 * CM, height: 5.2 * CM },
    dish: { y: 68, radius: 4.5 * CM, deep: 1.7 * CM, aim: [0.5, 0.5, 0.7] },
  },
  /**
   * O mapa (pedido do dono): um smartphone de 7,2 x 15 cm, em pé, preso na parede do fundo como o tablet, com um mapa de ruas na tela. O alto
   * dos dois fica na mesma linha, e ele fica no meio do espaço entre a antena e o tablet (pedido do dono).
   */
  phone: { x: -181, y: 93, halfWidth: 3.6 * CM, halfTall: 7.5 * CM, thick: 0.8 * CM },
  /**
   * Um mapa de papel de 20,8 x 17,5 cm, com um mapa-múndi antigo, aberto em sanfona (4 partes), em pé no chão e apoiado na parede do fundo
   * (pedido do dono), do tamanho do vão entre os fios do tablet e o globo. `depth`: o pé dele; `fold`: quanto cada dobra avança ou recua; `lean`: quanto ele se inclina para trás.
   */
  chart: { x: 197.5, depth: 200.5, halfWidth: 10.4 * CM, height: 17.5 * CM, fold: 12, lean: 0.2 },
  /** Bússola de acampamento, na parede da direita, no meio do espaço entre a porta e o fundo (pedido do dono). */
  compass: { depth: 163, y: 95, radius: 2.3 * CM, thick: 0.9 * CM },
  /** Rastreadores de chaveiro, na parede da esquerda, um embaixo do outro, mais perto da porta que do fundo (pedido do dono). */
  trackers: { radius: 1.6 * CM, thick: 0.8 * CM, depth: 138, y: [112.5, 77.5] },
  /** Globo terrestre de apontador. `y`: o meio da bola. */
  globe: { x: 318, depth: 186, y: 52, radius: 2.6 * CM, base: 1.9 * CM },
};
