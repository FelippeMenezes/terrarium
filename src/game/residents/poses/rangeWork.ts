import { CM } from '../../../sim/aquarium/map.ts';
import type { RangeTask } from '../../../sim/furniture/index.ts';
import { clamp, smooth } from '../../../sim/math.ts';
import { type WeaponId, WEAPONS } from '../../../sim/residents/weapons.ts';
import { aimOf, GRIP, KICK, KICK_OF, kickAt, LANE_WEAPON, raisedAt, SHOTS } from '../../mechanisms/rangeMachines.ts';
import { CHARACTER_SCALE, type Clip } from '../characters.ts';
import { during, wave } from './curves.ts';
import { handAt } from './factoryWork.ts';
import { WORN } from './growthWork.ts';
import { type Act, planted, type Pose } from './pose.ts';
import { add, apply, between, type Mat3, mul, rotX, sub, type Vec3 } from './vectors.ts';

// O estande de tiro: um jeito de atirar por raia. Os tempos do tiro e do coice, a mira e o lugar da mão vêm de rangeMachines.ts: a arma aponta
// mesmo para o alvo.

/** A arma que aparece nas mãos em cada animação. Arma nova em uso entra aqui. */
export const WEAPON_IN: Partial<Record<Clip, WeaponId>> = LANE_WEAPON;

/** 1 cm, na régua do Red. */
const REAL = CM / CHARACTER_SCALE;
/** Do punho até a palma, que é quem segura. */
const PALM: Vec3 = [0, -0.5, 2.2];

interface Held { at: Vec3; turn: Mat3 }
/** A arma neste ponto da rodada: onde está e como está virada. `lowered`: onde descansa; `tilt`: quanto, baixa, aponta para o chão. */
function weaponAt(task: RangeTask, t: number, lowered: Vec3, tilt: number): Held {
  const [up, kick] = [raisedAt(task, t), kickAt(task, t) * KICK_OF[task]];
  const at = add(between(lowered, GRIP[task], up), [0, kick * KICK.up, -kick * KICK.back]);
  return { at, turn: mul(aimOf(task, kick), rotX(tilt * (1 - up))) };
}
/** Um ponto da arma, no espaço do corpo. Em centímetros, como no catálogo: para a frente e para cima. */
const onWeapon = ({ at, turn }: Held, [out, up]: readonly [number, number], aside = 0): Vec3 => add(at, apply(turn, [aside, up * REAL, out * REAL]));
/** O punho de quem segura a arma por este ponto. */
const holding = ({ turn }: Held, point: Vec3): Vec3 => sub(point, apply(turn, PALM));

/** Mira de olho apertado, depois confere o alvo e balança a cabeça, satisfeito. */
const looking = (task: RangeTask, t: number, eye: number): Pick<Pose, 'eyeOpen' | 'goggles' | 'gaze'> => ({
  eyeOpen: eye * (1 - 0.45 * during(t, 0.17, SHOTS[task].at(-1)! + 0.06, 0.04)), goggles: WORN, gaze: [0, 0],
});

/** O rifle de pregador, junto ao corpo: a direita no gatilho, com a traseira embaixo do braço, e a esquerda apoia o cano. */
export const rifle: Act = (t, b) => {
  const [up, kick] = [raisedAt('rifle', t), kickAt('rifle', t)];
  const nod = during(t, 0.8, 0.99, 0.05);
  const gun = weaponAt('rifle', t, [-5.5, b.hipY + 4, 4.5], 0.5);
  const breathing = wave(t * 2) * (1 - up);
  return {
    hip: [0, b.hipY - 0.7 * up, -0.3 - kick * 0.35],
    pelvis: [0.04 + up * 0.04, -0.2, 0], chest: [0.06 + up * 0.08 - kick * 0.1 + breathing * 0.012, -0.5 - up * 0.1, 0],
    head: [0.04 + up * 0.08 - kick * 0.08 + nod * wave(t * 13) * 0.14, 0, -up * 0.08],
    feet: [planted(b, 1, 2.4, 0.2), planted(b, -1, -1.8, 0.5)],
    arms: [
      handAt(b, holding(gun, onWeapon(gun, [1.3, 0.15], 0.6)), [0.35, 0]),
      // O cotovelo para trás e para fora, com a arma embaixo do braço
      { ...handAt(b, holding(gun, gun.at), [0.3, 0]), elbow: [0.7, 0.1, -1] },
    ],
    weapon: gun, breath: breathing * 0.4, smile: b.smile + nod * 0.5, ...looking('rifle', t, b.eye),
  };
};

/** Quanto dura, em partes da rodada, pegar a flecha, encaixá-la e puxar a corda até o tiro. */
const DRAWING = 0.22;
/** Quanto a corda vai para trás, em centímetros. */
const PULL = 1.1;
/** O arco neste ponto da rodada. `reach`: 1 = a mão na flecha guardada; `nocked`: a mão já está na corda; `draw`: a corda puxada. */
export function drawAt(t: number): { reach: number; nocked: number; draw: number; arrow: boolean; since: number } {
  const next = SHOTS.bow.find((at) => t < at);
  const last = SHOTS.bow.filter((at) => at <= t).at(-1);
  const since = last === undefined ? Infinity : t - last;
  if (next === undefined) return { reach: 0, nocked: 1 - smooth(since, 0.02, 0.1), draw: 0, arrow: false, since };
  const k = clamp((t - (next - DRAWING)) / DRAWING, 0, 1);
  // Antes do primeiro tiro, a mão sai do lado do corpo; nos outros, da corda que acabou de soltar
  const left = last === undefined ? 0 : 1 - smooth(k, 0.1, 0.34);
  return {
    reach: smooth(k, 0.1, 0.34) * (1 - smooth(k, 0.4, 0.62)), nocked: Math.max(left, smooth(k, 0.4, 0.62)), draw: smooth(k, 0.64, 0.9), arrow: k > 0.37, since,
  };
}

/** O arco: a esquerda o segura de braço esticado, e a direita pega a flecha na cintura, encaixa, puxa a corda até o queixo e solta. */
export const bow: Act = (t, b) => {
  const up = raisedAt('bow', t);
  const { reach, nocked, draw, arrow, since } = drawAt(t);
  const nod = during(t, 0.85, 0.99, 0.04);
  // Com a flecha ainda solta, o arco fica um pouco baixo
  const bowed = weaponAt('bow', t, [5, b.hipY + 3, 9], 0.7);
  const held: Held = { at: bowed.at, turn: mul(bowed.turn, rotX(0.3 * up * (1 - draw) * smooth(since, 0.02, 0.07))) };
  const [back] = WEAPONS.bow.support!;
  /** A corda volta de uma vez e treme. */
  const shiver = since < 0.08 ? Math.sin(since * 260) * Math.exp(-since * 60) * 0.25 : 0;
  const string = onWeapon(held, [back - draw * PULL + shiver, 0]);
  // Logo depois do tiro, a mão ainda está lá atrás
  const fingers = onWeapon(held, [back - Math.max(draw, since < 0.08 ? 1.1 - smooth(since, 0.02, 0.08) * 0.6 : 0) * PULL, 0]);
  const quiver: Vec3 = [-b.hip - 2.4, b.hipY + 2, 1.5];
  const relaxed: Vec3 = [-b.hip - 2.6, b.hipY - 2, 3];
  const away = between(relaxed, quiver, reach);
  const hand = between(away, fingers, nocked);
  const breathing = wave(t * 2) * (1 - up);
  const half = WEAPONS.bow.length / 2 - 0.45;
  return {
    hip: [0, b.hipY - 0.3, -0.2],
    // De lado para o alvo, com o ombro esquerdo à frente
    pelvis: [0.02, -0.3 * up, 0], chest: [0.02 + breathing * 0.012, -0.35 - 0.4 * up, 0],
    head: [0.04 + nod * wave(t * 13) * 0.14, 0, up * 0.06],
    feet: [planted(b, 1, 2, 0.1), planted(b, -1, -1.8, 0.7)],
    arms: [
      handAt(b, holding(held, held.at), [0.3, 0]),
      { ...handAt(b, add(hand, [-1.2, -0.3, -1.6 * nocked]), [0.4, 0]), elbow: [1, 0.5 * nocked, -0.8] },
    ],
    weapon: held, cord: { high: onWeapon(held, [back, half]), low: onWeapon(held, [back, -half]), at: string },
    arrow: arrow ? { at: hand, turn: mul(held.turn, rotX(0.9 * (1 - nocked))) } : undefined,
    breath: breathing * 0.4, smile: b.smile + nod * 0.5, ...looking('bow', t, b.eye),
  };
};
