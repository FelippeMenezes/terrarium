// Modela os Reds em public/models: residents.bin (corpos, cabeças, cabelos, mãos, pés e comida) e um
// arquivo por calçado, em shoes/. Tudo com esqueleto e em duas qualidades. As outras roupas são
// imagens: ver bake-skins.mjs. Roda só no Node, sem navegador.
// Uso: npm run bake:models                      (tudo)
//      npm run bake:models -- residents         (só os corpos e as cabeças)
//      npm run bake:models -- sneakers flats    (só estes calçados)
import { mkdir, writeFile } from 'node:fs/promises';
import { CHARACTER_SCALE } from '../../src/game/residents/characters.ts';
import { GARMENTS } from '../../src/game/residents/garments.ts';
import { MATERIALS as M, POSITION_SCALE, VERTEX_BYTES } from '../../src/game/residents/modelFormat.ts';
import { FACES, FIGURES, footSize, HAIRS, HAMMER, HAMMER_HEAD, HEAD_SCALE, PAN_GRIP, SPATULA, SPINE, TOE_JOINT, unit, WEAPON_IN } from '../../src/game/residents/poses/index.ts';
import { ARM_REST, boneIndex, restJoints } from '../../src/game/residents/skeleton.ts';
import { CUFF, HEMS, LIMB, LOOSE_MAX, REGIONS, skinPoint } from '../../src/game/residents/skinLayout.ts';
import { boundsOf, WEAPON_SHAPES } from '../../src/game/residents/weaponShapes.ts';
import { FOOD_IDS, FOOD_SIZE } from '../../src/sim/residents/food.ts';
import { KITCHEN } from '../../src/sim/furniture/index.ts';
import { CM } from '../../src/sim/aquarium/map.ts';
import { CLOTHES_IDS, GENDERS, WARDROBE } from '../../src/sim/residents/wardrobe.ts';
import { ball, blend, box, carve, clamp, lock, mix, openness, ring, sculpt, slope, stick } from './sculpt.mjs';

const output = new URL('../../public/models/', import.meta.url);
/** As duas qualidades: de perto e de longe. */
const LEVELS = ['', '-low'];
/** Triângulos do modelo de longe, em relação ao de perto. */
const LOW = 0.2;
const both = (triangles) => [triangles, Math.round(triangles * LOW)];
const smooth = (from, to, v) => { const k = clamp((v - from) / (to - from)); return k * k * (3 - 2 * k); };
const plus = (a, b) => a.map((v, i) => v + b[i]);
const between = (a, b, t) => a.map((v, i) => mix(v, b[i], t));

// ---------- Corpo, em anéis ----------

/** Anéis de um membro: os espaçados e, perto de cada barra, um grupo que desenha a dobra. */
function stops(plain, hems, length, far) {
  const fold = far ? [-0.2, 0.5, CUFF.height] : [-0.35, -0.02, 0.12, 0.45, 1, CUFF.height - 0.45, CUFF.height, CUFF.height + 0.35];
  const all = [...plain, ...hems.flatMap((hem) => fold.map((up) => hem - up / length))].sort((a, b) => a - b);
  return all.filter((v, i) => i === 0 || v - all[i - 1] > 0.02 / length);
}

/**
 * Tubo liso: anéis de `sides` pontos. `place(t, turn)` devolve o ponto; `info(t)`, ossos e folga.
 * A frente e as costas são pedaços diferentes da skin: na lateral, o vértice existe duas vezes.
 */
function tube(sides, list, region, place, info, shade, soften = (p, n) => n) {
  const points = list.map((t) => Array.from({ length: sides }, (_, i) => place(t, (i / sides) * Math.PI * 2)));
  const normals = points.map((row, r) => row.map((_, i) => {
    const across = plus(row[(i + 1) % sides], row[(i + sides - 1) % sides].map((v) => -v));
    const along = plus(points[Math.min(list.length - 1, r + 1)][i], points[Math.max(0, r - 1)][i].map((v) => -v));
    const n = unit([across[1] * along[2] - across[2] * along[1], across[2] * along[0] - across[0] * along[2], across[0] * along[1] - across[1] * along[0]]);
    const middle = row.reduce((sum, p) => plus(sum, p.map((v) => v / sides)), [0, 0, 0]);
    const outward = plus(row[i], middle.map((v) => -v));
    return soften(row[i], n[0] * outward[0] + n[1] * outward[1] + n[2] * outward[2] < 0 ? n.map((v) => -v) : n);
  }));
  const [vertices, indices, ids] = [[], [], new Map()];
  const vertex = (r, i, back) => {
    const key = `${r} ${i % sides} ${back}`;
    if (!ids.has(key)) {
      ids.set(key, vertices.length);
      const turn = ((i % sides) / sides) * Math.PI * 2;
      const around = Math.asin(clamp(Math.cos(turn), -1, 1)) / (Math.PI / 2);
      const [p, normal] = [points[r][i % sides], normals[r][i % sides]];
      vertices.push({ p, normal, material: M.SKIN, region, uv: skinPoint(region, back, around, list[r]), light: openness(shade, p, normal, 1.3), ...info(list[r], p) });
    }
    return ids.get(key);
  };
  for (let r = 0; r + 1 < list.length; r++) for (let i = 0; i < sides; i++) {
    // Os pontos vão de um lado, pela frente, até o outro, e voltam por trás.
    const back = i >= sides / 2;
    const corners = [vertex(r, i, back), vertex(r, i + 1, back), vertex(r + 1, i + 1, back), vertex(r + 1, i, back)];
    const [a, b, c] = corners.map((v) => vertices[v].p);
    const n = normals[r][i];
    const [u, w] = [plus(b, a.map((v) => -v)), plus(c, a.map((v) => -v))];
    const facing = (u[1] * w[2] - u[2] * w[1]) * n[0] + (u[2] * w[0] - u[0] * w[2]) * n[1] + (u[0] * w[1] - u[1] * w[0]) * n[2];
    const [p, q, s, t] = facing > 0 ? corners : [...corners].reverse();
    indices.push(p, q, s, p, s, t);
  }
  return { vertices, indices };
}

/** Meia largura, frente e costas do tronco, por altura a partir do quadril. */
function trunkProfile(b) {
  const chest = SPINE;
  return [
    [-4.4, b.hip * 0.2, b.hip * 0.2, b.hip * 0.25], [-3.9, b.hip * 0.62, b.hip * 0.48, b.hip * 0.54],
    [-2.6, b.hip * 0.93, b.hip * 0.66, b.hip * 0.76], [-0.6, b.hip, b.hip * 0.7 + b.belly * 0.3, b.hip * 0.8],
    [2.2, b.hip * 0.95, b.hip * 0.7 + b.belly * 0.8, b.hip * 0.68], [5.6, b.waist, b.waist * 0.74 + b.belly, b.waist * 0.64],
    [9, mix(b.waist, b.chest, 0.68), b.chest * 0.7 + b.belly * 0.55 + b.bust * 0.4, b.chest * 0.66],
    [chest - 1, b.chest * 0.98, b.chest * 0.72 + b.belly * 0.2 + b.bust * 0.55, b.chest * 0.71],
    // Do peito para cima, os ombros descem do pescoço em rampa: é o trapézio.
    [chest + 1.4, b.chest * 0.97, b.chest * 0.64 + b.bust * 0.2, b.chest * 0.67], [chest + 2.9, b.chest * 0.84, b.chest * 0.54, b.chest * 0.58],
    [chest + 4, b.chest * 0.62, b.chest * 0.43, b.chest * 0.47], [chest + 4.9, mix(b.neck, b.chest, 0.24), mix(b.neck, b.chest, 0.07), mix(b.neck, b.chest, 0.1)],
    [chest + 5.6, b.neck * 1.06, b.neck * 1.04, b.neck * 1.05],
  ];
}

// ---------- Relevo dos músculos ----------
// Suave, de brinquedo: dá forma à roupa por cima, e é onde uma armadura vai se apoiar. Cada relevo é
// um monte de borda macia, de centro e tamanho dados.

const mound = (v, middle, width) => Math.exp(-(((v - middle) / width) ** 2));

/** Quanto o tronco salta neste ponto. `u`: de um lado (-1) ao outro (1); `y`: altura acima do quadril. */
function trunkRelief(b, u, y, front) {
  const x = Math.abs(u);
  if (front) {
    const plate = b.bust ? 0 : (0.35 + b.tone * 0.75) * mound(x, 0.42, 0.34) * mound(y, SPINE - 0.7, y < SPINE - 0.7 ? 1.7 : 2.8);
    const bust = b.bust * 1.05 * mound(x, 0.44, 0.34) * mound(y, SPINE - 1.8, y < SPINE - 1.8 ? 1.9 : 2.7);
    // O vinco do meio, do peito à barriga, e a borda das costelas
    const middle = b.tone * 0.42 * mound(x, 0, 0.13) * smooth(2.5, 5, y) * smooth(SPINE + 2.4, SPINE, y);
    const ribs = b.tone * 0.22 * mound(x, 0.55, 0.3) * mound(y, 8.2, 1.1);
    return plate + bust + ribs - middle;
  }
  const blades = (0.15 + b.tone * 0.6) * mound(x, 0.5, 0.24) * mound(y, SPINE - 0.4, 2.8);
  const seat = b.hip * 0.13 * mound(x, 0.46, 0.34) * mound(y, -1.9, 2.2);
  const groove = (0.22 + b.tone * 0.5) * mound(x, 0, 0.15) * smooth(SPINE + 2.5, SPINE, y) * smooth(-4, -2.4, y);
  return blades + seat - groove;
}
/**
 * Sombra dos vincos do relevo, gravada na luz do vértice: onde o ponto está mais fundo que os vizinhos,
 * chega menos luz. É o que faz um peito ou uma coluna se lerem de longe, mesmo embaixo da roupa.
 */
function creases(relief, u, y) {
  const around = [[-0.2, 0], [0.2, 0], [0, -1.3], [0, 1.3]].reduce((sum, [du, dy]) => sum + relief(u + du, y + dy) / 4, 0);
  return clamp(1 - (around - relief(u, y)) * 0.85, 0.75, 1.06);
}
/** `c`: 1 no lado de fora, -1 no de dentro; `s`: 1 na frente, -1 atrás. Em partes da grossura do membro. */
function armRelief(tone, t, c, s) {
  const [out, front, back] = [Math.max(0, 0.35 + 0.65 * c), Math.max(0, s), Math.max(0, -s)];
  return (0.12 + 0.16 * tone) * out * mound(t, 0.1, 0.1)
    + (0.05 + 0.16 * tone) * front * mound(t, 0.29, 0.1) + (0.04 + 0.13 * tone) * back * mound(t, 0.25, 0.12)
    + 0.11 * back * mound(t, 0.495, 0.05) + (0.05 + 0.13 * tone) * (0.5 + 0.5 * Math.max(c, s)) * mound(t, 0.62, 0.08);
}
function legRelief(tone, t, c, s) {
  const [front, back] = [Math.max(0, s), Math.max(0, -s)];
  return (0.04 + 0.1 * tone) * front * mound(t, 0.24, 0.14) + (0.03 + 0.07 * tone) * back * mound(t, 0.24, 0.14)
    + 0.15 * front ** 2 * mound(t, 0.495, 0.045) - 0.06 * back * mound(t, 0.5, 0.05)
    + (0.17 + 0.13 * tone) * back * mound(t, 0.66, 0.1) + 0.12 * c * c * mound(t, 0.98, 0.025);
}

/** Valor suave (Catmull-Rom) de um perfil na altura `y`. */
function profileAt(profile, y) {
  const i = clamp(profile.findIndex(([top]) => top >= y) - 1, 0, profile.length - 2);
  const [a, b] = [profile[i], profile[i + 1]];
  const [before, after] = [profile[Math.max(0, i - 1)], profile[Math.min(profile.length - 1, i + 2)]];
  const t = clamp((y - a[0]) / (b[0] - a[0]));
  return [1, 2, 3].map((k) => {
    const [m0, m1] = [(b[k] - before[k]) / (b[0] - before[0]), (after[k] - a[k]) / (after[0] - a[0])].map((m) => m * (b[0] - a[0]));
    const [t2, t3] = [t * t, t * t * t];
    return (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * b[k] + (t3 - t2) * m1;
  });
}

/** Tronco, braços, pernas e cabeça como formas, para a luz nas dobras e as emendas. */
function bodyShapes(b, j, profile) {
  const hip = j[0][1];
  const flip = (p) => [Math.abs(p[0]), p[1], p[2]];
  const trunk = (p) => {
    const y = p[1] - hip;
    const [half, front, back] = profileAt(profile, clamp(y, -4.4, SPINE + 5.6));
    const deep = p[2] > 0 ? front : back;
    return Math.max((Math.hypot(p[0] / half, p[2] / deep) - 1) * Math.min(half, deep), y - SPINE - 6, -y - 4.4);
  };
  const arm = (p) => stick(flip(p), j[3], j[5], b.arm, b.arm * 0.7);
  const leg = (p) => Math.min(stick(flip(p), j[9], j[10], b.leg, b.leg * 0.8), stick(flip(p), j[10], j[11], b.leg * 0.8, b.leg * 0.55));
  const head = (p) => ball(p, [0, j[2][1] + 6.1, 0.6], [4.8, 5.2, 5]);
  return { trunk, arm, leg, all: (p) => Math.min(trunk(p), arm(p), leg(p), head(p)) };
}

/**
 * Emenda macia entre duas peças: onde uma entra na outra, os pontos das duas saem até a mesma curva,
 * e as normais concordam. Sem isso, o braço parece um tubo encostado no tronco. `reach`: a que
 * distância da outra peça a curva começa.
 */
function seam(own, other, reach) {
  const near = (p) => Math.max(0, reach - Math.abs(other(p))) / reach;
  const both = (p) => unit(plus(slope(own, p, 0.3), slope(other, p, 0.3)));
  return {
    fill: (p) => { const k = near(p); return k ? plus(p, both(p).map((v) => v * k * k * reach * 0.25)) : p; },
    soften: (p, n) => { const k = near(p); return k ? unit(between(n, both(p), k * 0.8)) : n; },
  };
}

/** Ossos do tronco: bacia, cintura e peito, e a clavícula na ponta do ombro. */
function trunkBones(b, y, p) {
  if (y > SPINE + 5.2) return { a: boneIndex('neck'), b: boneIndex('chest'), weight: 0.5 };
  const [low, high] = [SPINE * 0.45, SPINE * 0.9];
  if (y < low) return { a: boneIndex('spine'), b: boneIndex('hip'), weight: smooth(0, low, y) };
  if (y < high) return { a: boneIndex('chest'), b: boneIndex('spine'), weight: smooth(low, high, y) };
  const tip = smooth(0.25, 0.95, Math.abs(p[0]) / b.chest) * smooth(high, SPINE + 1.5, y) * smooth(SPINE + 5.2, SPINE + 4, y);
  return { a: boneIndex(p[0] > 0 ? 'collarL' : 'collarR'), b: boneIndex('chest'), weight: tip };
}

/** Osso de um membro em cada ponto, passando pelo da junta. `steps`: [onde começa, onde acaba, osso]. */
const chain = (steps, side) => (t) => {
  const i = steps.findLastIndex(([from]) => t >= from);
  if (i <= 0) return { a: boneIndex(steps[0][2] + side), b: boneIndex(steps[0][2] + side), weight: 1 };
  const [from, to, bone] = steps[i];
  return { a: boneIndex(bone + side), b: boneIndex(steps[i - 1][2] + side), weight: smooth(from, to, t) };
};
const ARM_BONES = [[-1, -1, 'collar'], [-0.13, 0.1, 'upperArm'], [0.4, 0.5, 'elbow'], [0.5, 0.6, 'forearm'], [0.94, 1.05, 'hand']];
const LEG_BONES = [[-1, -1, 'thigh'], [0.4, 0.5, 'knee'], [0.5, 0.6, 'shin']];

function body(b, far) {
  const j = restJoints(b);
  const profile = trunkProfile(b);
  const shapes = bodyShapes(b, j, profile);
  const shade = shapes.all;
  const [shoulder, groin] = [seam(shapes.trunk, shapes.arm, 3), seam(shapes.trunk, shapes.leg, 2)];
  const hip = j[0][1];
  const widest = Math.max(b.hip, b.waist, b.chest);

  // Tronco. `t` é a altura a partir do quadril.
  const heights = far
    ? stops([-4.4, -2.6, 2.2, 5.6, 9, 12, 14.5, 16, 17, 18.1], HEMS.torso, -1, true)
    : stops([-4.4, -4, -3.3, -2.5, 3.6, 4.8, 6.2, 7.6, 8.8, 9.8, 10.8, 11.8, 12.8, 13.8, 14.7, 15.5, 16.2, 16.9, 17.5, 18.1], HEMS.torso, -1, false)
      .filter((y) => y < 3.4 || y > 3.5);
  const trunk = tube(far ? 10 : 24, heights, 'torso', (y, turn) => {
    const [half, front, back] = profileAt(profile, y);
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    // Um pouco quadrado: nem caixa, nem cilindro.
    const r = 1 / (Math.abs(c) ** 2.5 + Math.abs(s) ** 2.5) ** 0.4;
    const deep = (s > 0 ? front : back) + trunkRelief(b, c * r, y, s > 0) * Math.min(1, Math.abs(s) * 2.5);
    return groin.fill(shoulder.fill([c * r * half, hip + y, s * r * deep]));
  }, (y, p) => ({
    ...trunkBones(b, y, p),
    // O pano largo cai reto do ponto mais largo.
    loose: y > SPINE + 5 ? 0 : 0.7 + (widest - profileAt(profile, y)[0]) * 0.7 * smooth(SPINE + 2, SPINE - 3, y),
  }), shade, (p, n) => groin.soften(p, shoulder.soften(p, n)));
  // Conforme o pescoço sai da gola, a imagem deve encolher com ele.
  trunk.vertices.forEach((v) => {
    const y = v.p[1] - hip;
    if (y > SPINE) v.uv = skinPoint('torso', v.uv[0] > skinPoint('torso', true, -1, 0)[0] - 0.004 && v.normal[2] < 0.35 && v.p[2] <= 0.01, Math.asin(clamp(v.p[0] / b.chest, -1, 1)) / (Math.PI / 2), y);
  });
  trunk.vertices.forEach((v) => {
    const y = v.p[1] - hip;
    v.light = clamp(v.light * creases((u, h) => trunkRelief(b, u, h, v.p[2] > 0), v.p[0] / profileAt(profile, clamp(y, -4.4, SPINE + 5.6))[0], y));
  });
  const neckRest = j[2][1];
  const neck = tube(far ? 8 : 14, [0, 0.5, 2, 4, 5.4], 'torso', (up, turn) => (
    [Math.cos(turn) * b.neck, neckRest - 0.3 + up, Math.sin(turn) * b.neck + up * 0.06]
  ), (up) => ({ a: boneIndex('neck'), b: boneIndex('chest'), weight: smooth(-0.5, 1.5, up), region: undefined, loose: 0 }), shade);

  /** Braço ou perna esquerda, e o espelho. */
  const limb = (region, joints, list, radius, bones, loose, joint) => [1, -1].map((flip) => {
    const [from, middle, to] = joints;
    const along = unit(plus(to, from.map((v) => -v)));
    const out = [-along[1], along[0], 0];
    return tube(far ? 8 : 14, list, region, (t, turn) => {
      const center = t < 0.5 ? between(from, middle, t * 2) : between(middle, to, t * 2 - 1);
      const [c, s] = [Math.cos(turn), Math.sin(turn)];
      const [side, deep] = radius(t, c, s);
      const p = joint.fill(center.map((v, k) => v + out[k] * c * side + (k === 2 ? s * deep : 0)));
      return [p[0] * flip, p[1], p[2]];
    }, (t) => ({ ...chain(bones, flip > 0 ? 'L' : 'R')(t), loose: loose(t) }), shade, joint.soften);
  });

  // Braços: ombro redondo, antebraço que afina e punho achatado, da largura da mão. O último anel fecha
  // o tubo dentro dela: a mão pode dobrar sem abrir um buraco.
  const armSize = [[-0.1, 0.05], [-0.09, 0.45], [-0.055, 0.82], [0, 1], [0.12, 1.02], [0.32, 0.98], [0.46, 0.88], [0.52, 0.86], [0.62, 0.96], [0.78, 0.84], [0.94, 0.66], [1.02, 0.62], [1.07, 0.3]];
  const sizeAt = (list, t) => { const i = clamp(list.findIndex(([at]) => at >= t), 1, list.length - 1); return mix(list[i - 1][1], list[i][1], smooth(list[i - 1][0], list[i][0], t)); };
  const arms = limb('arm', j.slice(3, 6),
    stops(far ? [-0.1, -0.05, 0.06, 0.62, 0.8, 0.98, 1.07] : [-0.1, -0.09, -0.065, -0.03, 0.02, 0.07, 0.13, 0.2, 0.28, 0.41, 0.455, 0.54, 0.58, 0.64, 0.72, 0.82, 0.91, 0.97, 1.02, 1.07], HEMS.arm, LIMB.arm, far),
    (t, c, s) => {
      const r = (sizeAt(armSize, t) + armRelief(b.tone, t, c, s)) * b.arm;
      const flat = smooth(0.78, 0.96, t);
      return [r * mix(1, 0.86, flat), r * mix(1.02, 1.14, flat)];
    },
    ARM_BONES, (t) => 0.55 * smooth(-0.1, 0.05, t) + Math.max(0, t) * 1.5, seam(shapes.arm, shapes.trunk, 3));
  // Pernas: coxa cheia, joelho marcado, panturrilha para trás e tornozelo fino.
  const legSize = [[-0.1, 0.8], [0.02, 1.08], [0.2, 1.03], [0.42, 0.82], [0.5, 0.79], [0.58, 0.75], [0.7, 0.74], [0.86, 0.6], [0.96, 0.53], [1.06, 0.55]];
  const legs = limb('leg', j.slice(9, 12),
    stops(far ? [-0.1, 0.05, 0.2, 0.6, 0.7, 1.05] : [-0.1, -0.04, 0.03, 0.1, 0.18, 0.26, 0.34, 0.5, 0.54, 0.58, 0.64, 0.7, 0.76, 0.88, 0.94, 0.98, 1.05], HEMS.leg, LIMB.leg, far),
    (t, c, s) => { const r = (sizeAt(legSize, t) + legRelief(b.tone, t, c, s)) * b.leg; return [r, r]; },
    // A calça cai reta: afasta-se da canela, que é mais fina que a coxa.
    LEG_BONES, (t) => 0.7 + (1.08 - sizeAt(legSize, Math.max(0.02, t))) * b.leg * 1.5, seam(shapes.leg, shapes.trunk, 2));
  return [trunk, neck, ...arms, ...legs];
}

/** Aplica o mesmo a todos os vértices de uma peça esculpida, e a leva para o lugar. */
const dressed = (mesh, extra, move = (p) => p, turnNormal = (n) => n) => ({
  indices: mesh.indices,
  vertices: mesh.vertices.map(({ p, normal, light }) => ({ p: move(p), normal: turnNormal(normal), light, ...extra })),
});
/** Espelho para o outro lado do corpo. */
const mirrored = (mesh, extra) => ({
  indices: mesh.indices.flatMap((_, i, list) => (i % 3 ? [] : [list[i], list[i + 2], list[i + 1]])),
  vertices: mesh.vertices.map((v) => ({ ...v, p: [-v.p[0], v.p[1], v.p[2]], normal: [-v.normal[0], v.normal[1], v.normal[2]], ...extra })),
});
const solid = (bone, material) => ({ a: boneIndex(bone), b: boneIndex(bone), weight: 1, material });

// ---------- Mãos ----------

/**
 * Mão grande e macia, meio fechada. Régua própria: x = para fora do braço (a palma olha para -x),
 * y = do punho para os dedos, z = frente.
 */
function handShape(p) {
  let d = ball(p, [0, 1.9, 0], [1.05, 2.1, 1.75]);
  d = blend(d, box(p, [0, 2.3, 0.05], [0.8, 1.2, 1.65], 0.7), 0.8);
  d = blend(d, stick(p, [0, -0.9, 0], [0, 1.2, 0], 0.85, 1.25), 0.9);
  // Quatro dedos, curvados para a palma. O sulco entre eles vem da emenda curta.
  let fingers = 1e3;
  [-1.2, -0.42, 0.38, 1.15].forEach((z, i) => {
    const long = [0.86, 1, 1.04, 0.94][i];
    const [knuckle, middle, tip] = [[0.2, 3.1, z], [-0.05, 3.1 + 1.35 * long, z * 1.04], [-1.05, 3.1 + 2.05 * long, z * 0.98]];
    fingers = Math.min(fingers, blend(stick(p, knuckle, middle, 0.56, 0.52), stick(p, middle, tip, 0.52, 0.47), 0.15));
  });
  d = blend(d, fingers, 0.45);
  const thumb = blend(stick(p, [-0.3, 1, 1.2], [-0.75, 2.2, 2.15], 0.72, 0.6), stick(p, [-0.75, 2.2, 2.15], [-1.15, 3.4, 2.05], 0.6, 0.5), 0.2);
  return blend(d, thumb, 0.5);
}

function hands(b, level) {
  const wrist = restJoints(b)[5];
  const size = 0.8 + b.arm * 0.13;
  const out = [-ARM_REST[1], ARM_REST[0], 0];
  const spread = ([x, y, z]) => [0, 1, 2].map((i) => out[i] * x + ARM_REST[i] * y + (i === 2 ? z : 0));
  const left = dressed(sculpted('hand')[level], solid('handL', M.SKIN), (p) => plus(wrist, spread(p.map((v) => v * size))), spread);
  return [left, mirrored(left, solid('handR', M.SKIN))].map((mesh) => fixWinding(mesh));
}

/** Trocar os eixos pode virar os triângulos do avesso: aqui eles voltam a olhar para fora. */
function fixWinding(mesh) {
  const { vertices, indices } = mesh;
  const fixed = [...indices];
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [indices[i], indices[i + 1], indices[i + 2]].map((v) => vertices[v]);
    const [u, w] = [plus(b.p, a.p.map((v) => -v)), plus(c.p, a.p.map((v) => -v))];
    const n = [0, 1, 2].map((k) => a.normal[k] + b.normal[k] + c.normal[k]);
    if ((u[1] * w[2] - u[2] * w[1]) * n[0] + (u[2] * w[0] - u[0] * w[2]) * n[1] + (u[0] * w[1] - u[1] * w[0]) * n[2] < 0) {
      [fixed[i + 1], fixed[i + 2]] = [indices[i + 2], indices[i + 1]];
    }
  }
  return { vertices, indices: fixed };
}

// ---------- Pés e calçados ----------
// Régua própria: x = para fora, y = altura, z = frente, com o tornozelo em x = z = 0.

/** Contorno da sola, visto de cima: calcanhar redondo e a frente larga. */
const plan = ([x, , z], grow) => {
  const curve = 0.25 * smooth(-1, 5, z);
  return blend(Math.hypot(x, z + 1) - 1.75 - grow, Math.hypot(x - curve, (z - 4) * 0.82) - 2.35 - grow, 5);
};
const slab = (p, low, high, grow, round) => {
  const [side, up] = [plan(p, grow) + round, Math.abs(p[1] - (low + high) / 2) - (high - low) / 2 + round];
  return Math.hypot(Math.max(side, 0), Math.max(up, 0)) + Math.min(Math.max(side, up), 0) - round;
};
const footShape = (p, lift = 0) => {
  const q = [p[0], p[1] - lift, p[2]];
  let d = ball(q, [0.1, 1.2, 2.2], [1.85, 1.35, 3.6]);
  d = blend(d, ball(q, [0, 1.3, -1], [1.5, 1.4, 1.6]), 1.2);
  d = blend(d, stick(q, [0, 1.7, -0.4], [0, 4, 0], 1.5, 0.85), 1.6);
  [[-1.15, 5.3, 0.78], [-0.1, 5.6, 0.62], [0.75, 5.3, 0.58], [1.45, 4.8, 0.52]].forEach(([x, z, r]) => {
    d = blend(d, ball(q, [x, r + 0.1, z], [r, r, r * 1.15]), 0.35);
  });
  return Math.max(d, -q[1]);
};
/** Tênis de cano alto: bico redondo e fofo, língua e colarinho acolchoado. */
const bootShape = (p) => {
  let d = ball(p, [0.2, 1.9, 3.9], [2.7, 2.35, 2.95]);
  d = blend(d, ball(p, [0, 2, -0.7], [2.2, 2.3, 2.4]), 1.6);
  d = blend(d, stick(p, [0, 2.4, 0.4], [0.1, 2.9, 2.6], 1.9, 1.7), 1.2);
  d = blend(d, stick(p, [0, 2.6, -0.5], [0, 5.3, -0.15], 2.05, 1.95), 1);
  // Costura da biqueira
  d = carve(d, Math.abs(p[2] - 3.9 + p[0] * p[0] * 0.13) - 0.03, 0.22);
  d = Math.max(d, 0.75 - p[1], p[1] - 5.6);
  d = Math.min(d, ring(p, [0, 5.4, -0.15], [2, 2], 0.65));
  return blend(d, box(p, [0, 5.2, 1.75], [1, 1.1, 0.45], 0.4), 0.3);
};
/** Lugar da frente da bota nesta altura: é onde o cadarço encosta. */
function onBoot(x, y) {
  let z = 8;
  while (z > 0 && bootShape([x, y, z]) > 0) z -= 0.05;
  return [x, y, z + 0.12];
}
/** Cadarço grosso: quatro voltas e um laço. */
const laceShape = (() => {
  const pieces = [];
  const add = (path, radius) => path.slice(1).forEach((to, i) => pieces.push([path[i], to, radius]));
  [[4.55, 1.15], [4, 1.3], [3.5, 1.4], [3.05, 1.45]].forEach(([y, half], row) => {
    const tilt = row % 2 ? 0.14 : -0.14;
    add([-1, -0.5, 0, 0.5, 1].map((t) => onBoot(t * half, y - 0.35 * t * t + t * tilt)), 0.31);
  });
  const knot = onBoot(0, 4.75);
  for (const s of [-1, 1]) {
    add([knot, [s * 1.1, 5.35, knot[2] + 0.4], [s * 1.75, 4.9, knot[2] + 0.25], [s * 0.9, 4.65, knot[2] + 0.25], knot], 0.26);
    add([knot, [s * 0.7, 4.1, knot[2] + 0.7], [s * 1, 3.4, knot[2] + 1.1]], 0.24);
  }
  return (p) => pieces.reduce((d, [from, to, radius]) => Math.min(d, stick(p, from, to, radius)), 1e3);
})();
const flatShape = (p) => {
  const inflated = footShape(p, 0.35) - 0.28;
  // A boca da sapatilha: aberta em cima do pé, fechada na ponta.
  const top = p[1] - 1.75 - smooth(3, 4.4, p[2]) * 2 - smooth(-1.2, -2.6, p[2]) * 0.8;
  const d = Math.max(inflated, top, 0.3 - p[1]);
  const bow = Math.min(...[-1, 1].map((s) => ball(p, [0.1 + s * 0.6, 2.35, 4.2], [0.6, 0.42, 0.34])), ball(p, [0.1, 2.35, 4.35], [0.3, 0.3, 0.3]));
  return Math.min(d, bow);
};
const strapShape = (p) => Math.min(...[-1, 1].map((s) => blend(
  stick(p, [s * 2.05, 1.1, 0.8], [s * 1.5, 2.6, 2.6], 0.4, 0.42), stick(p, [s * 1.5, 2.6, 2.6], [-0.35, 2.35, 4.5], 0.42, 0.36), 0.2,
)));

const FOOT_BOX = { min: [-3.6, -0.6, -4.2], max: [3.8, 7, 8], cell: 0.17 };
/** Peças de cada calçado: material, forma e triângulos. */
const SHOES = {
  barefoot: [[M.SKIN, (p) => footShape(p), 420]],
  sneaker: [[M.CLOTH, bootShape, 520], [M.SOLE, (p) => Math.min(slab(p, 0, 1.35, 0.22, 0.45), laceShape(p)), 900]],
  flat: [[M.SKIN, (p) => footShape(p, 0.35), 320], [M.CLOTH, flatShape, 420], [M.SOLE, (p) => slab(p, 0, 0.45, -0.12, 0.18), 100]],
  flipFlop: [[M.SKIN, (p) => footShape(p, 0.7), 420], [M.CLOTH, strapShape, 220], [M.SOLE, (p) => slab(p, 0, 0.85, 0.1, 0.3), 140]],
};

/** Uma forma é esculpida uma vez só, e serve a todos os corpos em tamanhos diferentes. */
const cache = new Map();
function sculpted(name) {
  if (!cache.has(name)) {
    if (name === 'hand') cache.set(name, sculpt(handShape, { min: [-2.6, -2.2, -2.8], max: [2, 6.4, 3.6], cell: 0.14 }, both(620)));
    else {
      const layers = SHOES[name];
      const whole = (p) => Math.min(...layers.map(([, shape]) => shape(p)));
      cache.set(name, layers.map(([material, shape, triangles]) => [material, sculpt(shape, FOOT_BOX, both(triangles), whole)]));
    }
  }
  return cache.get(name);
}

function feet(b, model, level) {
  const [x] = restJoints(b)[11];
  const size = footSize(b);
  return sculpted(model).flatMap(([material, meshes]) => {
    const left = dressed(meshes[level], solid('footL', material), ([px, py, pz]) => [x + px * size, py * mix(1, size, 0.6), pz * size]);
    // Os dedos dobram: do meio da sola para a frente, o ponto passa do osso do pé para o dos dedos.
    const bent = (mesh, side) => ({ ...mesh, vertices: mesh.vertices.map((v) => ({
      ...v, a: boneIndex(`toes${side}`), b: boneIndex(`foot${side}`), weight: smooth(TOE_JOINT[2] - 0.9, TOE_JOINT[2] + 0.9, v.p[2] / size),
    })) });
    return [bent(left, 'L'), bent(mirrored(left, solid('footR', material)), 'R')];
  });
}

// ---------- Cabeça e cabelo ----------
// Régua do rosto (HEAD_SCALE). Olhos, sobrancelhas, boca e cílios são pintados no shader.

function headShape({ jaw }, male) {
  const wide = 7.5 + jaw * 0.6 + (male ? 0.5 : -0.2);
  return (p) => {
    const s = [Math.abs(p[0]), p[1], p[2]];
    let d = ball(p, [0, 1.8, -0.6], [9.2, 9, 9.2]);
    // Maxilar e bochechas fofas; queixo pequeno e redondo
    d = blend(d, ball(p, [0, -4, 1.2], [wide, 6, 7.4]), 4);
    d = blend(d, ball(s, [4.2, -3.9, 4.6], [3.2, 2.9, 3.3]), 2.6);
    d = blend(d, ball(p, [0, -8.1, 4.6], [2.8 + jaw * 0.5, 1.9, 2.6]), 2.4);
    // Nariz de botão, e o rosto que recua de leve na altura dos olhos
    d = carve(d, ball(s, [3.9, 0.8, 11.4], [2.8, 2.6, 2.6]), 1.6);
    d = blend(d, ball(p, [0, -2.1, 9.3], [1.4, 1.25, 1.5]), 0.9);
    // Orelhas grandes, com a concha
    let ear = ball(s, [9.7, -1.2, -0.8], [1.7, 3, 2.3]);
    ear = carve(ear, ball(s, [10.9, -1.1, 0.3], [1, 1.8, 1.4]), 0.7);
    return blend(d, ear, 0.8);
  };
}

/** Sobrancelha grossa, em relevo: o jeito (`Mood`) diz a altura e a inclinação. É uma peça à parte da cabeça. */
function browShape({ browY, browTilt }) {
  const at = (x, y) => [x, y, Math.sqrt(Math.max(0, 1 - (x / 9.2) ** 2 - ((y - 1.8) / 9) ** 2)) * 9.2 - 0.45];
  const path = [[1.7, 0.05], [3.3, 0.5], [4.9, 0.3], [6, -0.45]].map(([x, up]) => at(x, browY + up + browTilt * (x - 3.8) * 0.3));
  return (p) => {
    const s = [Math.abs(p[0]), p[1], p[2]];
    return Math.min(...[0, 1, 2].map((i) => stick(s, path[i], path[i + 1], [0.62, 0.72, 0.62][i], [0.72, 0.62, 0.38][i])));
  };
}

/** Ponto sobre a cabeça: `turn` 0 = testa, 0,5 = lado, 1 = nuca; `up` em radianos. */
const onHead = (turn, up, far = 1) => {
  const a = turn * Math.PI;
  return [Math.sin(a) * Math.cos(up) * 9.7 * far, 2 + Math.sin(up) * 9.6 * far, Math.cos(a) * Math.cos(up) * 9.7 * far - 0.6];
};
/** Mecha que vai de um ponto a outro pela curva da cabeça e depois cai até `drop`. */
const sweep = (from, to, far, drop = 0) => {
  const path = [0, 0.33, 0.66, 1].map((t) => onHead(mix(from[0], to[0], t), mix(from[1], to[1], t), mix(from[2] ?? 1, far, t)));
  if (drop) { const [x, y, z] = path.at(-1); path.push([x * 0.98, y - drop * 0.55, z * 0.97], [x * 0.86, y - drop, z * 0.86]); }
  return path;
};

const HAIR = {
  /** Curto e repicado: laterais baixas e mechas largas que nascem no redemoinho. */
  short() {
    const crown = [0.82, 1.25, 1.02];
    const locks = [
      [[-0.2, 0.42], 1.12, 3.4], [[0.02, 0.46], 1.17, 3.5], [[0.22, 0.42], 1.13, 3.3], [[0.4, 0.34], 1.1, 3.3], [[-0.38, 0.32], 1.1, 3.3],
      [[-0.6, 0.12], 1.09, 3.7], [[0.6, 0.12], 1.09, 3.7], [[-0.82, -0.05], 1.1, 3.7], [[0.82, -0.05], 1.1, 3.7], [[1.02, -0.1], 1.12, 3.8],
    ].map(([to, far, wide]) => [sweep(crown, to, far), wide]);
    // Topete e pontas soltas, que levantam a silhueta
    const tufts = [
      [[onHead(0.8, 1.2, 1.02), onHead(0.35, 1.25, 1.14), onHead(0.14, 0.85, 1.19), onHead(0.2, 0.52, 1.17)], 3.6],
      [[onHead(-0.8, 1.2, 1.02), onHead(-0.45, 1.1, 1.13), onHead(-0.3, 0.75, 1.18), onHead(-0.42, 0.46, 1.16)], 3.5],
      [[onHead(1, 1, 1.02), onHead(0.9, 1.35, 1.14), onHead(0.35, 1.35, 1.26)], 2.8],
      [[onHead(0.9, 0.9, 1.02), onHead(0.74, 0.7, 1.14), onHead(0.62, 0.3, 1.17)], 3.3],
      [[onHead(-0.9, 0.9, 1.02), onHead(-0.74, 0.7, 1.14), onHead(-0.62, 0.3, 1.17)], 3.3],
    ];
    return { locks: [...locks, ...tufts], line: (turn) => (turn < 0.34 ? 0.5 : turn < 0.5 ? mix(0.5, -0.2, smooth(0.34, 0.42, turn)) : turn < 0.62 ? 0.12 : -0.62) };
  },
  /** Comprido: repartido de lado, com mechas que caem pelos ombros. */
  long() {
    const part = [-0.3, 1.2, 1.03];
    const locks = [
      [sweep(part, [0.3, 0.36], 1.13), 3.7], [sweep(part, [0.12, 0.5], 1.13), 3], [sweep(part, [-0.34, 0.34], 1.13), 3.1],
      [sweep(part, [0.47, 0.1], 1.12, 17), 3.6], [sweep(part, [-0.47, 0.1], 1.12, 17), 3.6],
      ...[0.62, 0.78, 0.93, -0.62, -0.78, -0.93].map((turn, i) => [sweep([turn * 0.6, 1.3, 1.03], [turn, 0.05], 1.12, 18 + (i % 3)), 4.4]),
    ];
    // Por baixo das mechas, um volume só: sem ele, as pontas virariam garras.
    const shape = (p, d) => {
      const fall = blend(ball(p, [0, -5, -5], [9.2, 13, 5.2]), stick([Math.abs(p[0]), p[1], p[2]], [8.6, 0, -2], [7.6, -13, -2.4], 2.2, 1.7), 2);
      return blend(d, fall, 0.5);
    };
    return { locks, shape, line: (turn) => (turn < 0.34 ? 0.5 : turn < 0.44 ? 0 : -0.7) };
  },
  /** Preso: mechas puxadas para trás até o coque. */
  bun() {
    const knot = [1, 0.85, 1.08];
    const locks = [
      ...[-0.3, -0.1, 0.1, 0.3].map((turn) => [[onHead(turn, 0.52, 1.03), onHead(turn * 1.1, 0.95, 1.12), onHead(turn, 1.4, 1.1), onHead(1, 1.1, 1.08)], 3.2]),
      ...[-0.5, 0.5, -0.72, 0.72, -0.9, 0.9].map((turn) => [[onHead(turn, turn ** 2 < 0.3 ? 0.2 : -0.35, 1.02), onHead(turn * 1.1, 0.35, 1.1), onHead(...knot)], 3.3]),
    ];
    const shape = (p, d) => {
      const c = [0, 12.6, -8.2];
      const a = Math.atan2(p[0], p[2] - c[2]);
      const swirl = 0.28 * Math.sin(a * 4 + (p[1] - c[1]) * 0.9);
      return Math.min(blend(d, ball(p, c, [4.6, 4.2, 4.6]) + swirl, 0.4), ring(p, [0, 9.6, -7], [3, 3], 0.7));
    };
    return { locks, shape, line: (turn) => (turn < 0.34 ? 0.58 : turn < 0.46 ? 0.1 : turn < 0.6 ? 0.15 : -0.55) };
  },
  /** Cacheado: uma nuvem de cachos redondos. */
  curly() {
    const curls = [];
    for (let i = 0; i < 62; i++) {
      const up = 1 - ((i + 0.5) / 62) * 1.5;
      const turn = (((i * 0.381966) % 1) * 2) - 1;
      const height = Math.asin(up);
      if (height < (Math.abs(turn) < 0.36 ? 0.62 : Math.abs(turn) < 0.6 ? 0.18 : -0.5)) continue;
      curls.push([onHead(turn, height, 1.13), 2.7 + ((i * 7) % 5) * 0.16]);
    }
    const shape = (p, d) => curls.reduce((sum, [c, r]) => blend(sum, Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) - r, 0.35), d);
    return { locks: [], shape, line: (turn) => (turn < 0.34 ? 0.55 : turn < 0.6 ? 0.1 : -0.5) };
  },
  /**
   * Ondulado e muito comprido, a partir de uma foto: repartido de lado, com quase todo o volume jogado para a frente do ombro
   * direito dela, que fica à esquerda de quem olha. Do outro lado, vai para trás.
   */
  wavy() {
    const part = [0.24, 1.2, 1.03];
    const locks = [
      [sweep(part, [-0.38, 0.5], 1.18), 3.6], [sweep(part, [-0.16, 0.78], 1.17), 3], [sweep(part, [0.38, 0.48], 1.12), 3],
      [sweep(part, [-0.52, 0.1], 1.19), 4], [sweep(part, [0.47, 0.02], 1.12), 3.6], [sweep(part, [0.6, 0], 1.14), 3.8],
      // O alto da nuca, onde as outras mechas se separam
      [sweep([0.3, 1.35, 1.06], [1, 0.2], 1.14), 4.6],
      ...[0.74, 0.92, -0.72, -0.9].map((turn) => [sweep([turn * 0.6, 1.3, 1.03], [turn, 0], 1.14), 4.4]),
    ];
    // Cada mecha: de onde sai na cabeça, por onde passa no ombro, onde acaba e a grossura
    const falls = [
      [[-0.44, 0.22], [-12.6, -9, 5], [-8.4, -29, 9.6], 2.3], [[-0.5, 0.1], [-14.6, -10, 2.4], [-11.6, -30, 8], 2.5],
      [[-0.56, 0.3], [-15.2, -11, -1], [-13.8, -27, 5], 2.4], [[-0.5, 0], [-11.6, -12, 5.4], [-5.4, -27, 10], 2],
      [[-0.66, 0.1], [-14, -12, -4.6], [-12.6, -29, -4.4], 2.6], [[-0.8, 0.1], [-9.6, -12, -9.4], [-8.4, -31, -9.6], 2.9],
      [[-0.95, 0.1], [-3.4, -12, -11], [-3, -32, -11], 3], [[0.92, 0.1], [3, -12, -11], [2.6, -31, -11], 3],
      [[0.78, 0.1], [8.6, -12, -9.2], [7.6, -29, -9.8], 2.8], [[0.64, 0.1], [11.8, -11, -4.6], [11, -26, -6], 2.4],
      [[0.55, 0], [11.4, -9, -1.4], [11.4, -22, -3.4], 2],
    ].map(([from, shoulder, tip, thick], i) => {
      const start = onHead(from[0], from[1], 1.06);
      const turn = Math.atan2(shoulder[0], shoulder[2]);
      const steps = 20;
      return Array.from({ length: steps + 1 }, (_, k) => {
        const t = k / steps;
        // Curva que sai da cabeça, passa perto do ombro e cai; sobre ela, a onda, que cresce para as pontas
        const middle = between(between(start, shoulder, t), between(shoulder, tip, t), t);
        const wave = Math.sin(t * Math.PI * 6.4 + i * 1.9) * mix(0.3, 1.5, smooth(0.05, 0.4, t));
        const out = Math.cos(t * Math.PI * 6.4 + i * 1.9) * 0.8 * smooth(0.1, 0.4, t);
        return {
          at: [middle[0] + Math.cos(turn) * wave + Math.sin(turn) * out, middle[1], middle[2] - Math.sin(turn) * wave + Math.cos(turn) * out],
          thick: thick * mix(0.75, 1, smooth(0, 0.3, t)) * mix(1, 0.55, smooth(0.75, 1, t)),
        };
      });
    });
    // Por baixo das mechas, um volume só, mais cheio do lado para onde o cabelo foi jogado: tapa os vãos entre elas
    const under = (p) => Math.min(
      blend(stick(p, [-6, -2, -7], [-6.4, -25, -8.6], 4, 2.4), stick(p, [5, -2, -7], [5, -24, -8.8], 4, 2.2), 4),
      blend(stick(p, [0, -2, -8], [0, -26, -9.6], 3.4, 2.2), stick(p, [-11, -2, -2], [-11.6, -23, 1.6], 2.8, 2.4), 4),
      stick(p, [-11, -6, 1], [-9, -24, 7], 2.4, 2),
    );
    const shape = (p, d) => falls.reduce((sum, path) => {
      let near = 1e3;
      for (let i = 0; i + 1 < path.length; i++) near = Math.min(near, stick(p, path[i].at, path[i + 1].at, path[i].thick, path[i + 1].thick));
      return blend(sum, near, 0.7);
    }, blend(d, under(p), 1));
    return { locks, shape, line: (turn) => (turn < 0.3 ? 0.68 : turn < 0.46 ? mix(0.68, -0.1, smooth(0.3, 0.44, turn)) : -0.6) };
  },
};

/** Até onde desce cada cabelo, na régua do rosto, e quantos triângulos ele tem de perto. */
const HAIR_LIMITS = { long: { low: -24 }, curly: { triangles: 1700 }, wavy: { low: -36, triangles: 3000, side: 20 } };

/**
 * O que muda ao longo do cabelo ondulado: a cor, da raiz às pontas, e quem o leva. Junto ao rosto é a cabeça; do ombro para
 * baixo, o peito. Preso só à cabeça, um cabelo deste tamanho entraria no corpo a cada vez que ela se curva.
 */
const alongHair = (mesh) => ({
  ...mesh,
  vertices: mesh.vertices.map((v) => {
    const [x, y, z] = v.p.map((c) => c / HEAD_SCALE);
    // As mechas não clareiam todas na mesma altura
    const uneven = Math.sin(Math.atan2(x, z) * 9) * 2.6 + Math.sin(Math.atan2(x, z) * 23 + 1) * 1.4;
    return { ...v, b: boneIndex('tresses'), weight: smooth(-20, -7, y), tips: smooth(8.5, -13, y + uneven) };
  }),
});

function hairShape(name) {
  const { locks, shape, line } = HAIR[name]();
  return (p) => {
    // Base rente à cabeça, até a linha do cabelo
    const turn = Math.abs(Math.atan2(p[0], p[2] + 0.6)) / Math.PI;
    const up = Math.atan2(p[1] - 2, Math.hypot(p[0], p[2] + 0.6));
    let d = Math.max(ball(p, [0, 1.9, -0.7], [9.75, 9.7, 9.75]), (line(turn) - up) * 8);
    let top = 1e3;
    for (const [path, wide] of locks) top = blend(top, lock(p, path, wide), 0.12);
    d = blend(d, top, 0.3);
    if (shape) d = shape(p, d);
    // Nada de cabelo por dentro do rosto
    return Math.max(d, -ball(p, [0, 1.4, 0], [8.3, 8.4, 8.6]));
  };
}

const scaled = (mesh) => dressed(mesh, {}, (p) => p.map((v) => v * HEAD_SCALE));

// ---------- Comidas ----------

/** 1 cm, na régua dos Reds. */
const REAL = CM / CHARACTER_SCALE;
/** Cada comida, em volta do ponto em que as mãos a seguram. O material CLOTH recebe a cor dela (FOOD_COLORS). */
const FOOD_SHAPES = {
  cheese: (r) => [[M.CLOTH, (p) => [[1, 0.3, 0.6, 0.42], [-0.5, 0.9, 0.4, 0.4], [-0.4, -0.3, 1, 0.5], [0.5, 0.5, 1.05, 0.28], [-1.05, 0.2, -0.3, 0.45]]
    .reduce((d, [x, y, z, hole]) => carve(d, ball(p, [x * r, y * r, z * r], [hole * r, hole * r, hole * r]), 0.3), box(p, [0, 0, 0], [r, r, r], 0.5)), 420]],
  // Em pé, com o corte para a frente
  sausage: (r) => {
    const slice = (p, wide, half) => { const q = [Math.hypot(p[0], p[1]) - wide + 0.4, Math.abs(p[2]) - half + 0.4]; return Math.hypot(Math.max(q[0], 0), Math.max(q[1], 0)) + Math.min(Math.max(...q), 0) - 0.4; };
    return [[M.MEAT, (p) => slice(p, r, r * 0.3), 160], [M.CLOTH, (p) => slice(p, r * 0.88, r * 0.34), 140]];
  },
  // Tomate-cereja, com o cabinho verde em estrela
  tomato: (r) => [
    [M.CLOTH, (p) => ball(p, [0, 0, 0], [r, r * 0.92, r]), 260],
    [M.LEAF, (p) => {
      const turn = Math.round(Math.atan2(p[0], p[2]) / (Math.PI * 0.4)) * Math.PI * 0.4;
      return stick(p, [0, r * 0.94, 0], [Math.sin(turn) * r * 0.62, r * 0.74, Math.cos(turn) * r * 0.62], r * 0.12, r * 0.04);
    }, 120],
  ],
  // Rodela grossa, em pé, de cara para a frente
  carrot: (r) => [[M.CLOTH, (p) => {
    const wide = r * (0.97 + 0.03 * Math.cos(Math.atan2(p[0], p[1]) * 7));
    const q = [Math.hypot(p[0], p[1]) - wide + 0.6, Math.abs(p[2]) - r * 0.32 + 0.6];
    const slice = Math.hypot(Math.max(q[0], 0), Math.max(q[1], 0)) + Math.min(Math.max(...q), 0) - 0.6;
    // O miolo, um pouco mais fundo
    return carve(slice, Math.abs(Math.hypot(p[0], p[1]) - r * 0.46) + Math.abs(Math.abs(p[2]) - r * 0.32) - r * 0.08, 0.2);
  }, 320]],
  // Um raminho: para um Red, quase uma árvore
  broccoli: (r) => [
    [M.CLOTH, (p) => [[0, 0.5, 0, 0.44], [0.48, 0.26, 0.08, 0.38], [-0.48, 0.28, 0.04, 0.38], [0.05, 0.24, 0.48, 0.36], [0, 0.26, -0.46, 0.36], [0.32, 0.5, 0.28, 0.32], [-0.3, 0.52, 0.26, 0.32]]
      .reduce((d, [x, y, z, size]) => Math.min(d, ball(p, [x * r, y * r, z * r], [size * r, size * r, size * r])), 1e3)
      + 0.16 * Math.sin(p[0] * 3.1) * Math.sin(p[1] * 3.3) * Math.sin(p[2] * 3.2), 620],
    [M.LEAF, (p) => stick(p, [0, r * 0.2, 0], [0, -r * 0.84, 0], r * 0.2, r * 0.24), 80],
  ],
};
function food(name, level) {
  const r = (FOOD_SIZE[name] * REAL) / 2;
  const far = r * 1.35;
  return FOOD_SHAPES[name](r).map(([material, shape, triangles]) => (
    dressed(sculpt(shape, { min: [-far, -far, -far], max: [far, far, far], cell: 0.22 }, both(triangles))[level], solid('food', material))));
}
/** Espátula: um palito de dente, com um pedacinho de lata na ponta. Usa o osso do lápis, e sobe a partir do cabo. */
function spatula(level) {
  const bounds = { min: [-3, -3, -1.5], max: [3, SPATULA + 2, 1.5], cell: 0.16 };
  return [
    [M.BREAD, (p) => stick(p, [0, -2, 0], [0, SPATULA - 6, 0], 0.5), 60],
    [M.METAL, (p) => box(p, [0, SPATULA - 3.2, 0], [2.2, 3.2, 0.24], 0.2), 50],
  ].map(([material, shape, triangles]) => dressed(sculpt(shape, bounds, [triangles, triangles])[level], solid('pencil', material)));
}
/** Frigideira de brinquedo, de ferro, com o cabo de madeira subindo até PAN_GRIP. */
function pan(level) {
  const r = KITCHEN.pan.radius / CHARACTER_SCALE;
  const bounds = { min: [-r - 1, -1, -32], max: [r + 1, 13, r + 1], cell: 0.24 };
  const disc = (p, wide, low, high) => { const q = [Math.hypot(p[0], p[2]) - wide, Math.abs(p[1] - (low + high) / 2) - (high - low) / 2]; return Math.hypot(Math.max(q[0], 0), Math.max(q[1], 0)) + Math.min(Math.max(...q), 0); };
  const [, up, back] = PAN_GRIP;
  const start = [0, 3, -r + 0.6];
  const at = (k) => start.map((v, i) => mix(v, [0, up, back][i], k));
  return [
    [M.CLOTH, (p) => blend(carve(disc(p, r - 1.1 + p[1] * 0.28, 0, 4), disc(p, r - 2 + p[1] * 0.28, 0.9, 9), 0.3), stick(p, at(0), at(0.42), 0.75), 0.6), 420],
    [M.BREAD, (p) => stick(p, at(0.42), at(1.18), 1, 1.25), 110],
  ].map(([material, shape, triangles]) => dressed(sculpt(shape, bounds, both(triangles))[level], solid('pan', material)));
}

// ---------- Prancheta ----------

/**
 * Um pedaço de papelão do tamanho de um selo, uma folhinha presa por um grampo de grampeador e um toco de lápis. O Red
 * olha para o lado -z. O lápis é outro osso: anda sobre o papel.
 */
function board(level) {
  const layers = [
    ['board', M.BREAD, (p) => box(p, [0, 0, 0.45], [4.7, 6.2, 0.45], 0.2), 60],
    ['board', M.SOLE, (p) => box(p, [0, -0.5, -0.12], [4, 5.2, 0.14], 0.05), 30],
    ['board', M.METAL, (p) => stick(p, [-3.2, 5, -0.4], [3.2, 5, -0.4], 0.36), 40],
    ['pencil', M.LEAF, (p) => stick(p, [0, 2.2, 0], [0, 8, 0], 0.62), 50],
    ['pencil', M.BREAD, (p) => stick(p, [0, 0.4, 0], [0, 2, 0], 0.16, 0.56), 40],
  ];
  const bounds = { min: [-5.4, -7, -1.2], max: [5.4, 9, 1.4], cell: 0.16 };
  return layers.map(([bone, material, shape, triangles]) => dressed(sculpt(shape, bounds, [triangles, triangles])[level], solid(bone, material)));
}

/**
 * Óculos de proteção, como os de solda: dois copos vermelhos, com lentes escuras, e uma tira em volta da cabeça. Na régua do rosto,
 * a partir do meio da cabeça: as lentes ficam na frente dos olhos pintados (`face`, em residentShaders.ts).
 */
function goggles(level) {
  const eye = (p) => [Math.abs(p[0]) - 3.7, p[1] - 0.45, p[2]];
  const disc = (p, wide, from, to) => { const q = [Math.hypot(p[0], p[1]) - wide + 0.25, Math.abs(p[2] - (from + to) / 2) - (to - from) / 2 + 0.25]; return Math.hypot(Math.max(q[0], 0), Math.max(q[1], 0)) + Math.min(Math.max(...q), 0) - 0.25; };
  const layers = [
    [M.CLOTH, (p) => {
      const e = eye(p);
      const cup = Math.min(disc(e, 3.15, 5.6, 11), disc(e, 3.5, 10.3, 11.7));
      // O fundo da lente, e a ponte por cima do nariz
      return Math.min(carve(cup, disc(e, 2.6, 11.1, 14), 0.1), stick(p, [-1, 1, 10.8], [1, 1, 10.8], 0.55));
    }, 620],
    [M.DARK, (p) => Math.min(
      disc(eye(p), 2.75, 10.6, 11.35),
      // A tira, chata, da lateral de um copo à do outro, por trás
      Math.max(Math.abs(Math.hypot(p[0] / 10.1, (p[2] + 0.6) / 10.3) - 1) * 10 - 0.3, Math.abs(p[1] - 0.9) - 1, p[2] - 7.4),
    ), 420],
  ];
  const bounds = { min: [-11.6, -4, -12], max: [11.6, 5, 12.4], cell: 0.3 };
  return layers.map(([material, shape, triangles]) => dressed(scaled(sculpt(shape, bounds, both(triangles))[level]), solid('goggles', material)));
}

/**
 * Os abafadores de ouvido de quem atira: duas pontas de borracha de fone de ouvido, com a boca na orelha, presas a um clipe de papel
 * desdobrado, que passa por cima do cabelo. Na régua da cabeça, e no osso dos óculos, que só se usam juntos.
 */
function muffs(level) {
  const side = (p) => [Math.abs(p[0]), p[1] + 0.9, p[2] + 0.6];
  /** Um disco de lado, deste raio, entre estes dois x. */
  const disc = (q, radius, from, to, round) => {
    const e = [Math.hypot(q[1], q[2]) - radius + round, Math.abs(q[0] - (from + to) / 2) - (to - from) / 2 + round];
    return Math.hypot(Math.max(e[0], 0), Math.max(e[1], 0)) + Math.min(Math.max(...e), 0) - round;
  };
  const layers = [
    [M.CLOTH, (p) => { const q = side(p); return blend(disc(q, 5, 11.4, 13.9, 1.1), disc(q, 3.3, 13, 15.2, 0.9), 0.8); }, 520],
    [M.DARK, (p) => disc(side(p), 4.5, 9.4, 11.7, 0.9), 300],
    // Os dois arames do clipe
    [M.METAL, (p) => {
      const up = Math.max(p[1], 0);
      const arch = (Math.hypot(p[0] / 14.2, up / 15.2) - 1) * 14.4;
      return Math.hypot(arch, Math.abs(p[2] + 0.6) - 1.3, Math.min(p[1], 0)) - 0.62;
    }, 560],
  ];
  const bounds = { min: [-16.4, -7, -7], max: [16.4, 17, 6], cell: 0.3 };
  return layers.map(([material, shape, triangles]) => dressed(scaled(sculpt(shape, bounds, both(triangles))[level]), solid('goggles', material)));
}

/** O controle remoto do drone: uma caixinha branca, com duas alavancas e uma antena. Fica deitado, com a frente para +z. */
function remote(level) {
  const layers = [
    [M.SOLE, (p) => box(p, [0, 0, 0], [5, 0.9, 3], 0.8), 160],
    [M.METAL, (p) => Math.min(stick(p, [-2.6, 0.8, 0.4], [-2.6, 2.4, 0.4], 0.55), stick(p, [2.6, 0.8, 0.4], [2.6, 2.4, 0.4], 0.55), stick(p, [3.4, 0.3, 2.8], [3.4, 1.2, 7.4], 0.32)), 160],
  ];
  const bounds = { min: [-6.4, -2, -4.4], max: [6.4, 3.6, 8.4], cell: 0.18 };
  return layers.map(([material, shape, triangles]) => dressed(sculpt(shape, bounds, both(triangles))[level], solid('remote', material)));
}

/** O martelo: um alfinete curto, de cabeça redonda. Sobe a partir da mão. */
function hammer(level) {
  const bounds = { min: [-3, -4, -3], max: [3, HAMMER + 3, 3], cell: 0.2 };
  return [
    [M.METAL, (p) => stick(p, [0, -3, 0], [0, HAMMER, 0], 0.55), 50],
    [M.CLOTH, (p) => ball(p, [0, HAMMER, 0], [HAMMER_HEAD, HAMMER_HEAD, HAMMER_HEAD]), 160],
  ].map(([material, shape, triangles]) => dressed(sculpt(shape, bounds, both(triangles))[level], solid('hammer', material)));
}
/** A agulha de bordar, também a partir da mão, com um resto de linha vermelha pendurado. */
function needle(level) {
  const bounds = { min: [-2, -9, -5], max: [2, 11, 2], cell: 0.2 };
  return [
    [M.METAL, (p) => stick(p, [0, -2, 0], [0, 9, 0], 0.42, 0.24), 50],
    [M.CLOTH, (p) => Math.min(stick(p, [0, -1.8, 0], [0.4, -4.5, -1.6], 0.28), stick(p, [0.4, -4.5, -1.6], [0, -7.5, -3.8], 0.28)), 80],
  ].map(([material, shape, triangles]) => dressed(sculpt(shape, bounds, [triangles, triangles])[level], solid('needle', material)));
}

/** O material de cada peça de arma. O vermelho e o que tem luz própria recebem a cor do jogo (CLOTH). */
const WEAPON_MATERIAL = { wood: M.BREAD, gunmetal: M.DARK, black: M.DARK, steel: M.METAL, copper: M.METAL, shell: M.SOLE, red: M.CLOTH, glow: M.CLOTH, string: M.SOLE };
/** Uma peça de weaponShapes.ts, em centímetros. As mesmas formas de weapon-glsl.mjs, que pinta as armas paradas da fábrica. */
function weaponPiece(piece) {
  if (piece.kind === 'rod') {
    const [from, to] = [piece.from, piece.to].map(([x, y, z = 0]) => [x, y, z]);
    return (p) => stick(p, from, to, piece.radius, piece.end ?? piece.radius);
  }
  const [ax, ay, az = 0] = piece.at;
  if (piece.kind === 'box') {
    const [c, s] = [Math.cos(piece.tilt ?? 0), Math.sin(piece.tilt ?? 0)];
    const round = Math.min(0.1, ...piece.half.map((half) => half * 0.9));
    return ([x, y, z]) => box([c * (x - ax) + s * (y - ay), c * (y - ay) - s * (x - ax), z - az], [0, 0, 0], piece.half, round);
  }
  return ([x, y, z]) => {
    const [dx, dy, dz] = [x - ax, y - ay, z - az];
    const [out, along] = piece.axis === 'x' ? [Math.hypot(dy, dz), dx] : [Math.hypot(dx, dy), dz];
    const disc = Math.max(out - piece.radius, Math.abs(along) - piece.half);
    return piece.hole ? Math.max(disc, piece.hole - out) : disc;
  };
}
/** Uma arma do catálogo, ou a flecha, a partir da mão que a segura: aqui, a frente é z, e não x. A corda do arco fica de fora, porque ela se mexe. */
function weapon(id, level, bone = 'weapon') {
  const pieces = WEAPON_SHAPES[id].filter(({ material }) => material !== 'string');
  const { min, max } = boundsOf(pieces);
  const turned = ([x, y, z], edge) => [z * REAL + edge, y * REAL + edge, x * REAL + edge];
  const bounds = { min: turned(min, -0.6), max: turned(max, 0.6), cell: 0.17 };
  return [...new Set(pieces.map(({ material }) => WEAPON_MATERIAL[material]))].map((material) => {
    const shapes = pieces.filter((one) => WEAPON_MATERIAL[one.material] === material);
    const parts = shapes.map(weaponPiece);
    const shape = ([x, y, z]) => Math.min(...parts.map((part) => part([z / REAL, y / REAL, x / REAL]))) * REAL;
    return dressed(sculpt(shape, bounds, both(130 * shapes.length))[level], solid(bone, material));
  });
}
/** Meia corda do arco, de comprimento 1: o osso a estica e a aponta (skeleton.ts). Seis lados bastam. */
function cord(level) {
  const sides = level ? 3 : 6;
  return ['cordHigh', 'cordLow'].map((bone) => {
    const vertices = [];
    const ring = (k) => { const a = ((k % sides) / sides) * Math.PI * 2; return [Math.cos(a), 0, Math.sin(a)]; };
    for (const y of [0, 1]) for (let k = 0; k < sides; k++) { const n = ring(k); vertices.push({ p: [n[0] * 0.42, y, n[2] * 0.42], normal: n, light: 1, ...solid(bone, M.SOLE) }); }
    const indices = [];
    for (let k = 0; k < sides; k++) { const next = (k + 1) % sides; indices.push(k, k + sides, next, next, k + sides, next + sides); }
    return { vertices, indices };
  });
}

// ---------- Montagem ----------

function residents() {
  const parts = [];
  const push = (name, meshes) => LEVELS.forEach((suffix, level) => parts.push({ name: name + suffix, meshes: meshes(level) }));
  for (const [id, b] of Object.entries(FIGURES)) {
    push(`body-${id}`, (level) => [...body(b, level === 1), ...hands(b, level)]);
    push(`feet-${id}`, (level) => feet(b, 'barefoot', level));
  }
  for (const [id, b] of Object.entries(FIGURES)) {
    const box = { min: [-12.5, -12, -12], max: [12.5, 12.5, 13], cell: 0.42 };
    const meshes = sculpt(headShape(b, id.startsWith('male')), box, both(1100));
    push(`head-${id}`, (level) => [dressed(scaled(meshes[level]), solid('head', M.FACE))]);
  }
  for (const [mood, face] of Object.entries(FACES)) for (const gender of GENDERS) {
    const brow = browShape(face);
    const thin = gender === 'female' ? (p) => brow(p) + 0.18 : brow;
    const brows = sculpt(thin, { min: [-7.6, 0, 3], max: [7.6, 8, 10.5], cell: 0.2 }, [220, 60]);
    push(`brows-${mood}-${gender}`, (level) => [dressed(scaled(brows[level]), solid('head', M.HAIR))]);
  }
  for (const name of Object.keys(HAIRS)) {
    const { low = -12, triangles = 1400, side = 16 } = HAIR_LIMITS[name] ?? {};
    const meshes = sculpt(hairShape(name), { min: [-side, low, -16], max: [side, 19, 15], cell: 0.42 }, both(triangles));
    push(`hair-${name}`, (level) => {
      const hair = dressed(scaled(meshes[level]), solid('head', M.HAIR));
      return [name === 'wavy' ? alongHair(hair) : hair];
    });
  }
  for (const name of FOOD_IDS) push(`food-${name}`, (level) => food(name, level));
  push('spatula', spatula);
  push('pan', pan);
  push('board', board);
  push('goggles', goggles);
  push('muffs', muffs);
  push('remote', remote);
  push('hammer', hammer);
  push('needle', needle);
  // Só as que alguém usa
  for (const id of new Set(Object.values(WEAPON_IN))) push(`weapon-${id}`, (level) => weapon(id, level));
  push('cord', cord);
  push('arrow', (level) => weapon('arrow', level, 'arrow'));
  return parts;
}

/** O mesmo calçado, na medida de cada corpo em que serve. */
function shoes(name) {
  const { only } = WARDROBE[name];
  return Object.entries(FIGURES).filter(([id]) => !only || id.startsWith(`${only}-`)).flatMap(([id, b]) => (
    LEVELS.map((suffix, level) => ({ name: id + suffix, meshes: feet(b, GARMENTS[name].model, level) }))));
}

function pack(parts) {
  const header = [];
  const chunks = [];
  for (const { name, meshes } of parts) {
    const vertices = meshes.flatMap((mesh) => mesh.vertices);
    let first = 0;
    const indices = meshes.flatMap((mesh) => { const own = mesh.indices.map((v) => v + first); first += mesh.vertices.length; return own; });
    header.push({ name, vertices: vertices.length, indices: indices.length });
    const data = Buffer.alloc(vertices.length * VERTEX_BYTES + Math.ceil(indices.length / 2) * 4);
    vertices.forEach(({ p, normal, a, b, weight, light, material, region, loose = 0, uv, tips = 0 }, i) => {
      const at = i * VERTEX_BYTES;
      // Mão, pescoço e cabeça não vestem nada: apontam para um canto vazio da imagem.
      // Cabelo e sobrancelha usam esse espaço para dizer o quanto já têm a cor das pontas.
      const place = region ? uv : material === M.HAIR ? [tips, 0] : skinPoint('arm', false, 0, 2);
      p.forEach((v, k) => data.writeInt16LE(Math.round(v * POSITION_SCALE), at + k * 2));
      data.writeUInt8(a, at + 6);
      data.writeUInt8(b, at + 7);
      normal.forEach((v, k) => data.writeInt8(Math.round(v * 127), at + 8 + k));
      data.writeUInt8(Math.round(weight * 255), at + 11);
      data.writeUInt8(Math.round(light * 255), at + 12);
      data.writeUInt8(material, at + 13);
      data.writeUInt8(region ? REGIONS[region] : 0, at + 14);
      data.writeUInt8(Math.round((Math.min(loose, LOOSE_MAX) / LOOSE_MAX) * 255), at + 15);
      place.forEach((v, k) => data.writeUInt16LE(Math.round(v * 65535), at + 16 + k * 2));
    });
    indices.forEach((v, i) => data.writeUInt16LE(v, vertices.length * VERTEX_BYTES + i * 2));
    chunks.push(data);
  }
  let json = JSON.stringify(header);
  while (Buffer.byteLength(json) % 4) json += ' ';
  const size = Buffer.alloc(4);
  size.writeUInt32LE(Buffer.byteLength(json));
  return Buffer.concat([size, Buffer.from(json), ...chunks]);
}

const known = ['residents', ...CLOTHES_IDS.filter((id) => WARDROBE[id].slot === 'shoes')];
const wanted = process.argv.slice(2);
for (const name of wanted) if (!known.includes(name)) throw new Error(`Não conheço "${name}". Existem: ${known.join(', ')}`);
await mkdir(new URL('shoes/', output), { recursive: true });
for (const name of wanted.length ? wanted : known) {
  const started = Date.now();
  const parts = name === 'residents' ? residents() : shoes(name);
  const file = pack(parts);
  await writeFile(new URL(name === 'residents' ? 'residents.bin' : `shoes/${name}.bin`, output), file);
  const triangles = parts.map(({ meshes }) => meshes.reduce((sum, { indices }) => sum + indices.length / 3, 0));
  console.log(`${name}: ${parts.length} peças, até ${Math.max(...triangles)} triângulos cada, ${Math.round(file.length / 1024)} kB, ${Math.round((Date.now() - started) / 1000)} s`);
}
