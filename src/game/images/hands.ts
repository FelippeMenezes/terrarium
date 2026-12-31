import type { Mood } from '../../sim/residents/mood.ts';
import type { Clip } from '../residents/characters.ts';
import { FIGURES, type FigureId, footSize, solve } from '../residents/poses/index.ts';
import { boneIndex, restJoints, toBones } from '../residents/skeleton.ts';
import { tilt } from './photoStudio.ts';

/** Meio da comida em uma foto, em unidades do Red, e se ela está na frente do corpo. */
interface Held { x: number; y: number; front: boolean }
const known = new Map<string, Held | null>();

/** Onde estão as mãos em um quadro do modo de imagens. null: nele, o Red não segura nada. */
export function handsAt(clip: Clip, time: number, mood: Mood, figure: FigureId, pregnant = false): Held | null {
  const key = `${clip}-${time}-${mood}-${figure}-${pregnant}`;
  let held = known.get(key);
  if (held === undefined) {
    const pose = solve(clip, time, mood, figure, undefined, pregnant);
    const bones = toBones(pose, restJoints(FIGURES[figure]), footSize(FIGURES[figure]));
    // O mesmo giro das fotos, vistas um pouco de cima
    tilt(bones);
    const at = boneIndex('food') * 12;
    // Ao lado do corpo, nada a esconde: é a que está na frigideira, que faz parte da foto e a cobriria.
    held = pose.food
      ? { x: bones[at + 3]!, y: bones[at + 7]!, front: bones[at + 11]! > 0 || Math.abs(bones[at + 3]!) > 11 }
      : null;
    known.set(key, held);
  }
  return held;
}
