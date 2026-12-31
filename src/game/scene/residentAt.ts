import type Phaser from 'phaser';
import type { Resident } from '../../sim/types.ts';
import { CHARACTER_SCALE } from '../residents/characters.ts';
import type { ResidentMotion } from '../residents/ResidentMotion.ts';
import { isAsleep } from '../residents/snore.ts';

/** Retângulo em volta do Red que aceita o clique, em unidades dele. */
const STANDING = { halfWidth: 19, height: 66 };
const LYING = { halfWidth: 20, height: 32 };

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
    const { halfWidth, height } = isAsleep(motion.clip) ? LYING : STANDING;
    const inside = Math.abs(at.x - screen.x) < halfWidth * size && at.y < screen.y && at.y > screen.y - height * size;
    if (inside && (!nearest || motion.depth < nearest.depth)) nearest = motion;
  }
  return nearest && nearest.resident;
}
