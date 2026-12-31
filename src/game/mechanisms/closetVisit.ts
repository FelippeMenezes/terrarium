import { BACK_WALL, CM } from '../../sim/aquarium/map.ts';
import { CLOSET } from '../../sim/furniture/index.ts';
import { smooth } from '../../sim/math.ts';
import { CHANGE } from '../../sim/residents/changing.ts';

// O que se vê durante a troca de roupa, a partir do relógio da simulação (sim/residents/changing.ts), em segundos: quanto as
// portas estão abertas, a altura do salto e o giro. As portas, a pose e o lugar do Red saem todos daqui; senão, a mão
// descolaria do puxador.

/** Até onde as portas abrem, em radianos: passam um pouco de "de lado", para mostrar as roupas. */
const OPEN = 1.85;
/** As mãos soltam os puxadores aqui, com o resto do giro por conta do embalo. */
export const LET_GO = { from: 0.8, to: 1.05 };
const JUMP_HEIGHT = 34;
/** Uma volta e meia: parte de costas para o vidro e termina de frente, mostrando a roupa nova. */
const SPIN = Math.PI * 3;

/** Quanto as portas estão abertas. Depois do salto, fecham sozinhas. */
export const closetOpening = (seconds: number) => OPEN * smooth(seconds, 0.4, 1.3) * (1 - smooth(seconds, 2.75, 3.5));

/** De 0, ao sair do chão, a 1, ao tocá-lo. */
const flight = (seconds: number) => (
  Math.min(1, Math.max(0, (seconds - CHANGE.jump.from) / (CHANGE.jump.to - CHANGE.jump.from))));
/** Altura dos pés: uma parábola, como a de qualquer salto. */
export const jumpHeight = (seconds: number) => 4 * JUMP_HEIGHT * flight(seconds) * (1 - flight(seconds));
/** Giro do corpo, a partir de onde ele olhava para o armário. Só gira no ar. */
export const jumpSpin = (seconds: number) => {
  const part = flight(seconds);
  return SPIN * (part - (0.3 * Math.sin(part * Math.PI * 2)) / (Math.PI * 2));
};

/** Profundidade da dobradiça: a folha fechada encosta na frente do armário. */
export const CLOSET_FRONT = BACK_WALL - CLOSET.deep - CLOSET.thick / 2;
/** Um ponto de uma folha: `along`, a partir da dobradiça; `out`, para a frente dela, fechada. `x` é a distância do meio. */
export function leafPoint(angle: number, along: number, out: number): { x: number; depth: number } {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  return { x: CLOSET.halfWidth - along * cos + out * sin, depth: CLOSET_FRONT - along * sin - out * cos };
}
/** Onde a mão segura o puxador. */
export const knobPoint = (seconds: number) => (
  leafPoint(closetOpening(seconds), CLOSET.halfWidth - CLOSET.knob.inset, CLOSET.thick / 2 + CLOSET.knob.out));

/** Papelão cru, com que as portas são forradas por dentro (pedido do dono): já na luz fria do quarto. */
export const CARDBOARD = { color: '#9b8169', wave: 0.7 * CM };
/** As ondas de dentro do papelão marcam a folha, como nas paredes das salas vazias. `along`: a partir da dobradiça. */
export const cardboardLight = (along: number) => 0.94 + 0.06 * Math.cos((along / CARDBOARD.wave) * Math.PI * 2);
