import type { Layout, Room } from '../../sim/aquarium/layout.ts';
import type { Place } from '../residents/ResidentMotion.ts';
import {
  DOOR_DEPTH, DOOR_HALF, DOOR_HEIGHT, FLAT_EYE_Y, flatScale, floorY, SHAFT_WIDTH, WALL_WIDTH,
} from '../scenery/rooms.ts';

// A perspectiva das fotos. Cada sala foi fotografada uma vez, do meio dela, e a foto não muda quando a câmera anda. Por
// isso os Reds precisam seguir a perspectiva da foto, e não a da câmera do jogo.

/** Vão da porta lateral como sai na foto da sala: um trapézio, mais baixo no fundo. */
export const GAP = (() => {
  const [near, far] = [flatScale(DOOR_DEPTH - DOOR_HALF), flatScale(DOOR_DEPTH + DOOR_HALF)];
  const heights = (scale: number) =>
    [FLAT_EYE_Y - FLAT_EYE_Y * scale, FLAT_EYE_Y + (DOOR_HEIGHT - FLAT_EYE_Y) * scale] as const;
  const [bottom, nearTop] = heights(near);
  const [farBottom, top] = heights(far);
  return {
    near, far,
    height: top - bottom,
    bottom, nearTop, farBottom, top,
  };
})();

/** Do meio da sala até o lado de dentro da parede. */
const halfOf = ({ width }: Pick<Room, 'width'>) => width / 2 - WALL_WIDTH;
/** Do meio da sala até a beirada do vão mais perto do vidro. */
export const gapNear = (room: Pick<Room, 'width'>) => halfOf(room) * GAP.near;
/** Quanto maior a sala, mais de lado se vê a parede, e mais largo o vão. */
export const gapWidth = (room: Pick<Room, 'width'>) => halfOf(room) * (GAP.near - GAP.far);

/**
 * Lugar na tela de quem está em um ponto do mapa. A foto da sala foi tirada do meio dela; a do elevador, sem perspectiva.
 * Entre uma e outra o Red está atrás da parede, e a mudança não aparece.
 */
export function projectFlat(layout: Layout, x: number, floor: number, depth: number, height: number): Place {
  const y = floorY(floor) - height;
  const scale = flatScale(depth);
  const storey = Math.round(floor);
  const shaft = layout.elevatorAt(x, storey, WALL_WIDTH / 2);
  if (shaft) return { x, y, scale, from: shaft.x - SHAFT_WIDTH / 2, to: shaft.x + SHAFT_WIDTH / 2 };
  const room = layout.roomAt(x, storey);
  if (!room) return { x, y, scale };
  const center = room.left + room.width / 2;
  const near = gapNear(room);
  const eyeY = floorY(floor) - FLAT_EYE_Y;
  return { x: center + (x - center) * scale, y: eyeY + (y - eyeY) * scale, scale, from: center - near, to: center + near };
}
