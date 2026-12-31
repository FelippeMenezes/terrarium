import { DINER } from '../../../sim/furniture/index.ts';

/** À mesa, cada um se vira para o meio dela. */
const TABLE_YAW = (({ stoolFront, stoolBack }) => (
  { eat: stoolBack, sit: stoolBack, eatAway: Math.PI - stoolFront, sitAway: Math.PI - stoolFront }))(DINER.stool.turn);
/**
 * Para onde se vira quem trabalha na água ou usa a cozinha: 0 = para o vidro, π = para o fundo, passando pela direita.
 * Ver workYaw.
 */
export const WORK_YAW = {
  inspect: 1.9,
  valve: 1.4,
  drink: 1.5,
  fetch: 2.2,
  cook: 2.69,
  pan: 2.69,
  serve: 2.85,
  take: 1.9,
  slide: Math.PI,
  squat: 1.5,
  seated: 1.5,
  bathe: 1.25,
  chat: 1.35,
  kiss: 1.45,
  climb: 0.12,
  ...TABLE_YAW,
} as const;
