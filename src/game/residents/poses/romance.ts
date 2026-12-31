import { BUNK } from '../../../sim/furniture/index.ts';
import { lerp, smooth } from '../../../sim/math.ts';
import { bunkDepth, bunkHeight } from '../../../sim/residents/romance.ts';
import { CHARACTER_SCALE } from '../characters.ts';
import { ANKLE, SPINE } from './body.ts';
import { during, TAU, wave } from './curves.ts';
import { type Act, type Arm, type Foot, planted, roomy } from './pose.ts';
import type { Vec3 } from './vectors.ts';

// O casal no quarto: a conversa, o beijo e a subida na cama. Os dois fazem os mesmos gestos, cada um virado para o outro.

/** Na primeira metade fala, com as mãos; na segunda, escuta e concorda. O par faz o contrário (ver ResidentMotion). */
export const chat: Act = (t, b) => {
  const talking = during(t, 0, 0.5, 0.08);
  const listening = during(t, 0.5, 1, 0.08);
  const nod = listening * Math.max(0, wave(t * 4));
  const beat = wave(t * 6);
  const laugh = during(t, 0.36, 0.5, 0.04);
  const arm = (side: number): Arm => ({
    swing: 0.1, out: 0.16 + roomy(b), bend: 0.4, turn: 0.2, wrist: [0.1, 0],
    // Uma mão gesticula mais que a outra
    to: [side * (b.chest + 2.2), b.hipY + SPINE - 4 + beat * side * 1.6, 7 + side * beat],
    reach: talking * (side > 0 ? 0.9 : 0.6),
  });
  return {
    hip: [wave(t) * 0.5, b.hipY - 0.15, 0],
    chest: [-laugh * 0.1 + listening * 0.04, 0, wave(t) * 0.03],
    head: [nod * 0.16 - laugh * 0.12, 0, talking * wave(t * 2) * 0.1 + listening * 0.12],
    feet: [planted(b, 1, 0.8), planted(b, -1, -0.6)],
    arms: [arm(1), arm(-1)],
    gaze: [0, 0.05], smile: 1.1,
    mouthOpen: talking * (0.22 + 0.2 * Math.abs(wave(t * 5))), breath: wave(t * 2) * 0.3,
  };
};

/** Inclina-se até as bocas se encontrarem, no meio do caminho entre os dois, e se endireita. Olhos fechados. */
export const kiss: Act = (t, b) => {
  const near = smooth(t, 0.02, 0.3) * (1 - smooth(t, 0.8, 1));
  const arm = (side: number): Arm => ({
    swing: 0.1, out: 0.16 + roomy(b), bend: 0.4, wrist: [0.2, 0],
    // De mãos dadas, entre os dois
    to: [side * 5.5, b.hipY + 3.5, 11], reach: near,
  });
  // Ela ergue um pé para trás, como nos filmes antigos
  const lift = b.bust > 0 ? near * smooth(t, 0.3, 0.45) : 0;
  const raised: Foot = { ...planted(b, -1, -1.4 - lift * 7), pitch: -lift * 1.1 };
  raised.at = [raised.at[0], ANKLE + lift * 7, raised.at[2]];
  return {
    hip: [0, b.hipY - 0.2, near * 0.9],
    pelvis: [near * 0.08, 0, 0], chest: [near * 0.28, 0, 0],
    // Cada um tomba a cabeça para o seu lado: os narizes não batem
    head: [near * 0.14, 0, near * 0.2],
    feet: [planted(b, 1, 0.8), raised],
    arms: [arm(1), arm(-1)],
    eyeOpen: b.eye * (1 - near), smile: 0.7, gaze: [0, 0],
  };
};

/** Da ponta da cama até onde o quadril se senta primeiro. */
const EDGE = 21;
/** De costas para a cama, senta-se na ponta, ergue uma perna de cada vez e escorrega para dentro. De trás para a frente, desce. */
export const climb: Act = (t, b) => {
  const sitting = smooth(t, 0.06, 0.4);
  const [depth, height] = [bunkDepth(t), bunkHeight(t)];
  /** Um ponto da sala, visto por ele: o corpo inteiro já anda para o fundo e sobe com o colchão. */
  const seen = (x: number, up: number, away: number): Vec3 => [
    x, (up - height) / CHARACTER_SCALE, (depth - away) / CHARACTER_SCALE,
  ];
  const slid = smooth(t, 0.5, 1);
  const hipDepth = BUNK.standing + EDGE * sitting + (bunkDepth(1) - BUNK.standing - EDGE) * slid;
  const hip = seen(0, lerp(b.hipY * CHARACTER_SCALE, BUNK.mattress + (b.hip * 0.45 + 1.6) * CHARACTER_SCALE, sitting), hipDepth);
  const foot = (side: number, late: number): Foot => {
    const { at: [x], out } = planted(b, side);
    const up = smooth(t, 0.4 + late, 0.72 + late);
    // Passa por cima da beirada da caixa antes de ir para dentro
    const rise = BUNK.mattress * smooth(up, 0, 0.5) + Math.sin(up * Math.PI) * 9;
    return {
      at: seen(x, ANKLE * CHARACTER_SCALE + rise, lerp(BUNK.standing, bunkDepth(1) - 20.5 * CHARACTER_SCALE, up)),
      pitch: up * 1.1, out,
    };
  };
  const lifting = during(t, 0.36, 0.95, 0.1);
  const arm = (side: number): Arm => ({
    swing: 0.25, out: 0.2 + roomy(b), bend: 0.5, wrist: [0.2, 0],
    // Apoia as mãos no colchão, ao lado do corpo
    to: [side * (b.hip + 3), hip[1] - 1.5, hip[2] - 2.5], reach: during(t, 0.2, 1.4, 0.15) * 0.9,
  });
  const knee = (side: number): Vec3 => [side * 0.15, lifting * 1.2, 1];
  return {
    hip,
    pelvis: [-0.1 * lifting, 0, 0], chest: [during(t, 0.02, 0.42, 0.14) * 0.5 - lifting * 0.12, 0, Math.sin(slid * TAU) * 0.06],
    head: [0.05, 0, 0],
    feet: [foot(1, 0), foot(-1, 0.12)], knees: [knee(1), knee(-1)],
    arms: [arm(1), arm(-1)], smile: 1,
  };
};
