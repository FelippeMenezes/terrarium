#version 300 es
// Os Reds e as roupas descritos por fórmulas de distância (SDF): para cada ponto do espaço, a
// distância até a superfície. bake-models.mjs amostra estas fórmulas em uma grade e tira delas as
// malhas do jogo. Tudo aqui está na pose de descanso: em pé, de braços abertos para baixo.
precision highp float;

uniform vec3 J[17];        // juntas do esqueleto (ver restJoints, em skeleton.ts)
uniform int uPart;         // 0 cabeça, 1 corpo, 2 cabelo, 3 calçado, 4 comida, 5 tronco, 6 e 7 pano largo
uniform float uOnly;       // só este material (0 = todos)
uniform vec3 uOrigin;
uniform float uCell, uSlice;
// Corpo
uniform bool uMale;
uniform float uChest, uWaist, uHip, uBelly, uBust, uArm, uLeg, uNeck, uHeadY;
// Cabeça
uniform vec3 uHeadScale;
uniform float uJaw, uBrowTilt;
uniform int uHair;         // 0 curto, 1 comprido, 2 cacheado, 3 coque
uniform int uKind;         // 0 guloso, 1 preguiçoso, 2 sociável, 3 ranzinza
uniform int uShoe;         // 0 tênis, 1 sapatilha, 2 chinelo, 3 descalço
out vec4 color;

// Os mesmos números de MATERIALS, em src/game/modelFormat.ts
const float SKIN = 1., HAIR = 2., CLOTH = 3., EYE = 6., BREAD = 7., LEAF = 8., MEAT = 9.,
  SOLE = 11.;

float smin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.) / k;
  return min(a, b) - h * h * k * .25;
}
float ell(vec3 p, vec3 r) {
  float a = length(p / r), b = length(p / (r * r));
  return b < 1e-5 ? -min(r.x, min(r.y, r.z)) : a * (a - 1.) / b;
}
float cap(vec3 p, vec3 a, vec3 b, float r1, float r2) {
  vec3 d = b - a;
  float t = clamp(dot(p - a, d) / max(dot(d, d), 1e-4), 0., 1.);
  return length(p - a - d * t) - mix(r1, r2, t);
}
void add(inout vec2 m, float d, float id) {
  if (uOnly > 0. && id != uOnly) return;
  if (d < m.x) m = vec2(d, id);
}

// Os mesmos números estão em ResidentModels.ts.
const vec3 EYE_AT = vec3(3.75, .2, 6.1);
const float EYE_R = 2.55;
/** Borda da pálpebra de cima, com o olho aberto. Fechar é pintura, em ResidentModels.ts. */
float lidEdge(float x) {
  return EYE_R * .62 + uBrowTilt * x * .16 - .11 * x * x;
}
float hairShape(vec3 q) {
  q.x *= 1.1;
  float shell = ell(q - vec3(0, 2.4, -1.6), uHair == 0 ? vec3(10.6, 11., 11.5) : vec3(11.3, 11.7, 11.8));
  float window = ell(q - vec3(0, -4.6, 11.5), vec3(11.6, 12.4, 11.8));
  float d;
  if (uHair == 2) {
    d = max(ell(q - vec3(0, 3., -2.), vec3(11.6, 11.4, 11.)), -window);
    for (int i = 0; i < 60; i++) {
      float y = 1. - (float(i) + .5) / 60. * 1.55;
      float a = float(i) * 2.39996;
      vec3 n = vec3(cos(a) * sqrt(1. - y * y), y, sin(a) * sqrt(1. - y * y));
      if (n.z > .15 && y < .42) continue;
      d = smin(d, length(q - vec3(0, 3., -1.6) - n * 11.6) - 3.1, .7);
    }
    return d;
  }
  // Mechas largas, como cabelo esculpido em um bloco só. Fios finos sumiriam na malha leve.
  float groove = uHair == 1
    ? .4 * sin(atan(q.x, q.z + 3.) * 14. + sin(q.y * .25) * 1.4)
    : .4 * sin(atan(q.x + 3., q.y + 6.) * 16. + q.z * .3);
  if (uHair == 1) {
    d = smin(shell, ell(q - vec3(0, -6., -5.), vec3(11.8, 14., 7.5)), 5.);
    d = max(d, -window);
    // Embaixo da cabeça, só cai atrás do pescoço.
    d = max(d, -max(max(-5.5 - q.z, q.y + 8.), abs(q.x) - 7.5));
    // Cobre as orelhas
    d = smin(d, ell(vec3(abs(q.x), q.yz) - vec3(10.2, -2.5, -1.8), vec3(2.3, 6., 3.6)), 2.);
    d = smin(d, ell(q - vec3(-4.5, 8.8, 6.2), vec3(6.5, 3., 3.6)), 2.);
    d = smin(d, ell(q - vec3(5.5, 8.4, 5.6), vec3(5., 3., 3.6)), 2.);
  } else {
    d = max(max(shell, -window), -6. - q.y);
    if (uHair == 0) {
      // Franja penteada para o lado, em três mechas que nascem no alto
      d = smin(d, cap(q, vec3(-5.5, 9.6, 5.), vec3(5., 9.8, 8.2), 2.4, 1.8), 1.6);
      d = smin(d, cap(q, vec3(-4., 11.6, 2.5), vec3(7., 11., 5.4), 2.5, 1.7), 1.6);
      d = smin(d, cap(q, vec3(-2., 12.4, -1.5), vec3(7.4, 10.8, 1.5), 2.2, 1.6), 1.6);
    } else {
      d = smin(d, ell(q - vec3(0, 9.2, 5.2), vec3(8., 3., 4.)), 3.);
      d = min(d, length(q - vec3(0, 10., -10.)) - 5.6);
      d = min(d, length(q - vec3(0, 7.6, -7.6)) - 5.);
    }
  }
  return d + groove;
}

void addHead(inout vec2 m, vec3 p) {
  vec3 q = p / uHeadScale;
  float unit = min(uHeadScale.x, min(uHeadScale.y, uHeadScale.z));
  vec3 s = vec3(abs(q.x), q.yz);
  // Rosto de adulto: crânio, maçãs, maxilar e queixo separados, e o olho dentro de uma órbita.
  // Homem: maxilar e queixo mais largos, e a testa um pouco marcada.
  float jaw = uJaw * .7 + (uMale ? .8 : -.6);
  float d = ell(q - vec3(0, 2.6, -1.2), vec3(8.9, 9.8, 10.6));
  d = smin(d, ell(q - vec3(0, -3.6, 1.6), vec3(7.1 + jaw * .6, 7.2, 7.6)), 5.);
  // Ramo do maxilar, da orelha ao queixo
  d = smin(d, cap(s, vec3(6.2 + jaw * .4, -4.6, -.6), vec3(1.9, -9.2, 5.6), 1.7, 1.5), 4.);
  d = smin(d, ell(q - vec3(0, -9.5, 6.4), vec3(2.3 + jaw * .5, 1.7, 2.1)), 2.2);
  d = smin(d, ell(s - vec3(4.7, -2.6, 4.9), vec3(2.6, 2.5, 2.6)), 4.5);
  if (uMale) d = smin(d, cap(s, vec3(1.4, 3.4, 8.), vec3(5.2, 3.4, 6.4), .9, .7), 1.6);
  d = -smin(-d, ell(s - vec3(3.8, .5, 10.4), vec3(2.9, 1.7, 1.9)), 1.8);
  // Nariz: dorso, ponta e asas
  float wide = (uKind == 3 ? 1.15 : uKind == 0 ? 1.1 : 1.) * (uMale ? 1. : .8);
  d = smin(d, cap(q, vec3(0, 1.8, 8.4), vec3(0, -2.4, 10.3), .6 * wide, .85 * wide), 1.3);
  d = smin(d, length(q - vec3(0, -2.8, 10.5)) - .95 * wide, .7);
  d = smin(d, length(s - vec3(1.15 * wide, -3.2, 9.6)) - .62 * wide, .6);
  // Lábios em relevo, com o sulco entre eles
  d = smin(d, ell(q - vec3(0, -5.75, 8.5), vec3(2.5, uMale ? .5 : .65, .8)), .7);
  d = smin(d, ell(q - vec3(0, -6.95, 8.2), vec3(2., uMale ? .6 : .8, .95)), .7);
  d = smin(d, ell(s - vec3(8.7, -.9, -.8), vec3(.9, 2.5, 1.7)), .7);
  // Pálpebras
  vec3 e = s - EYE_AT;
  float lid = length(e) - EYE_R - .2;
  d = min(d, max(lid, lidEdge(e.x) - e.y));
  d = min(d, max(lid, e.y + EYE_R * .5 - .06 * e.x * e.x));
  add(m, d * unit, SKIN);
  add(m, (length(e) - EYE_R) * unit, EYE);
}

// ---------- Corpo ----------

/** Tronco, sem braços. */
float torso(vec3 p) {
  vec3 c = p - J[1], h = p - J[0], s = vec3(abs(c.x), c.yz);
  float d = ell(c - vec3(0, -1.2, .1), vec3(uChest, 6.8, uChest * .7));
  if (uMale) d = smin(d, ell(s - vec3(uChest * .42, .2, uChest * .42), vec3(uChest * .44, 1.9, uChest * .27)), 1.4);
  // Do pescoço ao ombro: o trapézio desce em curva
  vec3 joint = vec3(abs(J[3].x), J[3].yz) - J[1];
  d = smin(d, cap(s, vec3(0, 3.6, -.3), joint - vec3(uArm * .5, .1, 0), uNeck * .95, uArm * .95), 2.2);
  d = smin(d, cap(p, J[1] + vec3(0, 2.4, -.3), J[2], uNeck * 1.35, uNeck), 1.6);
  d = smin(d, ell(h - vec3(0, 5.4, 0), vec3(uWaist, 5.8, uWaist * .74)), 2.6);
  d = smin(d, ell(h - vec3(0, -.4, 0), vec3(uHip, 4.8, uHip * .74)), 2.6);
  // Glúteos
  d = smin(d, length(vec3(abs(h.x), h.yz) - vec3(uHip * .46, -1.6, -uHip * .38)) - uHip * .46, 1.8);
  if (uBelly > 0.) d = smin(d, ell(h - vec3(0, 4.2, uBelly * .42), vec3(uHip * .7 + uBelly * .36, 5.6, uHip * .6 + uBelly * .34)), 3.);
  if (uBust > 0.) d = smin(d, ell(s - vec3(uChest * .42, -1.7, uChest * .5), vec3(1.5, 1.7, 1.3) + uBust * .5), 1.8);
  return d;
}

float legs(vec3 p, float room, float straight) {
  float d = 1e3;
  for (int i = 0; i < 2; i++) {
    vec3 hip = J[9 + i * 3], knee = J[10 + i * 3], ankle = J[11 + i * 3];
    float thin = uLeg * .3 + .45;
    float thigh = cap(p, hip, knee, uLeg * 1.14, mix(uLeg * .72, uLeg * .95, straight));
    float shin = cap(p, knee, ankle, mix(uLeg * .68, uLeg * .95, straight), mix(thin, uLeg * .95, straight));
    // Panturrilha
    shin = smin(shin, cap(p, mix(knee, ankle, .16) - vec3(0, 0, .5), mix(knee, ankle, .42) - vec3(0, 0, .45), uLeg * .7, uLeg * .58), 1.4);
    d = min(d, smin(thigh, shin, 1.2) - room);
  }
  return d;
}

float foot(vec3 p, int i) {
  vec3 ankle = J[11 + i * 3], toe = J[15 + i], heel = ankle - vec3(0, 1.75, .3);
  float side = i == 0 ? 1. : -1.;
  float d = smin(length(p - heel) - 1.45, cap(p, ankle, mix(heel, toe, .68), 1.25, 1.2), 1.4);
  d = smin(d, ell(p - mix(heel, toe, .78) + vec3(0, .25, 0), vec3(1.75, 1.05, 1.8)), 1.);
  // Dedos, do dedão (lado de dentro) ao mindinho
  for (int k = 0; k < 5; k++) {
    float t = float(k);
    vec3 at = toe + vec3(side * (-1.15 + t * .6), -.45 - t * .03, 1.15 - t * t * .09);
    d = smin(d, length(p - at) - (k == 0 ? .62 : .46), .35);
  }
  return max(d, .55 - p.y);
}

float arms(vec3 p) {
  float a = 1e3;
  vec3 ahead = vec3(0, .25, 1.);
  for (int i = 0; i < 2; i++) {
    int k = 3 + i * 3;
    vec3 dir = normalize(J[k + 2] - J[k + 1]);
    float arm = cap(p, J[k], J[k + 1], uArm * 1.08, uArm * .76);
    // Antebraço: mais grosso perto do cotovelo do que no punho
    arm = smin(arm, cap(p, J[k + 1], mix(J[k + 1], J[k + 2], .4), uArm * .74, uArm * .76), .5);
    arm = smin(arm, cap(p, mix(J[k + 1], J[k + 2], .4), J[k + 2], uArm * .74, uArm * .36 + .22), .5);
    // Mão: `across` vai do mindinho ao indicador, e `inner` é o lado da palma.
    vec3 across = normalize(ahead - dir * dot(ahead, dir));
    vec3 inner = cross(dir, across) * (i == 0 ? 1. : -1.);
    float size = .72 + uArm * .1;
    vec3 v = p - J[k + 2] - dir * 1.5 * size;
    float hand = ell(vec3(dot(v, dir), dot(v, across), dot(v, inner)), vec3(2.1, 1.55, .85) * size);
    arm = smin(arm, hand, 1.);
    vec3 knuckle = J[k + 2] + dir * 2.7 * size;
    for (int f = 0; f < 4; f++) {
      float at = float(f) - 1.5;
      vec3 root = knuckle + across * at * .8 * size;
      float reach = (2.3 - .32 * abs(at - .5)) * size;
      arm = smin(arm, cap(p, root, root + (dir + inner * .35 + across * at * .05) * reach, .5 * size, .46 * size), .5);
    }
    vec3 thumb = J[k + 2] + (dir * .9 + across * 1.) * size;
    arm = smin(arm, cap(p, thumb, thumb + (dir * .85 + across * .75 + inner * .5) * 1.7 * size, .55 * size, .5 * size), .5);
    a = min(a, arm);
  }
  return a;
}

float body(vec3 p) {
  float d = smin(torso(p), arms(p), .8);
  d = smin(d, cap(p, J[1] + (J[2] - J[1]) * .4, J[2] + vec3(0, uHeadY * .4, .2), uNeck, uNeck * .92), 1.);
  return smin(d, legs(p, 0., 0.), 1.2);
}

// ---------- Pano largo e calçado ----------

/** Até onde uma camisa larga se afasta do tronco: cai reta do peito para baixo. */
float looseTop(vec3 p) {
  vec3 c = p - J[1];
  vec2 wide = vec2(max(uChest, max(uWaist, uHip)), max(uChest * .74, max(uWaist * .8, uHip * .84)) + uBust * .4) * 1.04;
  float tube = (length(vec2(c.x, c.z - uBelly * .12) / wide) - 1.) * wide.y;
  return smin(smin(torso(p), legs(p, 0., 0.), 1.2), max(tube, c.y + 1.), 2.) - .6;
}

/** Contorno da sola visto de cima: mais largo na frente do que no calcanhar. */
float solePlan(vec3 p, int i, float grow) {
  vec3 heel = J[11 + i * 3], toe = J[15 + i];
  vec2 a = heel.xz - vec2(0, .3), b = toe.xz + vec2(0, .1), v = p.xz - a, d = b - a;
  float t = clamp(dot(v, d) / dot(d, d), 0., 1.);
  return length(v - d * t) - mix(1.5, 1.95, t) - grow;
}

void addShoes(inout vec2 m, vec3 p) {
  for (int i = 0; i < 2; i++) {
    vec3 ankle = J[11 + i * 3], toe = J[15 + i], heel = ankle - vec3(0, 1.75, .3);
    float side = i == 0 ? 1. : -1.;
    vec3 inner = toe + vec3(-side * .75, .15, .55);
    // O pé, quando aparece. No tênis ele fica todo escondido.
    if (uShoe > 0) add(m, foot(p, i), SKIN);
    if (uShoe == 0) {
      float d = smin(foot(p, i), cap(p, heel, toe, 1.75, 1.7), .8) - .28;
      d = smin(d, cap(p, ankle + vec3(0, .1, -.1), mix(ankle, toe, .45) + vec3(0, .1, 0), 1.45, 1.15), .7);
      d = max(d, p.y - ankle.y - .7);
      add(m, max(d, .75 - p.y), CLOTH);
      add(m, max(max(solePlan(p, i, .35), p.y - .95), .1 - p.y), SOLE);
    } else if (uShoe == 1) {
      // Sapatilha: aberta em cima, com um lacinho
      float d = smin(foot(p, i), cap(p, heel, toe, 1.4, 1.5), .6) - .16;
      d = max(d, -ell(p - ankle - vec3(0, .5, 1.5), vec3(1.7, 3., 3.1)));
      vec3 bow = toe + vec3(0, 1.2, .1);
      d = min(d, min(ell(vec3(abs(p.x - bow.x) - .5, p.y - bow.y, p.z - bow.z), vec3(.55, .38, .32)), length(p - bow) - .3));
      add(m, max(max(d, p.y - ankle.y + .7), .42 - p.y), CLOTH);
      add(m, max(max(solePlan(p, i, .05), p.y - .5), .1 - p.y), SOLE);
    } else if (uShoe == 2) {
      // Chinelo: sola e duas tiras que nascem entre os dedos
      add(m, max(max(solePlan(p, i, .3), p.y - .75), .1 - p.y), SOLE);
      vec3 rise = mix(heel, toe, .72) + vec3(-side * .2, 1.35, 0);
      vec3 back = mix(heel, toe, .3);
      float d = cap(p, inner, rise, .3, .38);
      d = min(d, cap(p, rise, vec3(back.x - 1.75, .9, back.z), .38, .34));
      d = min(d, cap(p, rise, vec3(back.x + 1.75, .9, back.z), .38, .34));
      // A tira acompanha o peito do pé, em vez de atravessá-lo.
      d = smin(d, max(foot(p, i) - .32, max(d - .5, -d - 9.)), .2);
      add(m, max(d, .5 - p.y), CLOTH);
    }
  }
}

void addFood(inout vec2 m, vec3 p) {
  const float SMALL = .62; // proporcional às mãos
  vec3 f = p / SMALL - vec3(0, 2.4, 2.6);
  add(m, max(ell(f - vec3(0, .8, 0), vec3(5., 4., 5.)), .8 - f.y) * SMALL, BREAD);
  add(m, ell(f - vec3(0, .3, 0), vec3(5.5, .9, 5.5)) * SMALL, LEAF);
  add(m, ell(f - vec3(0, -.8, 0), vec3(5., 1.2, 5.)) * SMALL, MEAT);
  add(m, ell(f - vec3(0, -2.2, 0), vec3(4.8, 1.5, 4.8)) * SMALL, BREAD);
}

void main() {
  vec3 p = uOrigin + vec3(gl_FragCoord.xy - .5, uSlice) * uCell;
  vec2 m = vec2(1e3, 0.);
  if (uPart == 0) addHead(m, p);
  else if (uPart == 1) add(m, body(p), SKIN);
  else if (uPart == 2) add(m, hairShape(p) * .85, HAIR);
  else if (uPart == 4) addFood(m, p);
  else if (uPart == 5) add(m, smin(torso(p), legs(p, 0., 0.), 1.2), SKIN);
  else if (uPart == 6) add(m, looseTop(p), SKIN);
  else if (uPart == 7) add(m, legs(p, .55, 1.), SKIN);
  else addShoes(m, p);
  color = vec4(m.x);
}
