import type { Layout, Room } from '../../sim/aquarium/layout.ts';
import { GROWTH_RAY, LAB_POSTS } from '../../sim/furniture/index.ts';
import { approach, smooth } from '../../sim/math.ts';
import { RAY_SECONDS } from '../../sim/world/settings.ts';
import type { Resident } from '../../sim/types.ts';
import { type Color } from '../webgl/color.ts';

// O raio crescedor do laboratório, um por módulo: quando acende, quando dispara e onde passa. O canhão é gravado na arte da sala; daqui
// saem só as luzes dele e o raio. A pose de quem leva o choque e os dois modos de desenho leem o mesmo relógio (ZAP).
//
// Todo `x` é a partir do meio do módulo; `y`, do piso; e `depth`, do vidro.

/** Os tempos do teste, em segundos desde que o Red chega: põe os óculos, o canhão acende, dispara, o Red se recupera e os tira. */
export const ZAP = { worn: 2, charge: 1.6, fire: 3.2, cease: 5.4, recovered: 8.6, end: RAY_SECONDS };

/** Quanto as luzes do canhão estão acesas, de 0 a 1. */
export const chargeAt = (seconds: number) => smooth(seconds, ZAP.charge, ZAP.fire) * (1 - smooth(seconds, ZAP.cease, ZAP.cease + 0.9));
/** A força do raio, de 0 a 1. Ele só existe enquanto o Red leva o choque. */
export const beamAt = (seconds: number) => smooth(seconds, ZAP.fire, ZAP.fire + 0.1) * (1 - smooth(seconds, ZAP.cease - 0.15, ZAP.cease));

export interface Point { x: number; y: number; depth: number }
const { ray: { head, tail, radius } } = GROWTH_RAY;
/** Onde o raio acerta: o peito de quem está ali, um pouco à frente da roupa. */
export const CHEST: Point = { x: LAB_POSTS.ray.x + 1, y: 56, depth: LAB_POSTS.ray.depth - 9 };
/** De onde ele sai: o meio da lente. */
export const LENS: Point = head;

/** Um ponto do raio: 0 = lente, 1 = peito. */
export const beamPoint = (part: number): Point => ({
  x: LENS.x + (CHEST.x - LENS.x) * part, y: LENS.y + (CHEST.y - LENS.y) * part, depth: LENS.depth + (CHEST.depth - LENS.depth) * part,
});
/** Para os lados do raio, visto de frente: é para onde ele engrossa e para onde os relâmpagos fogem. */
export const ACROSS = (() => {
  const [x, y] = [CHEST.x - LENS.x, CHEST.y - LENS.y];
  const long = Math.hypot(x, y);
  return { x: -y / long, y: x / long };
})();

type Axis = [x: number, y: number, depth: number];
const unit = (v: Axis): Axis => v.map((one) => one / Math.hypot(...v)) as Axis;
const cross = ([a, b, c]: Axis, [d, e, f]: Axis): Axis => [b * f - c * e, c * d - a * f, a * e - b * d];
const WAY = unit([tail.x - head.x, tail.y - head.y, tail.depth - head.depth]);
const SIDE = unit(cross(WAY, [0, 1, 0]));
const UP = cross(SIDE, WAY);
const LONG = Math.hypot(tail.x - head.x, tail.y - head.y, tail.depth - head.depth);
/** Os olhos de quem vê a sala de frente, a partir do meio dela: servem para saber que lado de um anel aparece. */
const EYE = { y: 135, depth: -900 };

/** As faixas do canhão que acendem. São os frisos vermelhos de labColor, em rooms.glsl: mudou lá, mude aqui. */
const BANDS: { from: [along: number, radius: number]; to: [along: number, radius: number]; glow: number }[] = [
  { from: [4.4, radius + 0.5], to: [6.8, radius + 0.5], glow: 1 },
  // As voltas da bobina, mais fracas
  { from: [8, radius - 0.6], to: [19, radius - 0.6], glow: 0.4 },
  { from: [23.6, radius + 0.5], to: [26.4, radius + 0.5], glow: 1 },
  { from: [55.4, radius * 0.78 + 0.6], to: [58.6, radius * 0.78 + 0.6], glow: 1 },
  // O anel da tampa de trás
  { from: [LONG - 2.3, radius * 0.5], to: [LONG - 2.3, radius * 0.7], glow: 1 },
];
const SEGMENTS = 32;

/** Um pedacinho aceso do canhão: os quatro cantos, o brilho, o meio e para onde ele se vira. */
export interface GlowPatch { corners: [Point, Point, Point, Point]; glow: number; middle: Point; normal: Axis }
export const GLOW_PATCHES: GlowPatch[] = BANDS.flatMap(({ from, to, glow }) => Array.from({ length: SEGMENTS }, (_, i): GlowPatch => {
  const at = ([along, wide]: [number, number], turn: number): Point => {
    const [cos, sin] = [Math.cos(turn) * wide, Math.sin(turn) * wide];
    const [x, y, depth] = [0, 1, 2].map((k) => WAY[k]! * along + SIDE[k]! * cos + UP[k]! * sin) as Axis;
    return { x: head.x + x, y: head.y + y, depth: head.depth + depth };
  };
  const [start, end] = [(i / SEGMENTS) * Math.PI * 2, ((i + 1) / SEGMENTS) * Math.PI * 2];
  const middle = (start + end) / 2;
  const flat = from[0] === to[0];
  const normal = flat ? WAY : [0, 1, 2].map((k) => SIDE[k]! * Math.cos(middle) + UP[k]! * Math.sin(middle)) as Axis;
  return { corners: [at(from, start), at(from, end), at(to, end), at(to, start)], glow, middle: at(from, middle), normal };
}));
/** Quem olha a sala de frente vê este pedacinho? `aside`: do meio da sala até o do módulo. */
export const isSeen = ({ middle: { x, y, depth }, normal }: GlowPatch, aside: number): boolean =>
  normal[0] * (-aside - x) + normal[1] * (EYE.y - y) + normal[2] * (EYE.depth - depth) > 0;
/** O clarão em volta do canhão e o do peito. */
export const HALOS = {
  cannon: { at: { x: (head.x + tail.x) / 2, y: (head.y + tail.y) / 2, depth: (head.depth + tail.depth) / 2 }, radius: 44, strength: 0.4 },
  lens: { at: LENS, radius: 40, strength: 0.75 },
  chest: { at: CHEST, radius: 26, strength: 0.95 },
};

export const RAY_COLORS = { light: [255, 52, 34] as Color, beam: [255, 30, 24] as Color, core: [255, 205, 190] as Color };
/** O raio: metade da grossura do clarão e do miolo. */
export const BEAM = { glow: 9, core: 1.7 };
/** Os relâmpagos em volta dele: quantos, em quantos pedaços, a que distância do raio chegam e a metade da grossura. */
export const BOLTS = { count: 4, pieces: 11, reach: 15, half: 0.75 };
/** De quantos em quantos milissegundos eles mudam de forma. */
const FLICKER = 55;
/** O desenho dos relâmpagos neste instante. */
export const boltSeed = (now: number) => Math.floor(now / FLICKER) % 97;
/** Quanto o ponto `knot` de um relâmpago foge do raio, de -1 a 1. Nas pontas, nada. */
export function boltOffset(bolt: number, knot: number, seed: number): number {
  const noise = Math.sin((bolt * 31 + knot) * 12.9898 + seed * 7.233) * 43758.5453;
  return (noise - Math.floor(noise) - 0.5) * 2 * Math.sin((knot / BOLTS.pieces) * Math.PI);
}

/** O canhão de um módulo: `x`, o meio dele; quanto está aceso, a força do raio e o desenho dos relâmpagos. */
export interface GrowthRay { room: Room; x: number; floor: number; power: number; beam: number; seed: number }
type Subject = Pick<Resident, 'spot' | 'state' | 'targetX' | 'targetFloor' | 'elapsed'>;

/** Um por módulo de laboratório. */
export const growthRaysOf = (layout: Layout): GrowthRay[] => layout.rooms
  .filter(({ activity }) => activity === 'lab')
  .flatMap((room) => layout.modulesOf(room).map((x) => ({ room, x, floor: room.floor, power: 0, beam: 0, seed: 0 })));

/** Acende e dispara conforme o relógio de quem está no lugar. Devolve se algum está aceso. */
export function fireRays(rays: readonly GrowthRay[], operators: readonly Subject[], delta: number, now: number): boolean {
  let moving = false;
  for (const ray of rays) {
    const subject = operators.find(({ spot, targetX, targetFloor }) =>
      spot === 'ray' && targetFloor === ray.floor && Math.abs(targetX - ray.x - LAB_POSTS.ray.x) < 1);
    const before = ray.power;
    // Se o jogador chama o Red no meio do teste, o raio some na hora, e as luzes se apagam aos poucos
    ray.power = subject ? chargeAt(subject.elapsed) : approach(ray.power, 0, delta / 500);
    ray.beam = subject ? beamAt(subject.elapsed) : 0;
    ray.seed = boltSeed(now);
    moving ||= ray.power > 0 || before > 0;
  }
  return moving;
}
