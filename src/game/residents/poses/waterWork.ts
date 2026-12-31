import { FOUNTAIN, FOUNTAIN_POST, STATION, WATER_POSTS } from '../../../sim/furniture/index.ts';
import { smooth } from '../../../sim/math.ts';
import { CHARACTER_SCALE, DRINK_JET, VALVE_RELEASE, VALVE_SWEEP, valvePull } from '../characters.ts';
import { NECK, SPINE } from './body.ts';
import { wave } from './curves.ts';
import { type Act, type Arm, planted, roomy } from './pose.ts';
import { add, apply, rotX, type Vec3 } from './vectors.ts';

// A sala de água: anotar na prancheta, girar o volante do registro e beber no bebedouro.

/** Anota na prancheta e, de tempos em tempos, ergue a cabeça para conferir o filtro. */
export const inspect: Act = (t, b) => {
  const look = smooth(t, 0.52, 0.62) * (1 - smooth(t, 0.9, 1));
  const writing = 1 - look;
  const at: Vec3 = [1.4, b.hipY + 7.6, 8.2 + b.belly * 0.9 + b.bust * 0.5];
  const turn = rotX(0.85);
  /** Um ponto da prancheta, na régua dela. */
  const on = (x: number, y: number, z: number): Vec3 => add(at, apply(turn, [x, y, z]));
  // A mão vai e vem na linha, e desce para a próxima
  const pen = [-0.6 + wave(t * 9) * 1.5 * writing, 2.2 - (t % 0.5) * 6 * writing] as const;
  const breathing = wave(t * 2);
  return {
    hip: [0.6, b.hipY - 0.15, 0], pelvis: [0.02, 0, 0.05],
    chest: [0.05 + breathing * 0.01, 0, -0.04],
    head: [0.34 - look * 0.5, look * 0.5, 0.03],
    feet: [planted(b, 1, -0.4), planted(b, -1, 1.3, 0.36)],
    arms: [
      // A esquerda segura por baixo; a direita escreve.
      { swing: 0.5, out: 0.25 + roomy(b), bend: 1.5, to: on(3.4, -4, 2.2), reach: 1, wrist: [0.3, 0] },
      { swing: 0.6, out: 0.3 + roomy(b), bend: 1.5, to: on(pen[0] - 2.6, pen[1] - 3, -3.4), reach: 1, wrist: [0.35, 0] },
    ],
    board: { at, turn, tip: on(...pen, -0.3 - look * 1.2) },
    gaze: [0, -0.35 + look * 0.6], breath: breathing * 0.4,
  };
};

/** O volante visto pelo Red, que o segura pela beirada mais próxima. */
const HANDWHEEL = {
  ahead: Math.abs(WATER_POSTS.valve.x) / CHARACTER_SCALE,
  height: STATION.valve.height / CHARACTER_SCALE,
  // O punho fica um pouco para fora do aro: quem o segura são os dedos
  grip: STATION.valve.radius / CHARACTER_SCALE + 1.5,
};
/** Puxa o volante para baixo com as duas mãos, solta e volta a pegar em cima. */
export const valve: Act = (t, b) => {
  const pull = valvePull(t);
  const back = smooth(t, VALVE_RELEASE, 0.98);
  const free = Math.sin(smooth(t, VALVE_RELEASE, 1) * Math.PI);
  /** Onde as mãos estão no aro: 1 em cima, 0 embaixo. */
  const high = 1 - pull + back;
  const effort = Math.sin(pull * Math.PI);
  const arm = (side: number): Arm => {
    const angle = VALVE_SWEEP * (high - 0.5) + side * 0.13;
    const reach = HANDWHEEL.grip + Math.max(0, free) * 2;
    return {
      swing: 0.8, out: 0.25 + roomy(b), bend: 1.2, reach: 1, wrist: [0.4, 0],
      to: [side * 1.7, HANDWHEEL.height + Math.sin(angle) * reach, HANDWHEEL.ahead - Math.cos(angle) * reach],
    };
  };
  return {
    // O peso do corpo ajuda a puxar
    hip: [0, b.hipY - 0.7 - (1 - high) * 1.3, -0.8 - effort * 0.6],
    pelvis: [0.05, 0, 0], chest: [0.1 + (1 - high) * 0.14, 0, 0], head: [0.08 + (1 - high) * 0.08, 0, 0],
    feet: [planted(b, 1, 3.2), planted(b, -1, -3.4, 0.4)],
    arms: [arm(1), arm(-1)],
    gaze: [0, -0.1], breath: effort * 0.5,
  };
};

/** O bebedouro visto por quem bebe, que está de lado para o vidro. */
const BASIN = {
  ahead: -FOUNTAIN_POST.x / CHARACTER_SCALE,
  rim: (FOUNTAIN.height + FOUNTAIN.tall) / CHARACTER_SCALE,
  radius: FOUNTAIN.radius / CHARACTER_SCALE,
};
/**
 * Curva-se sobre a bacia, com o bumbum para trás para não cair, aperta o botão com a mão do lado do vidro, dá alguns
 * goles e se endireita, secando a boca com as costas da outra mão.
 */
export const drink: Act = (t, b) => {
  const down = smooth(t, 0, 0.15) * (1 - smooth(t, 0.78, 0.92));
  const sip = smooth(t, 0.16, 0.22) * (1 - smooth(t, 0.7, 0.76));
  const gulp = sip * Math.sin(((t - 0.16) / 0.6) * 5 * Math.PI) ** 2;
  const press = smooth(t, 0.02, DRINK_JET.from) * (1 - smooth(t, DRINK_JET.to, 0.88));
  const wipe = smooth(t, 0.84, 0.91) * (1 - smooth(t, 0.94, 1));
  const front = 7 + b.belly * 0.3;
  return {
    hip: [0, b.hipY - 0.3 - down * 1.2, -down * 3.4],
    pelvis: [0.03 + down * 0.42, 0, 0],
    chest: [0.03 + down * 0.86, 0, 0],
    head: [0.03 + down * (0.66 + gulp * 0.05), 0, 0],
    feet: [planted(b, 1, 1.4), planted(b, -1, -2.2, 0.3)],
    arms: [
      // Apoiada na coxa e, no fim, na boca
      {
        swing: 0.1 + down * 0.5,
        out: 0.16 + roomy(b),
        bend: 0.3,
        reach: Math.max(down, wipe),
        wrist: [0.2, 0],
        to: wipe > 0 && down < 0.5 ? [1.2, b.hipY + SPINE + NECK + 2, 7.6] : [b.hip * 0.6 + 1, b.hipY - 7, front - 1],
      },
      {
        swing: 0.1 + down * 0.8,
        out: 0.16 + roomy(b),
        bend: 0.3,
        reach: press,
        wrist: [0.3, 0],
        to: [-BASIN.radius - 1.4, BASIN.rim - 0.8, BASIN.ahead - 5],
      },
    ],
    mouthOpen: sip * (0.55 - gulp * 0.3),
    eyeOpen: sip > 0.5 ? 0.35 : undefined,
    smile: 0.8,
    gaze: [0, -0.3 * down],
    breath: gulp * 0.4,
  };
};
