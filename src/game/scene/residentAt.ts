import type Phaser from 'phaser';
import type { Resident } from '../../sim/types.ts';
import { CHARACTER_SCALE } from '../residents/characters.ts';
import type { ResidentMotion } from '../residents/ResidentMotion.ts';

/** Retângulo em volta do Red que aceita o clique, em unidades dele. */
const HALF_WIDTH = 19;
const HEIGHT = 66;

/** Quem está sob o ponteiro. Se houver mais de um, o que está mais perto do vidro. */
export function residentAt(
  camera: Phaser.Cameras.Scene2D.Camera, pointer: { x: number; y: number }, motions: Iterable<ResidentMotion>,
): Resident | null {
  const at = camera.getWorldPoint(pointer.x, pointer.y);
  let nearest: ResidentMotion | null = null;
  for (const motion of motions) {
    if (!motion.visible) continue;
    const { screen } = motion;
    const size = CHARACTER_SCALE * screen.scale;
    const inside = Math.abs(at.x - screen.x) < HALF_WIDTH * size && at.y < screen.y && at.y > screen.y - HEIGHT * size;
    if (inside && (!nearest || motion.depth < nearest.depth)) nearest = motion;
  }
  return nearest && nearest.resident;
}
