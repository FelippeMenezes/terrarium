import { CLOSET } from '../../../sim/furniture/index.ts';
import { smooth } from '../../../sim/math.ts';
import { CHANGE, changingDepth } from '../../../sim/residents/changing.ts';
import { knobPoint, LET_GO } from '../../mechanisms/closetVisit.ts';
import { CHARACTER_SCALE } from '../characters.ts';
import { ANKLE, SPINE } from './body.ts';
import { type Act, type Arm, type Foot, planted, roomy } from './pose.ts';
import type { Vec3 } from './vectors.ts';

// A troca de roupa: abrir o armário e saltar girando. Os tempos são os da simulação (CHANGE, em sim/residents/changing.ts).

/** Os dois passos para trás, enquanto puxa as portas: quando cada pé sai do chão e volta, e onde pisa (0 a 1 do recuo). */
const STEPS_BACK: Record<1 | -1, [from: number, to: number, reach: number][]> = {
  [-1]: [[0.4, 0.6, 0.55], [0.82, 1, 1]],
  [1]: [[0.6, 0.82, 1]],
};
/**
 * De frente para o armário: segura os dois puxadores, recua com as portas, escolhe a roupa, agacha, salta girando, com
 * os braços junto do corpo, como quem patina, e termina de braços abertos, mostrando a roupa nova. A altura do salto e o
 * giro vêm de fora (closetVisit.ts). Aqui o corpo está sempre virado para +z.
 */
export const change: Act = (t, b) => {
  const now = t * CHANGE.seconds;
  const at = (from: number, to: number) => smooth(now, from, to);
  /** Quanto já recuou, em unidades do Red. */
  const whole = (CLOSET.reach - CLOSET.clear) / CHARACTER_SCALE;
  const moved = (CLOSET.reach - changingDepth(now)) / CHARACTER_SCALE;
  const { from: off, to: landed } = CHANGE.jump;
  const crouch = at(off - 0.35, off - 0.1) * (1 - at(off - 0.1, off + 0.02));
  const flying = at(off, off + 0.1) * (1 - at(landed - 0.12, landed));
  const absorb = at(landed - 0.04, landed + 0.1) * (1 - at(landed + 0.1, landed + 0.36));
  const show = at(landed + 0.12, landed + 0.4) * (1 - at(CHANGE.seconds - 0.25, CHANGE.seconds));
  const choose = at(LET_GO.from + 0.1, LET_GO.to + 0.1) * (1 - at(off - 0.4, off - 0.2));
  const grip = at(0.02, 0.32) * (1 - at(LET_GO.from, LET_GO.to));
  const knob = knobPoint(now);
  const foot = (side: 1 | -1): Foot => {
    let [ground, lift] = [0, 0];
    for (const [from, to, reach] of STEPS_BACK[side]) {
      const part = smooth(now, from, to);
      ground += (reach - ground) * part;
      lift = Math.max(lift, Math.sin(part * Math.PI));
    }
    const stand = planted(b, side, moved - ground * whole, 0.24);
    // No ar, uma perna dobra mais que a outra, com as pontas para baixo
    const tuck = flying * (side > 0 ? 5.5 : 1.4);
    return {
      at: [stand.at[0] * (1 - flying * 0.45), ANKLE + lift * 1.7 + tuck, stand.at[2] - tuck * 0.55],
      pitch: -lift * 0.25 - flying * 0.75, out: stand.out,
    };
  };
  const arm = (side: 1 | -1): Arm => {
    const hold: Vec3 = [
      (side * knob.x) / CHARACTER_SCALE,
      CLOSET.knob.height / CHARACTER_SCALE - 0.6,
      (knob.depth - changingDepth(now)) / CHARACTER_SCALE - 2.2,
    ];
    // Cruzados no peito durante o giro; um dedo no queixo ao escolher
    const front = 7.6 + b.belly * 0.4 + b.bust * 0.6;
    const cross: Vec3 = [side * -2.2, b.hipY + SPINE - 1.5 + side * 1.2, front + side * 0.8];
    const chin: Vec3 = side > 0 ? [-1.6, b.hipY + 6.6, front] : [-1.2, b.hipY + SPINE + 5.2, front + 1];
    const reach = Math.max(grip, choose, flying);
    const to = flying > 0 ? cross : grip > choose ? hold : chin;
    return {
      swing: 0.05 + crouch * -0.9 + absorb * 0.5 + show * 0.35,
      out: 0.16 + roomy(b) + absorb * 0.5 + show * (side > 0 ? 2.1 : 1.75),
      bend: 0.3 + crouch * 0.4 + show * 0.1,
      to,
      reach,
      wrist: [0.2 - show * 0.3, 0],
    };
  };
  const down = crouch * 6.4 + absorb * 5;
  const glance = choose * Math.sin((now - LET_GO.to) * 7) * 0.4;
  return {
    hip: [0, b.hipY - 0.2 - grip * 0.8 - down, -down * 0.45 - grip * 0.8],
    pelvis: [0.02 + down * 0.05, 0, 0],
    chest: [0.03 + grip * 0.08 + down * 0.07 - show * 0.1 - choose * 0.05, 0, 0],
    head: [-choose * 0.22 - down * 0.05 - show * 0.08, glance, show * 0.1],
    feet: [foot(1), foot(-1)], arms: [arm(1), arm(-1)],
    smile: 0.8 + show * 0.6, mouthOpen: Math.max(flying * 0.45, show * 0.7), gaze: [glance, choose * 0.4], breath: show * 0.4,
  };
};
