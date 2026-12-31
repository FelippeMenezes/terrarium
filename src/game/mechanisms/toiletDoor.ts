import { TOILET } from '../../sim/furniture/index.ts';
import { smooth } from '../../sim/math.ts';
import { VISIT } from '../../sim/residents/toiletVisit.ts';

// A porta do banheiro: um pedaço da própria garrafa, que corre em volta dela, para a esquerda. Aqui ficam só as contas; a
// pose de quem a abre, o 3D e o modo de imagens leem o mesmo, senão a mão descolaria do puxador.

/** Ângulos em volta da garrafa, a partir da frente dela: positivo = direita. A porta é o pedaço cortado: do tamanho do vão. */
export const DOOR_HALF_ANGLE = Math.asin(TOILET.door.half / TOILET.radius);
/** Quanto corre, em radianos, até o vão ficar livre. */
export const DOOR_TRAVEL = DOOR_HALF_ANGLE * 2 + 0.1;
/** Do meio da garrafa até a face de fora da porta. Fechada, fica rente ao plástico; para correr, salta um pouco para fora. */
export const DOOR_LIFT = 1.4;
/** A porta corre por fora da garrafa: ao abrir, afasta-se um pouco dela. */
export const doorRadius = (open: number) => TOILET.radius + DOOR_LIFT * smooth(open, 0, 0.12);
/** O puxador, uma cabeça de alfinete, na beirada direita. */
export const TOILET_KNOB = { angle: 0.68, height: 54, radius: 2, out: 3 };

/** Um ponto em volta da garrafa, a partir do meio dela no mapa. */
export const around = (angle: number, radius: number): { x: number; depth: number } => (
  { x: Math.sin(angle) * radius, depth: TOILET.depth - Math.cos(angle) * radius });

/** Quanto a porta está aberta, de 0 a 1, em cada instante da visita (VISIT). */
export const doorSlide = (seconds: number) => (
  smooth(seconds, VISIT.open.from, VISIT.open.to) * (1 - smooth(seconds, VISIT.close.from, VISIT.close.to))
  + smooth(seconds, VISIT.reopen.from, VISIT.reopen.to));
/** O mesmo, em um ponto da animação `slide`, que dura até ele entrar. */
export const slideAt = (t: number) => doorSlide(t * VISIT.enter.from);
/** Ponto de `slide` em que a mão solta o puxador: o resto vai no embalo. */
export const HANDLE_FREE = 0.68;
/** Onde está o puxador, com a porta aberta este tanto. */
export const handlePoint = (open: number) => (
  around(TOILET_KNOB.angle - open * DOOR_TRAVEL, doorRadius(open) + TOILET_KNOB.out));

/** A pintura da porta, desenrolada (bake-rooms.mjs): o mesmo plástico e o mesmo rótulo da garrafa. Lados em potência de 2. */
export const TOILET_DOOR = { name: 'water-3-door', width: 256, height: 512 };
/** Em quantas tiras ela se curva em volta da garrafa. */
export const DOOR_COLUMNS = 24;
/** Quanto escurece, de 0 a 1, um ponto que correu do ângulo `from` até `to`: a luz da pintura é a da porta fechada. */
export const doorShade = (from: number, to: number) => {
  const light = (angle: number) => 0.62 + 0.38 * Math.max(0, Math.cos(angle));
  return Math.min(1, light(to) / light(from));
};
