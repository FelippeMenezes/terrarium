import type { Layout, Room } from '../../sim/aquarium/layout.ts';
import { bedsOf, BUNK, PHONE_BOX } from '../../sim/furniture/index.ts';
import { approach, smooth } from '../../sim/math.ts';
import { ROMANCE } from '../../sim/residents/romance.ts';
import type { Resident } from '../../sim/types.ts';
import { type Color, hex, lit } from '../webgl/color.ts';

// A cortina da cama de baixo e os corações que saem dela (pedido do dono). É um retalho de pano de prato listrado, preso
// embaixo da cama de cima: desce para fechar e sobe para abrir. É só visual: quem decide a hora é a simulação (romance.ts).
// As contas ficam aqui para os dois modos de desenho mostrarem a mesma coisa.

/** A cortina de um beliche. */
export interface Curtain {
  room: Room;
  /** Meio do beliche no mapa. */
  x: number;
  floor: number;
  /** Quanto já desceu, de 0 a 1. */
  closed: number;
  /** Há um casal nesta cama, subindo ou descendo dela. */
  used: boolean;
  /** Há quantos segundos os corações saem. null: não saem. */
  hearts: number | null;
}

/** Do vidro ao pano, metade da largura e entre que alturas ele fica. Fecha o vão entre a borda de uma cama e a outra. */
export const CLOTH = {
  front: BUNK.front - 1.2,
  back: BUNK.front + PHONE_BOX.length,
  half: PHONE_BOX.width / 2 + 1.2,
  top: BUNK.rise,
  bottom: BUNK.mattress - 4,
};
/** Milissegundos que a cortina leva para descer ou subir. */
const SLIDE = 700;

/** Todas as cortinas do aquário. */
export const curtainsOf = (layout: Layout): Curtain[] =>
  layout.rooms.filter(({ activity }) => activity === 'bedroom').flatMap((room) =>
    bedsOf(room.modules).map(({ x }) => ({
      room, x: room.left + room.width / 2 + x, floor: room.floor, closed: 0, used: false, hearts: null,
    })));

type Lover = Pick<Resident, 'romance' | 'state' | 'spot' | 'elapsed' | 'targetFloor'>;

/** Desce, sobe e solta corações. Devolve se algo se mexeu. */
export function drawCurtains(curtains: readonly Curtain[], residents: readonly Lover[], delta: number): boolean {
  const { climbIn, hidden, climbOut } = ROMANCE;
  let moving = false;
  for (const curtain of curtains) {
    const lover = residents.find(({ spot, state, romance, targetFloor }) =>
      spot === 'bedside' && state === 'doing' && targetFloor === curtain.floor && !!romance && Math.abs(romance.bunk - curtain.x) < 1);
    const elapsed = lover?.elapsed ?? 0;
    const { closed } = curtain;
    // `hidden.to` é a hora de abrir; a de fechar é assim que os dois estão lá dentro
    curtain.closed = approach(closed, elapsed >= climbIn.to && elapsed < hidden.to ? 1 : 0, delta / SLIDE);
    curtain.used = elapsed > climbIn.from && elapsed < climbOut.to;
    const beating = elapsed >= hidden.from && elapsed < hidden.to;
    moving ||= beating || curtain.hearts !== null || closed !== curtain.closed;
    // Conta aqui, e não pelo relógio do casal: ele anda em passos de 0,1 s, e os corações subiriam aos trancos
    curtain.hearts = beating ? (curtain.hearts ?? 0) + delta / 1000 : null;
  }
  return moving;
}

/** Os corações: quantos, quanto dura cada um, em segundos, a cor e a que distância do vidro. */
export const HEARTS = { count: 14, life: 1.7, color: '#e0182d', depth: BUNK.front - 9 };
const EMITTING = ROMANCE.hidden.to - ROMANCE.hidden.from - HEARTS.life;
/** Um coração: a partir do meio do beliche e do piso. */
export interface Heart { x: number; y: number; size: number }
const fraction = (n: number) => n - Math.floor(n);

/**
 * Escreve em `out` o coração `index`. Devolve false se ainda não nasceu ou já sumiu: o último some antes de a cortina se
 * abrir. Os lugares saem do número dele, sem sorteio.
 */
export function heartAt(out: Heart, index: number, seconds: number): boolean {
  const age = (seconds - (index / (HEARTS.count - 1)) * EMITTING) / HEARTS.life;
  if (age <= 0 || age >= 1) return false;
  // O passo de 0,618 (razão áurea) espalha os vizinhos pela largura da cama
  out.x = (fraction(index * 0.618) - 0.5) * CLOTH.half * 1.5 + Math.sin(age * 7 + index) * 3.5;
  out.y = 60 + age * 82;
  // Cresce ao sair, e encolhe até sumir
  out.size = (4.6 + fraction(index * 0.37) * 3) * smooth(age, 0, 0.18) * (1 - smooth(age, 0.72, 1));
  return true;
}

/** O contorno de um coração, com uns 2 de largura, no sentido horário, a partir do vão de cima. */
export const HEART_OUTLINE: readonly (readonly [number, number])[] = Array.from({ length: 28 }, (_, i) => {
  const at = (i / 28) * Math.PI * 2;
  const y = 13 * Math.cos(at) - 5 * Math.cos(at * 2) - 2 * Math.cos(at * 3) - Math.cos(at * 4);
  return [Math.sin(at) ** 3, (y + 2) / 16] as const;
});

/** Uma tira do pano, de cima a baixo: de que ponto a que ponto, vista de cima, e a cor dela. */
interface Strip { from: Point; to: Point; color: Color; side: -1 | 0 | 1 }
interface Point { x: number; depth: number }
const STRIPES = [hex('#f1ead9'), hex('#f1ead9'), hex('#4f86a8')];

/** O pano, em tiras: os dois lados e a frente, com as ondas das dobras. As contas são feitas uma vez só. */
export const CLOTH_STRIPS: readonly Strip[] = (() => {
  const { front, back, half } = CLOTH;
  const deep = back - front;
  const total = deep * 2 + half * 2;
  const point = (along: number): Point => {
    const wave = Math.sin(along * 0.62) * 0.9;
    if (along <= deep) return { x: -half + wave, depth: back - along };
    if (along >= deep + half * 2) return { x: half + wave, depth: front + along - deep - half * 2 };
    return { x: along - deep - half, depth: front + wave };
  };
  const count = 126;
  return Array.from({ length: count }, (_, i) => {
    const [start, end] = [(i / count) * total, ((i + 1) / count) * total];
    const middle = (start + end) / 2;
    const side = middle < deep ? -1 : middle > deep + half * 2 ? 1 : 0;
    // Mais claro onde a dobra se vira para a luz; os lados ficam na sombra
    const light = 0.86 + 0.12 * Math.cos(middle * 0.62) - (side ? 0.16 : 0);
    return { from: point(start), to: point(end), side, color: lit(STRIPES[Math.floor(middle / 3.1) % STRIPES.length]!, light) } as const;
  });
})();
/** Quanto escurece logo embaixo da cama de cima, e em que parte da altura. */
export const CLOTH_SHADE = { light: 0.62, until: 0.16 };
