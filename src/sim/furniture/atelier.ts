// O ateliê (`atelier`): onde se fazem roupas, armaduras, trajes temáticos e roupas tecnológicas, com objetos de costura de verdade, no tamanho
// real. Segue o padrão da fábrica de armas: só existe no tamanho grande (ver sizesOf, em modules.ts), e por isso todo `x` é a partir do meio da sala.
//
// Os trajes ainda são enfeite. Os Reds se revezam em seis postos (world/shiftRoutine.ts). Todo objeto fica atrás de onde se anda (há testes), e por
// isso nada aqui é obstáculo nem precisa de recorte no modo de imagens.

import { CM } from '../aquarium/map.ts';
import type { PlacedSpot } from './spots.ts';

/** O que se faz no ateliê: cada tarefa é também o nome do posto. */
export type AtelierTask = 'cut' | 'sew' | 'forge' | 'wire' | 'design' | 'fit';
/**
 * O ciclo, na ordem em que um traje nasce: corta o pano, costura, martela a armadura, liga as luzes, desenha a próxima roupa e prova. Vai por um lado da
 * sala e volta pelo outro, como na fábrica.
 */
export const ATELIER_TASKS: readonly AtelierTask[] = ['cut', 'sew', 'forge', 'wire', 'design', 'fit'];

/** Os trajes prontos, ou quase. O número de cada um no desenho é o lugar dele nesta lista. */
export const COSTUMES = ['astronaut', 'ninja', 'chef', 'scales', 'uniform', 'tech'] as const;
export type Costume = (typeof COSTUMES)[number];

/** Os objetos. `x`: a partir do meio da sala; `y`, do piso; `depth`, do vidro até o meio do objeto. */
export const ATELIER = {
  /** A mesa de corte: uma lata de biscoito amanteigado, dessas que viram caixa de costura, de 15,4 x 5 cm. */
  tin: { x: -484, depth: 177, radius: 7.7 * CM, height: 5 * CM },
  /**
   * Uma tesoura de bordado de 9 cm, em pé, presa pelo parafuso em um carretel, em cima da lata. `y`: a altura do parafuso; `blade` e `handle`:
   * dele até a ponta e até o meio das argolas; `ring`: o raio delas; `gape`: metade da abertura, em radianos.
   */
  scissors: { x: -484, y: 67, depth: 122, blade: 4.4 * CM, handle: 3.6 * CM, ring: 0.9 * CM, gape: 0.2 },
  /** Almofada de alfinetes em forma de tomate, de 6 cm, em cima da lata. */
  tomato: { x: -456, depth: 205, radius: 3 * CM },
  /** Uma mini máquina de costura, das de viagem, de 21 x 9,8 x 17,4 cm. `plate`: a altura da chapa; `head`: a de baixo da cabeça. */
  machine: { x: 0, depth: 180, halfWidth: 10.5 * CM, halfDepth: 4.9 * CM, height: 150, plate: 5 * CM, head: 92 },
  /** A agulha dela. `travel`: quanto sobe e desce. */
  needle: { x: -56, depth: 152, travel: 15 },
  /** O volante, na lateral direita dela. */
  wheel: { x: 95, y: 122, depth: 180, radius: 2.3 * CM, halfThick: 0.55 * CM },
  /**
   * A mesa de desenho (pedido do dono): um bloco de desenho de 14 x 9 cm, inclinado, em cima de quatro lápis de cor. `y` e `depth`: do meio da
   * folha; `halfLong`: metade dela, de baixo para cima; `lean`: quanto se ergue do piso, em radianos; `feet`: o meio e a meia fundura dos pés.
   */
  drafting: { x: 184, y: 60, depth: 153.5, halfWidth: 7 * CM, halfLong: 4.5 * CM, lean: 1.3, feet: { depth: 163, half: 21 } },
  /** A roupa que se desenha: o meio dela na folha, a partir do meio do bloco (`across` e `up`), e o contorno, em um traço só, que volta ao começo. */
  drawing: {
    across: -15, up: -3,
    outline: [[-2.5, 11], [-7, 9], [-11, 0], [-8.5, -2], [-6, 3], [-7, -11], [7, -11], [6, 3], [8.5, -2], [11, 0], [7, 9], [2.5, 11], [0, 8], [-2.5, 11]] as readonly (readonly [number, number])[],
  },
  /** A bigorna: um dedal de costura em cima de um carretel de madeira, enrolado em fita métrica (pedido do dono, a partir de uma imagem). `height`: a da peça de armadura que se martela. */
  anvil: { x: 338, depth: 140, radius: 1.8 * CM, spool: 4 * CM, height: 58 },
  /** O painel das roupas tecnológicas: uma placa de circuito de costurar, redonda, de 5 cm, em um pregador de roupa. `lean`: quanto se inclina para trás. */
  pad: { x: 452, y: 44, depth: 142, radius: 2.5 * CM, lean: 0.35 },
  /**
   * Retalhos e linhas pelo chão (pedido do dono): só enfeite, atrás de onde se caminha e longe de quem trabalha (há um teste). `turn`: o giro, visto
   * de cima; `tint`: qual das cores do shader; `wave`: quanto a linha serpenteia.
   */
  scraps: [
    { x: -378, depth: 152, halfWidth: 20, halfDepth: 13, turn: 0.4, tint: 0 }, { x: -388, depth: 200, halfWidth: 14, halfDepth: 13, turn: 1, tint: 1 },
    { x: -364, depth: 120, halfWidth: 12, halfDepth: 8, turn: -0.4, tint: 2 }, { x: -244, depth: 142, halfWidth: 17, halfDepth: 11, turn: -0.3, tint: 3 },
    { x: -172, depth: 162, halfWidth: 16, halfDepth: 12, turn: 0.6, tint: 4 }, { x: -116, depth: 126, halfWidth: 13, halfDepth: 9, turn: 0.2, tint: 0 },
    { x: 62, depth: 121, halfWidth: 15, halfDepth: 8, turn: -0.2, tint: 1 }, { x: 274, depth: 152, halfWidth: 15, halfDepth: 11, turn: 0.5, tint: 2 },
    { x: 392, depth: 162, halfWidth: 16, halfDepth: 13, turn: -0.6, tint: 0 }, { x: 522, depth: 120, halfWidth: 13, halfDepth: 8, turn: 0.25, tint: 4 },
  ],
  threads: [
    { x: -368, depth: 176, half: 26, turn: 0.5, wave: 5, tint: 3 }, { x: -212, depth: 174, half: 32, turn: -0.2, wave: 5, tint: 0 },
    { x: -138, depth: 146, half: 22, turn: 0.5, wave: 4, tint: 1 }, { x: 34, depth: 124, half: 28, turn: 0.06, wave: 4, tint: 0 },
    { x: 262, depth: 128, half: 20, turn: 0.35, wave: 4, tint: 3 }, { x: 384, depth: 126, half: 24, turn: -0.2, wave: 5, tint: 1 },
    { x: 551, depth: 168, half: 20, turn: 1.3, wave: 4, tint: 2 },
  ],
  /** Os trajes, cada um em um suporte de madeira torneada (pedido do dono, a partir de uma imagem). `scales` é a armadura dessa imagem: couro com escamas de metal. `uniform` é o Uniforme de todo Red, em prova (pedido do dono), e o de luzes está ligado à placa. */
  costumes: {
    astronaut: { x: -250, depth: 214 }, ninja: { x: -192, depth: 214 }, chef: { x: -136, depth: 214 },
    scales: { x: 281, depth: 214 }, uniform: { x: -318, depth: 142 }, tech: { x: 513, depth: 160 },
  } satisfies Record<Costume, { x: number; depth: number }>,
  /** O que um traje ocupa: metade da largura, com os braços, e da fundura; e a altura, com o suporte. */
  costume: { halfWidth: 21, halfDepth: 15, height: 97 },
  /** Carretéis de linha na parede do fundo, em cima da lata: duas fileiras de cinco. */
  spools: { x: -484, y: [98, 130], columns: 5, gap: 3.1 * CM, radius: 1.1 * CM, height: 2.6 * CM },
  /** O desenho de um traje, na parede do fundo, preso com alfinetes. */
  sketch: { x: -318, y: 122, halfWidth: 2.9 * CM, halfTall: 3.35 * CM },
  /** Botões grandes na parede do fundo. */
  buttons: { x: 186, y: 134, count: 4, gap: 3.1 * CM, radius: 1.2 * CM },
  /** Um zíper aberto na parede do fundo. */
  zipper: { x: 462, y: 132, half: 6.2 * CM },
};

/** Onde cada um trabalha: perto do objeto e um pouco de lado, para se ver o que ele faz. */
export const ATELIER_POSTS: Record<AtelierTask, { x: number; depth: number }> = {
  cut: { x: -440, depth: 103 },
  sew: { x: -34, depth: 110 },
  forge: { x: 322, depth: 106 },
  wire: { x: 434, depth: 112 },
  design: { x: 158, depth: 127 },
  fit: { x: -299, depth: 112 },
};

/** Os seis lugares da sala, na ordem do ciclo. */
export const atelierSpotsOf = (): PlacedSpot[] => ATELIER_TASKS.map((kind) => ({ kind, ...ATELIER_POSTS[kind] }));

/** Um ponto da folha da mesa de desenho, na sala. `across`: para a direita; `up`: subindo por ela. */
export function onDrafting(across: number, up: number): { x: number; y: number; depth: number } {
  const { x, y, depth, lean } = ATELIER.drafting;
  return { x: x + across, y: y + up * Math.sin(lean), depth: depth + up * Math.cos(lean) };
}
