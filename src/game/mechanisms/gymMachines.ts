import type { Layout, Room } from '../../sim/aquarium/layout.ts';
import { GYM, GYM_POSTS, type GymTask } from '../../sim/furniture/index.ts';
import { approach } from '../../sim/math.ts';
import type { Resident } from '../../sim/types.ts';
import { curve } from '../residents/poses/curves.ts';

// O que se mexe na academia: a barra de agachar e o puxador. Aqui ficam só as contas. As poses do Red (poses/gymWork.ts) e os dois modos de
// desenho leem as mesmas curvas: é o que mantém a barra nas costas dele e as mãos no pegador.
//
// `t`: ponto da série, de 0 a 1.

const { bar: { rest, top, low }, handle } = GYM;

/** A altura da barra: três agachamentos. No último, ele quase não sobe. */
const BAR: readonly (readonly [number, number])[] = [
  [0.09, rest], [0.13, top], [0.22, low], [0.32, top], [0.42, low], [0.52, top], [0.62, low], [0.68, low + 3], [0.74, low + 4], [0.86, top], [0.9, top], [0.94, rest],
];
export const barAt = (t: number): number => curve(BAR, t);

/**
 * A altura do pegador: ele pula e fica pendurado, porque os pesos são mais pesados que ele; consegue puxar três vezes, a última com muito
 * esforço; e então os pesos vencem e o erguem do chão.
 */
const HANDLE: readonly (readonly [number, number])[] = [
  [0.25, handle.top], [0.34, handle.low], [0.42, handle.up], [0.51, handle.low], [0.59, handle.up], [0.66, handle.low + 13], [0.7, handle.low + 11], [0.77, handle.low], [0.8, handle.low],
  [0.86, handle.top],
];
export const handleAt = (t: number): number => curve(HANDLE, t);

/**
 * Os aparelhos de um módulo da academia. `bar` e `handle`: a altura da barra e a do pegador. `series`: em que ponto da série está quem usa cada um, ou null se
 * não há ninguém.
 */
export interface GymUnit { room: Room; x: number; floor: number; bar: number; handle: number; series: Record<GymTask, number | null> }
type Visitor = Pick<Resident, 'spot' | 'state' | 'targetX' | 'targetFloor' | 'elapsed'>;

/** Por segundo: a barra que os elásticos puxam de volta e os pesos que caem, quando o Red vai embora no meio. */
const [SPRING, FALL] = [70, 120];

export const gymUnitsOf = (layout: Layout): GymUnit[] => layout.rooms
  .filter(({ activity }) => activity === 'gym')
  .flatMap((room) => layout.modulesOf(room).map((x) => (
    { room, x, floor: room.floor, bar: rest, handle: handle.top, series: { lift: null, pull: null } })));

/**
 * Move os dois aparelhos. `turn`: quantos segundos dura uma série; quem fica mais que isso faz outra. `late`: segundos que ainda faltam para o
 * próximo passo da simulação, para andar junto com o Red, que também é suavizado. Devolve se algo se mexeu.
 */
export function moveGym(units: readonly GymUnit[], residents: readonly Visitor[], delta: number, turn: number, late = 0): boolean {
  let moving = false;
  const seconds = delta / 1000;
  for (const unit of units) {
    const timeOf = (task: GymTask): number | null => {
      const visitor = residents.find(({ spot, state, targetX, targetFloor }) => spot === task && state === 'doing'
        && targetFloor === unit.floor && Math.abs(targetX - unit.x - GYM_POSTS[task].x) < 1);
      return visitor ? (Math.max(0, visitor.elapsed - late) / turn) % 1 : null;
    };
    const { bar, handle: height } = unit;
    const [lift, pull] = [timeOf('lift'), timeOf('pull')];
    Object.assign(unit.series, { lift, pull });
    unit.bar = lift === null ? approach(bar, rest, SPRING * seconds) : barAt(lift);
    unit.handle = pull === null ? approach(height, handle.top, FALL * seconds) : handleAt(pull);
    moving ||= unit.bar !== bar || unit.handle !== height;
  }
  return moving;
}

/** Quanto os pesos de cima estão erguidos: o que o pegador desceu, porque o barbante não estica. */
export const weightsLift = (height: number): number => handle.top - height;
