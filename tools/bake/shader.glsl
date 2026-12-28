#version 300 es
// Boneco 3D descrito por fórmulas de distância (SDF) e fotografado por ray marching.
// Roda só no PC de desenvolvimento, em "npm run bake". O jogo usa as imagens prontas.
precision highp float;

uniform vec2 uSize;        // tamanho do quadro, em unidades
uniform float uScale;      // pixels por unidade
uniform float uGround;     // altura do chão dentro do quadro
uniform int uPass;         // 0 = luz, 1 = máscara de cores
uniform bool uSleep, uFood, uShadow;
uniform vec3 J[17];        // juntas do esqueleto, já no mundo
uniform mat3 uBody, uHead; // mundo -> corpo, mundo -> cabeça
uniform vec3 uHeadPos;
uniform vec3 uHeadScale;
uniform float uJaw, uChest, uHip, uBelly, uArm, uLeg, uBreath;
uniform float uEyeOpen, uBrowTilt, uBrowY, uSmile, uMouthOpen;
uniform vec2 uGaze;
uniform int uHair;         // 0 curto, 1 comprido, 2 cacheado, 3 coque
uniform int uKind;         // 0 guloso, 1 preguiçoso, 2 sociável, 3 ranzinza
uniform int uMode;         // 0 = foto, 1 = campo de distância, para gerar a malha
uniform float uOnly;       // modo 1: só este material (0 = todos)
uniform int uPart;         // modo 1: 0 = tudo, 1 = só a cabeça, 2 = só o corpo
uniform vec3 uOrigin;
uniform float uCell, uSlice;
out vec4 color;

const float SKIN = 1., HAIR = 2., SHIRT = 3., PANTS = 4., SHOE = 5., EYE = 6., BELT = 7.,
  BREAD = 8., LEAF = 9., MEAT = 10., PILLOW = 11., SOLE = 12., BROW = 13.;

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
  if (uMode == 1 && uOnly > 0. && id != uOnly) return;
  if (d < m.x) m = vec2(d, id);
}

const vec3 EYE_AT = vec3(4.2, 1.2, 6.9);
vec3 headSpace(vec3 p) { return uHead * (p - uHeadPos) / uHeadScale; }

float hairShape(vec3 q) {
  float shell = ell(q - vec3(0, 2.6, -1.6), vec3(11.9, 11.7, 11.5));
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
  float groove = uHair == 1
    ? .2 * sin(atan(q.x, q.z + 3.) * 22. + sin(q.y * .25) * 1.2)
    : .22 * sin(atan(q.x + 3., q.y + 6.) * 30. + q.z * .25);
  if (uHair == 1) {
    d = smin(shell, ell(q - vec3(0, -6., -5.), vec3(11.8, 14., 7.5)), 5.);
    d = max(d, -window);
    d = smin(d, ell(q - vec3(-4.5, 8.8, 6.2), vec3(6.5, 3., 3.6)), 2.);
    d = smin(d, ell(q - vec3(5.5, 8.4, 5.6), vec3(5., 3., 3.6)), 2.);
  } else {
    d = max(max(shell, -window), -6. - q.y);
    if (uHair == 0) {
      d = smin(d, cap(q, vec3(-6., 8.6, 6.), vec3(4., 13., 7.5), 2.6, 3.2), 2.5);
      d = smin(d, cap(q, vec3(-2., 11., 3.), vec3(8., 12.6, 4.5), 3., 2.), 2.5);
    } else {
      d = smin(d, ell(q - vec3(0, 9.2, 5.2), vec3(8., 3., 4.)), 3.);
      d = min(d, length(q - vec3(0, 10., -10.)) - 5.6);
      d = min(d, length(q - vec3(0, 7.6, -7.6)) - 5.);
    }
  }
  return d + groove;
}

void addHead(inout vec2 m, vec3 p) {
  float unit = min(uHeadScale.x, min(uHeadScale.y, uHeadScale.z));
  vec3 q = headSpace(p);
  float bound = (length(q - vec3(0, 0, -2.)) - 24.) * unit;
  if (bound > 2. && uMode == 0) { add(m, bound, SKIN); return; }

  vec3 s = vec3(abs(q.x), q.yz);
  float d = ell(q - vec3(0, 1.5, -.5), vec3(10.8, 10.8, 10.4));
  d = smin(d, ell(q - vec3(0, -4.6, 1.), vec3(8.4 + uJaw, 6.8, 8.2)), 5.);
  d = smin(d, ell(q - vec3(0, -2.4, 10.4), uKind == 3 ? vec3(2.7, 2.3, 2.7) : vec3(2., 1.8, 2.2)), 1.4);
  d = smin(d, ell(s - vec3(11., -1.4, -.8), vec3(1.7, 3., 2.3)), 1.2);
  // Olhos saltados e pálpebras
  vec3 e = s - EYE_AT;
  float lid = length(e) - 4.15;
  float edge = mix(-3.9, 3.2, uEyeOpen) + uBrowTilt * e.x * .22 * step(.2, uEyeOpen);
  d = min(d, max(lid, edge - e.y));
  d = min(d, max(lid, e.y + 3.1));
  add(m, d * unit, SKIN);
  add(m, (length(e) - 3.85) * unit, EYE);
  float thick = uKind == 3 ? 1.45 : .95;
  add(m, cap(s, vec3(1.9, uBrowY - uBrowTilt, 9.4), vec3(7.6, uBrowY + uBrowTilt * .5 - .6, 7.), thick, thick * .6) * unit, BROW);
  add(m, hairShape(q) * unit * .85, HAIR);
}

vec2 map(vec3 p) {
  vec2 m = vec2(1e3, 0.);
  if (uPart != 2) addHead(m, p);
  if (uPart == 1) return m;
  if (uSleep) {
    add(m, ell(p - vec3(-18.5, 4., 0), vec3(12.5, 4.6, 12.)), PILLOW);
    float b = cap(p, vec3(-3., 6., 0), vec3(26., 4.5, 0), 7. + uBreath, 4.5);
    b = smin(b, ell(p - vec3(4., 7., 0), vec3(9., 6. + uBelly * .55 + uBreath, 9.)), 5.);
    b = smin(b, ell(p - vec3(26., 6., 1.), vec3(3.6, 6., 6.)), 3.);
    b = smin(b, ell(p - vec3(10., 1., 0), vec3(20., 3.5, 11.)), 4.);
    b += .22 * sin(p.x * .9 + p.z * .5) * smoothstep(-2., 8., p.x);
    add(m, max(b, -p.y) * .85, SHIRT);
    // Mãozinha para fora do cobertor
    add(m, ell(p - vec3(1., 13.5 + uBelly * .4 + uBreath, 7.), vec3(3.2, 2.2, 2.6)), SKIN);
    return m;
  }

  // Tronco
  vec3 c = uBody * (p - J[1]), h = uBody * (p - J[0]);
  float t = cap(p, J[1], J[0], uChest * .86, uHip * .9);
  t = smin(t, ell(c, vec3(uChest * 1.12, uChest * .8, uChest * .82)), 4.);
  t = smin(t, ell(h - vec3(0, 5., uBelly * .34), vec3(uHip + uBelly * .32, 7.5, uHip * .85 + uBelly * .32)), 4.);
  // Mangas
  for (int i = 0; i < 2; i++) {
    int k = 3 + i * 3;
    vec3 end = mix(J[k], J[k + 1], uKind == 1 ? 1. : .72);
    t = smin(t, cap(p, J[k], end, uArm * 1.35, uArm * 1.45), 2.2);
    if (uKind == 1) t = smin(t, cap(p, J[k + 1], mix(J[k + 1], J[k + 2], .72), uArm * 1.4, uArm * 1.35), 1.5);
  }
  if (uKind == 1) t = smin(t, ell(c - vec3(0, 5., -3.5), vec3(6.5, 3.4, 4.6)), 1.5); // capuz
  // Barra reta da camisa, solta por cima da calça
  float hem = -1.6 - h.y;
  t = max(t, hem) - .25;
  add(m, t, SHIRT);

  // Calça
  float g = ell(h - vec3(0, -.8, 0), vec3(uHip * 1.0, 4.6, uHip * .86));
  for (int i = 0; i < 2; i++) {
    int k = 9 + i * 3;
    float leg = min(cap(p, J[k], J[k + 1], uLeg * 1.2, uLeg), cap(p, J[k + 1], J[k + 2], uLeg, uLeg * .95));
    g = smin(g, leg, 2.);
    vec3 heel = J[k + 2] - vec3(0, 1.4, 0), toe = J[15 + i];
    float shoe = smin(cap(p, heel, toe, 2.7, 3.), length(p - toe) - 3.1, 1.5);
    add(m, max(shoe, -(p.y - min(heel.y, toe.y) + 2.)), SHOE);
    add(m, max(shoe - .35, p.y - min(heel.y, toe.y) + 1.2), SOLE);
  }
  add(m, g, PANTS);

  // Pescoço, braços e mãos
  float a = cap(p, J[1], J[2], 3.2, 3.);
  for (int i = 0; i < 2; i++) {
    int k = 3 + i * 3;
    vec3 dir = normalize(J[k + 2] - J[k + 1]);
    vec3 palm = J[k + 2] + dir * 1.2;
    float arm = min(cap(p, J[k], J[k + 1], uArm, uArm * .95), cap(p, J[k + 1], J[k + 2], uArm * .95, uArm * .8));
    arm = smin(arm, length(p - palm) - 2.7, 1.2);
    vec3 inward = normalize(cross(dir, uBody[1]) + vec3(0, .6, .5));
    arm = smin(arm, cap(p, palm, palm + inward * 3.2, 1.1, .9), .8);
    arm = smin(arm, cap(p, palm, palm + dir * 3., 1.9, 1.5), .8);
    a = min(a, arm);
  }
  add(m, a, SKIN);

  if (uFood) {
    vec3 f = p - (J[5] + J[8]) * .5 - transpose(uBody) * vec3(0, 2.4, 2.6);
    add(m, max(ell(f - vec3(0, .8, 0), vec3(5., 4., 5.)), .8 - f.y), BREAD);
    add(m, ell(f - vec3(0, .3, 0), vec3(5.5, .9, 5.5)), LEAF);
    add(m, ell(f - vec3(0, -.8, 0), vec3(5., 1.2, 5.)), MEAT);
    add(m, ell(f - vec3(0, -2.2, 0), vec3(4.8, 1.5, 4.8)), BREAD);
  }
  return m;
}

vec3 normalAt(vec3 p) {
  vec2 e = vec2(.06, 0);
  return normalize(vec3(
    map(p + e.xyy).x - map(p - e.xyy).x,
    map(p + e.yxy).x - map(p - e.yxy).x,
    map(p + e.yyx).x - map(p - e.yyx).x));
}
float softShadow(vec3 p, vec3 l) {
  float r = 1., t = .6;
  for (int i = 0; i < 70; i++) {
    float d = map(p + l * t).x;
    r = min(r, 5. * d / t);
    t += clamp(d * .5, .15, 3.);
    if (r < .01 || t > 60.) break;
  }
  return smoothstep(0., 1., r);
}
float occlusion(vec3 p, vec3 n) {
  float o = 0., w = 1.;
  for (int i = 1; i <= 5; i++) {
    float h = float(i) * 1.1;
    o += (h - map(p + n * h).x) * w;
    w *= .65;
  }
  return clamp(1. - o * .13, 0., 1.);
}

/** Cor própria do material. Pele, cabelo e roupa ficam brancos: a cor entra no jogo. */
vec3 albedo(inout float id, vec3 p, out float gloss) {
  gloss = .12;
  if (id == SKIN) {
    gloss = .16;
    vec3 q = headSpace(p);
    if (length(q) > 16. || q.z < 2.) return vec3(1);
    // Linha dos cílios
    vec3 e = vec3(abs(q.x), q.yz) - EYE_AT;
    if (length(e) < 4.4 && e.z > 0.) {
      float edge = mix(-3.9, 3.2, uEyeOpen) + uBrowTilt * e.x * .22 * step(.2, uEyeOpen);
      if (uEyeOpen < .1) { if (abs(e.y + 1.9 - e.x * e.x * .1) < .5 && abs(e.x) < 3.3) return vec3(.12, .07, .06); }
      else if (e.y > edge - .1 && e.y - edge < .6) return vec3(.16, .1, .09);
    }
    vec3 tint = vec3(1);
    vec2 cheek = vec2(abs(q.x) - 6.6, q.y + 3.6);
    tint = mix(tint, vec3(1., .72, .68), .75 * exp(-dot(cheek, cheek) * .16));
    tint = mix(tint, vec3(1., .8, .76), .6 * smoothstep(3., 1., length(q - vec3(0, -2.4, 12.))));
    vec2 k = vec2(q.x, q.y + 6.7);
    float curve = k.y - uSmile * (k.x * k.x * .11 - .7);
    if (uMouthOpen > .05) {
      vec2 o = vec2(k.x / 3.7, (k.y + .3 - uSmile * k.x * k.x * .06) / (.4 + uMouthOpen * 2.6));
      if (dot(o, o) < 1.) {
        id = MEAT;
        gloss = .1;
        if (o.y > .45 && uSmile > .3) return vec3(1., .98, .95);
        return o.y < -.35 ? vec3(.85, .3, .3) : vec3(.28, .05, .06);
      }
    } else if (abs(k.x) < 3.9 && abs(curve) < .42) {
      return vec3(.42, .25, .24);
    }
    return tint;
  }
  if (id == HAIR) { gloss = .42; return vec3(1); }
  if (id == BROW) { gloss = .1; return vec3(.72); }
  if (id == SHIRT) {
    gloss = .04;
    if (uSleep) return p.x < 0. ? vec3(1.32) : vec3(1);
    vec3 c = uBody * (p - J[1]);
    if (uKind == 0 && c.y < 1. && abs(fract(c.y / 6.) - .5) < .17) return vec3(1.38);
    if (uKind == 2 && c.z > 0. && abs(c.y + 5.) < 1.6) return vec3(1.38);
    if (uKind == 3 && abs(abs(c.x) - 5.) < 1.1 && abs(c.x) < uChest) { id = BELT; return vec3(.2, .13, .1); }
    return vec3(1);
  }
  if (id == PANTS) {
    vec3 h = uBody * (p - J[0]);
    if (h.y > 1.6) return vec3(.13, .07, .04);
    return uKind == 1 ? vec3(.085, .09, .12) : uKind == 3 ? vec3(.22, .15, .1) : vec3(.075, .13, .29);
  }
  if (id == SHOE) { gloss = .3; return uKind == 3 ? vec3(.09, .045, .03) : uKind == 1 ? vec3(.62, .64, .68) : vec3(.6, .07, .05); }
  if (id == SOLE) return vec3(.8, .77, .7);
  if (id == EYE) {
    gloss = 1.;
    vec3 q = headSpace(p);
    float side = sign(q.x);
    vec3 n = normalize(vec3(abs(q.x), q.yz) - EYE_AT);
    n.x *= side;
    vec3 look = normalize(vec3(uGaze, 1.));
    float a = dot(n, look);
    if (dot(n, normalize(look + vec3(-.24, .3, 0))) > .984) return vec3(3.);
    if (a > .945) return vec3(.012);
    if (a > .83) return mix(vec3(.16, .07, .025), vec3(.5, .25, .08), smoothstep(.93, .84, a) * step(n.y, look.y + .1) + .15);
    return vec3(.93, .93, .95);
  }
  if (id == BREAD) { gloss = .3; return vec3(.78, .42, .13); }
  if (id == LEAF) return vec3(.2, .55, .08);
  if (id == MEAT) return vec3(.22, .08, .04);
  if (id == PILLOW) return vec3(.88, .9, .96);
  return vec3(.2);
}

/** Devolve cor e cobertura de um raio. */
vec4 trace(vec2 at) {
  const float TILT = .13; // câmera levemente de cima
  vec3 rd = vec3(0, -sin(TILT), -cos(TILT));
  vec3 up = vec3(0, cos(TILT), -sin(TILT));
  vec3 ro = vec3(at.x, 0, 0) + up * at.y - rd * 80.;
  float t = 0.;
  vec2 m = vec2(1., 0.);
  for (int i = 0; i < 140; i++) {
    m = map(ro + rd * t);
    if (m.x < .02 || t > 170.) break;
    t += m.x * .8;
  }
  if (t > 170. || m.x > .2) {
    if (uPass == 1 || !uShadow) return vec4(0);
    float w = uSleep ? 30. : 15.;
    float s = length(vec2(at.x / w, (at.y + .2) / 3.4));
    return vec4(0, 0, 0, .42 * smoothstep(1., .1, s));
  }

  vec3 p = ro + rd * t, n = normalAt(p);
  float id = m.y, gloss;
  vec3 base = albedo(id, p, gloss);
  bool dyed = id == SKIN || id == HAIR || id == SHIRT || id == BROW;
  if (uPass == 1) {
    return vec4(id == SKIN ? 1. : 0., id == HAIR || id == BROW ? 1. : 0., id == SHIRT ? 1. : 0., 1.);
  }

  // Três luzes de estúdio: principal quente, preenchimento frio e contorno por trás.
  vec3 key = normalize(vec3(-.5, .75, .75)), rim = normalize(vec3(.8, .45, -.6));
  float shadow = softShadow(p + n * .3, key), ao = occlusion(p, n);
  float nl = dot(n, key);
  vec3 lit;
  if (id == SKIN) {
    // A luz entra na pele e sai avermelhada: a passagem para a sombra fica quente.
    vec3 wrap = vec3(.5, .24, .18);
    lit = max((vec3(nl) + wrap) / (1. + wrap), 0.) * mix(vec3(.45, .22, .18), vec3(1), shadow);
  } else {
    lit = vec3(max((nl + .12) / 1.12, 0.) * mix(.12, 1., shadow));
  }
  vec3 light = lit * vec3(1.02, .95, .86) * .82;
  light += ao * mix(vec3(.2, .16, .17), vec3(.3, .33, .42), n.y * .5 + .5) * .75;
  light += ao * max(dot(n, normalize(vec3(.8, .1, .7))), 0.) * vec3(.1, .12, .17);
  float fresnel = pow(1. - max(dot(n, -rd), 0.), 3.);
  float edge = fresnel * max(dot(n, rim) + .35, 0.) * ao;
  vec3 halfway = normalize(key - rd);
  float spec = gloss * pow(max(dot(n, halfway), 0.), mix(14., 90., gloss * gloss)) * shadow + edge * .55;

  if (dyed) {
    // 0 a 0,7: sombra até a cor cheia. 0,7 a 1: da cor cheia até o branco (brilho).
    vec3 tone = pow(min(light * min(base, 1.), 1.), vec3(1. / 2.2)) * .7;
    float white = clamp(spec * .8 + max(base.r - 1., 0.) * 1.6 * light.g, 0., 1.);
    return vec4(tone + white * .3, 1.);
  }
  return vec4(pow(clamp(base * light + spec * .6, 0., 1.), vec3(1. / 2.2)), 1.);
}

void main() {
  if (uMode == 1) {
    color = vec4(map(uOrigin + vec3(gl_FragCoord.xy - .5, uSlice) * uCell).x);
    return;
  }
  const int N = 4; // 16 amostras por pixel, para bordas lisas
  vec4 sum = vec4(0);
  for (int y = 0; y < N; y++) for (int x = 0; x < N; x++) {
    vec2 pixel = gl_FragCoord.xy + (vec2(x, y) + .5) / float(N) - .5;
    vec2 at = vec2(pixel.x / uScale - uSize.x * .5, uGround - pixel.y / uScale);
    vec4 s = trace(at);
    sum += vec4(s.rgb * s.a, s.a);
  }
  color = sum.a > 0. ? vec4(sum.rgb / sum.a, sum.a / float(N * N)) : vec4(0);
}
