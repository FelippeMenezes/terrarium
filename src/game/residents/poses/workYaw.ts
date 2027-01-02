import { CIRCUIT, CIRCUIT_POSTS, DINER, RANGE, STORAGE } from '../../../sim/furniture/index.ts';

/** À mesa, cada um se vira para o meio dela. */
const TABLE_YAW = (({ stoolFront, stoolBack }) => (
  { eat: stoolBack, sit: stoolBack, eatAway: Math.PI - stoolFront, sitAway: Math.PI - stoolFront }))(DINER.stool.turn);
/**
 * Para onde se vira quem trabalha na água ou no depósito, ou usa a cozinha: 0 = para o vidro, π = para o fundo, passando pela direita.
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
  drawer: -1.9,
  tin: 2.15,
  pills: 2.2,
  // Diante das cartelas, de costas; e entre o relógio, à esquerda, e o esqueleto, à direita, sem esconder o rosto de quem pensa
  browse: 2.75,
  ponder: 2.15,
  // De frente para o telão, no fundo
  compute: 2.7,
  // Para o computador quântico, à esquerda; e para o canhão, de frente para o vidro
  examine: -1.29,
  goggles: 0.14,
  shock: 0.14,
  recover: 0.14,
  // Na fábrica, de costas e um pouco de lado, diante de cada objeto; o painel fica à esquerda
  assemble: 2.68,
  tune: -2.5,
  pack: 2.72,
  // Para o robô, no fundo e à esquerda, na diagonal; e de lado, para o drone, à direita, com o rosto à mostra
  spar: -2.2,
  fly: 1.4,
  // No ateliê, de costas e um pouco de lado. A tesoura, a máquina e o manequim ficam à esquerda
  cut: -2.48,
  sew: -2.66,
  forge: 2.68,
  wire: 2.6,
  design: 2.8,
  fit: -2.62,
  // Na academia: de frente para o vidro, com a barra nas costas; e de lado, para o puxador, à direita
  lift: 0,
  pull: 1.25,
  // No estande, de lado e um pouco de costas: cada um de frente para o seu alvo
  rifle: Math.atan2(RANGE.shot.x, -RANGE.shot.depth),
  bow: Math.atan2(RANGE.shot.x, -RANGE.shot.depth),
  // Na bicicleta, bem de lado: os pés precisam cair nos pedais
  pedal: Math.PI / 2,
  // Na sala de circuito: para o pitão da corda; e bem de lado, para o pneu. Quem está à direita dele fica espelhado (workYaw)
  ropes: Math.atan2(CIRCUIT.anchor.x - CIRCUIT_POSTS.ropes.x, CIRCUIT_POSTS.ropes.depth - CIRCUIT.anchor.depth),
  flip: Math.PI / 2,
  // Um pouco virado, como a cadeira
  settle: Math.PI - STORAGE.chair.turn,
  write: Math.PI - STORAGE.chair.turn,
  ...TABLE_YAW,
} as const;
