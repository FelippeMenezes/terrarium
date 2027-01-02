// Corpo e atuação dos Reds. Quem está fora desta pasta importa daqui.

export {
  ANKLE, ARM, FACES, type Figure, FIGURE_IDS, type FigureId, figureOf, FIGURES, footSize, HAIRS, HEAD, HEAD_SCALE, legOf,
  NECK, shoulderOf, SPINE, SPINE_BENDS, thighOf, TOE_JOINT,
} from './body.ts';
export { PAN_AT, PAN_GRIP, servedAt, SPATULA, takenAt } from './cooking.ts';
export type { Solved } from './pose.ts';
export { solve } from './solve.ts';
export { add, apply, between, dot, type Mat3, mul, scale, sub, unit, type Vec3 } from './vectors.ts';
export { CARD_TURNS, SKELETON_TURN, WATCH_TURN } from './clinicWork.ts';
export { LENSES } from './growthWork.ts';
export { SCREEN_TURN } from './labWork.ts';
export { gripAt, holdAt } from './storageWork.ts';
export { HAMMER, HAMMER_HEAD } from './atelierWork.ts';
export { WEAPON_IN } from './rangeWork.ts';
export { WORK_YAW } from './workYaw.ts';
