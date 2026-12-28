#version 300 es
// Peças do aquário em 3D, mobiliadas com objetos de tamanho normal (os Reds é que
// encolheram). Roda só em "npm run bake:rooms".
// Coordenadas: x = 0 no meio da peça, y = altura do piso; z negativo vai para o fundo.
// Nas salas, os Reds andam de z = uAisle (junto ao vidro) até os móveis.
precision highp float;

uniform vec2 uSize;      // tamanho da imagem, em unidades do jogo
uniform float uScale;    // pixels por unidade
uniform vec2 uOffset;    // canto do ladrilho, em pixels
uniform int uPiece;      // 0 dormitório, 1 festa, 2 cozinha, 3 poço, 4 frente do cano, 5 cascalho
uniform float uHalf;     // salas: do meio até o lado de dentro da parede
uniform float uAt[12];   // onde fica cada móvel: ver furnitureOf, em bake-rooms.mjs
uniform vec3 uAmbient;   // luz da sala: ver roomLights.ts
uniform vec3 uLampAt[3];
uniform vec3 uLampTint[3];
uniform float uLampReach[3];
uniform float uAisle;    // piso livre na frente dos móveis (0 nas peças avulsas)
uniform vec2 uEye;       // posição da câmera: lado e altura
uniform highp int uMode;       // 0 = foto, 1 = campo de distância dos móveis, 2 = textura da malha
uniform vec3 uOrigin;    // modo 1: canto do volume amostrado
uniform float uCell;     // modo 1: distância entre amostras
in vec3 vPoint;          // modo 2: ponto da malha
flat in vec3 vNormal;
flat in int vShell;      // modo 2: 1 = casca da sala, 0 = móvel
out vec4 color;

int room;
#define W uHalf
const float H = 190., SLAB = 40., BACK = -150., FRONT = 14.;
const float EYE_Z = 600.;
/** Porta lateral: distância do vidro, meia largura e altura. Ver rooms.ts. */
const vec3 DOOR_AT = vec3(100., 34., 98.);

const float WALL = 1., FLOOR = 2., SLABM = 3., WOOD = 4., CARD = 5., SPONGE = 6., COTTON = 7.,
  CLOTH = 8., DICE = 9., WAX = 10., FLAME = 11., PAPER = 12., METAL = 13., BLACK = 14., CONE = 15.,
  BULB = 16., MIRROR = 17., CD = 18., SCREEN = 19., CUP = 20., THREAD = 21., CAN = 22., BERRY = 23.,
  CHEESE = 24., COOKIE = 25., LEAF = 26., MAT = 27., COUNTER = 28., MATCH = 29., GRAVEL = 30.,
  BUTTON = 31., LAMP = 32., NIGHT = 33., STRIPE = 34., DOOR = 35., GLASS = 36.;

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float hash3(vec3 p) { return hash(p.xy + p.z * 17.17); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
}
float fbm(vec2 p) { return noise(p) * .55 + noise(p * 2.1 + 7.) * .3 + noise(p * 4.3 + 3.) * .15; }

float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
float box(vec3 p, vec3 b, float r) { vec3 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - r; }
float cyl(vec3 p, float h, float r, float e) { vec2 d = vec2(length(p.xz), abs(p.y)) - vec2(r, h) + e; return min(max(d.x, d.y), 0.) + length(max(d, 0.)) - e; }
float cylz(vec3 p, float h, float r, float e) { return cyl(p.xzy, h, r, e); }
float cap(vec3 p, vec3 a, vec3 b, float r) { vec3 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0., 1.)) - r; }
float ell(vec3 p, vec3 r) { float a = length(p / r), b = length(p / (r * r)); return b < 1e-5 ? -r.x : a * (a - 1.) / b; }
float torus(vec3 p, float R, float r) { return length(vec2(length(p.xz) - R, p.y)) - r; }
mat2 rot(float a) { return mat2(cos(a), -sin(a), sin(a), cos(a)); }
void add(inout vec2 m, float d, float id) {
  // Tapetes, CDs e quadros são finos: ficam pintados no piso e na parede, sem malha.
  if (uMode == 1 && (id == MAT || id == CD || id == PAPER || id == NIGHT)) return;
  if (d < m.x) m = vec2(d, id);
}

// ---------- Vidro entre os andares ----------
void glassBand(inout vec2 m, vec3 p, float front) {
  // Só nas fotos: no jogo 3D o vidro é desenhado à parte (Tank3D.ts).
  if (uMode == 0) add(m, box(p - vec3(0, -SLAB * .5, front), vec3(900., SLAB * .5 - 3., 1.), .1), GLASS);
}
/** Vidro grosso visto de lado, com as mesmas cores de Tank3D.ts. */
vec3 glassColor(vec3 p) {
  float y = (-3. - p.y) / (SLAB - 6.);
  vec3 c = mix(vec3(.37, .66, .67), vec3(.24, .5, .53), smoothstep(.13, .5, y) * smoothstep(1., .6, y));
  c = mix(c, vec3(.65, .86, .85), smoothstep(.13, .06, y) + smoothstep(.85, .94, y));
  c = mix(c, vec3(.91, 1., .98), smoothstep(.06, .0, y));
  // Emenda das placas, no meio do elevador (JOINT, em Tank3D.ts)
  float side = abs(p.x);
  if (uPiece == 4 && side < 9.) {
    if (side > 7.) return mix(vec3(.96, 1., .99), vec3(.65, .86, .85), y);
    if (side > 5.5) return vec3(.12, .28, .3);
    return side > 1. ? mix(vec3(.83, .85, .87), vec3(.48, .53, .55), y) : vec3(.14, .16, .18);
  }
  // Reflexos inclinados, longe das emendas entre uma foto e outra
  float along = p.x - p.y + W, at = mod(along, 230.);
  bool whole = along - at + 133. < 2. * W;
  float shine = smoothstep(60., 63., at) * smoothstep(98., 90., at) * .3
    + smoothstep(122., 125., at) * smoothstep(133., 130., at) * .2;
  if (uPiece < 3 && whole) c = mix(c, vec3(1), shine);
  return c;
}

// ---------- Casca da sala ----------
void shell(inout vec2 m, vec3 p) {
  add(m, p.z - BACK, WALL);
  // Paredes laterais, até o vidro, com o vão da porta. A folha fica recuada dentro da parede.
  float x = abs(p.x) - W;
  vec2 q = abs(vec2(p.z - uAisle + DOOR_AT.x, p.y)) - DOOR_AT.yz;
  float gap = max(q.x, q.y);
  add(m, max(max(max(-x, x - 20.), p.z - uAisle), -gap), WALL);
  add(m, max(max(5. - x, x - 9.), gap), DOOR);
  add(m, max(max(max(-1.5 - x, x), gap - 5.), -gap), WOOD);
  add(m, box(vec3(x - 10., p.y - H * .5, p.z - uAisle), vec3(12., H * .5 + 27., 3.), 1.2), WOOD);
  float back = -160., middle = (back + FRONT + uAisle) * .5, deep = FRONT + uAisle - middle;
  add(m, box(p - vec3(0, -SLAB * .5, middle), vec3(900., SLAB * .5, deep), 1.6), FLOOR);
  glassBand(m, p, FRONT + uAisle);
  add(m, box(p - vec3(0, H + SLAB * .5, middle), vec3(900., SLAB * .5, deep), 1.6), SLABM);
  add(m, box(p - vec3(0, 6., BACK), vec3(700., 6., 3.), 1.2), WOOD);
  add(m, box(p - vec3(0, H - 3., BACK), vec3(700., 4., 3.5), 1.2), WOOD);
}

// ---------- Elevador de cano de PVC ----------
const float PIPE = 44.;
/** Portas nas laterais. Entre elas sobra uma faixa fechada, de meia largura STRIP_HALF (rooms.ts). */
float doorway(vec3 p) {
  vec2 q = abs(vec2(abs(p.x) - 58., p.y - 49.)) - vec2(30., 51.) + 12.;
  return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - 12.;
}
float pipe(vec3 p) {
  return abs(length(p.xz) - PIPE) - 1.1;
}
/** Luva que emenda um cano no outro, na altura da laje. */
float collars(vec3 p) {
  vec2 q = abs(vec2(length(p.xz) - PIPE - 1.6, p.y + 7.)) - vec2(2.6, 6.2);
  return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .7;
}
/** Anel de vedação de borracha, logo acima da luva. */
float seal(vec3 p) { return length(vec2(length(p.xz) - PIPE - .8, p.y - .8)) - 1.3; }
vec3 pipeColor(vec3 p) {
  vec3 c = vec3(.84, .83, .78) * (.96 + .06 * noise(vec2(atan(p.x, p.z) * 14., p.y * .06)));
  // Impressão do fabricante ao longo do cano: tracinhos que lembram letras miúdas
  float line = step(abs(p.x - 15.), 1.7) * step(110., p.y) * step(p.y, 158.) * step(0., p.z);
  float letters = step(.38, hash(floor(vec2(p.x * 1.1, p.y * .8)))) * step(.25, fract(p.y / 9.));
  return mix(c, vec3(.12, .2, .38), line * letters * .8);
}
void shaft(inout vec2 m, vec3 p) {
  add(m, p.z + 75., WALL);
  add(m, max(58. - abs(p.x), p.z + 40.), WOOD);
  float slab = box(p - vec3(0, -SLAB * .5, -80.), vec3(900., SLAB * .5, 80. + FRONT), 1.6);
  add(m, slab, FLOOR);
  float back = max(pipe(p), p.z);
  add(m, back, STRIPE + 200.);
  add(m, max(collars(p), p.z), STRIPE + 200.);
}
// ---------- Dormitório ----------
void matchboxBed(inout vec2 m, vec3 p) {
  float bound = box(p - vec3(0, 28., 0), vec3(72., 34., 36.), 0.);
  if (bound > 12.) { add(m, bound, CARD); return; }
  float tray = box(p - vec3(0, 14., 0), vec3(58., 12., 27.), 1.);
  tray = max(tray, -box(p - vec3(0, 22., 0), vec3(55.5, 14., 24.5), 1.));
  add(m, tray, CARD);
  add(m, box(p - vec3(-61., 26., 0), vec3(2.4, 26., 29.), 1.2), CARD); // cabeceira
  float sponge = box(p - vec3(0, 20., 0), vec3(54., 9., 23.5), 4.);
  add(m, sponge + noise(p.xz * .7) * .5, SPONGE);
  add(m, smin(ell(p - vec3(-39., 33., 3.), vec3(13., 6.5, 17.)), ell(p - vec3(-36., 33., -8.), vec3(11., 6., 12.)), 5.) + noise(p.xy * .5 + p.z * .4) * .8, COTTON);
  float fold = sin(p.x * .22 + p.z * .1) * 1. + sin(p.z * .35 - p.x * .08) * .6;
  float cover = box(p - vec3(17., 25. , 1.), vec3(39., 7. , 27.5), 5.) - fold * .5;
  add(m, max(cover, 14. - p.y + fold * 1.5) * .8, CLOTH);
}
/** O mais próximo entre `count` móveis iguais, a partir da posição `first` de uAt. */
int nearest(float x, int first, int count) {
  int best = first;
  for (int i = first + 1; i < first + count; i++) if (abs(x - uAt[i]) < abs(x - uAt[best])) best = i;
  return best;
}
// Dormitório
#define CANDLE uAt[nearest(p.x, 6, 2)]
#define WINDOW vec2(uAt[8], 124.)
#define STAMPS uAt[9]
#define SHELF vec2(uAt[10], 116.)
#define PICTURE uAt[11]
// Festa
#define BALL vec3(uAt[nearest(p.x, 2, 2)], 150., -62.)
#define DISC uAt[nearest(p.x, 4, 2)]
#define PHONE vec2(uAt[6], 84.)
#define DRINK uAt[7]
#define BUTTONS uAt[8]
// Cozinha
#define FRIDGE uAt[0]
#define SINK uAt[1]
#define TABLE nearest(p.x, 2, 2)
#define CUTLERY uAt[4]
#define PLANT uAt[5]

void dormitory(inout vec2 m, vec3 p) {
  matchboxBed(m, vec3(p.x - uAt[nearest(p.x, 0, 6)], p.y, p.z + 100.));
  float candle = CANDLE;
  // Dado de criado-mudo com vela de aniversário
  vec3 d = p - vec3(candle, 13., -112.);
  d.xz = rot(.35) * d.xz;
  float dice = box(d, vec3(13.), 3.5);
  add(m, dice, DICE);
  vec3 c = p - vec3(candle, 26., -112.);
  add(m, cyl(c - vec3(0, 9., 0), 9., 3., .8), WAX);
  add(m, torus(c - vec3(0, .8, 0), 5., 1.2), METAL);
  add(m, ell(c - vec3(0, 23.5, 0), vec3(2., 5., 2.)), FLAME);
  // Janela redonda (tampinha) à esquerda e selos à direita
  vec3 w = p - vec3(WINDOW, BACK);
  add(m, torus(w.xzy, 27., 4.), METAL);
  add(m, cylz(w, 1., 26., .3), NIGHT);
  add(m, box(w, vec3(26., 1.1, 2.6), .5), METAL);
  add(m, box(w, vec3(1.1, 26., 2.6), .5), METAL);
  for (int i = 0; i < 3; i++) {
    vec3 k = p - vec3(STAMPS + float(i - 1) * 40., 124. + sin(float(i) * 2.) * 6., BACK + 1.);
    k.xy = rot(.09 * (float(i) - 1.)) * k.xy;
    add(m, box(k, vec3(15., 19., .9), .3), PAPER);
  }
  // Régua como prateleira, com livrinhos
  vec3 r = p - vec3(SHELF, BACK + 11.);
  add(m, box(r, vec3(48., 1.8, 11.), .6), SPONGE + 100.);
  float bk = clamp(floor((r.x + 40.) / 7.), 0., 9.);
  float bh = 9. + hash(vec2(bk, 3.)) * 7.;
  add(m, box(r - vec3(-36.5 + bk * 7., bh + 1.8, 0), vec3(3., bh, 7.5), .7) * .8, STRIPE);
  add(m, box(p - vec3(PICTURE, 128., BACK + 1.), vec3(24., 17., 1.), .4), PAPER);
  // Tapete acolchoado, onde os Reds deitam
  float rug = 2. * W / floor(W / 49. + .5);
  vec3 t = vec3(mod(p.x + W, rug) - rug * .5, p.y, p.z + 13.);
  float puff = .9 * sin(t.x * .2) * sin(t.z * .2);
  if (abs(p.x) < W + 1.) add(m, (box(t - vec3(0, .2, 0), vec3(rug * .5 - 3., 2.4, 22.), 2.) - puff * .4) * .8, MAT);
}

// ---------- Sala de festa ----------
void party(inout vec2 m, vec3 p) {
  // Caixas de som: a segunda é espelhada, para as duas olharem para o meio da sala
  int box_ = nearest(p.x, 0, 2);
  vec3 k = vec3(box_ == 0 ? uAt[0] - p.x : p.x - uAt[1], p.y - 50., p.z + 96.);
  k.xz = rot(-.28) * k.xz;
  float y = k.y > 14. ? 29. : -16.;
  float r = k.y > 14. ? 12. : 21.;
  vec3 c = k - vec3(0, y, 24.);
  add(m, torus(c.xzy, r, 2.4), METAL);
  // Cone para dentro: um pedaço de tigela dentro de um buraco na caixa
  float bowl = length(c - vec3(0, 0, r * .9)) - r * 1.3;
  add(m, max(box(k, vec3(30., 50., 24.), 4.), -bowl), BLACK);
  add(m, max(abs(bowl) - .8, c.z), CONE);
  add(m, ell(c - vec3(0, 0, -r * .34), vec3(r * .34, r * .34, r * .2)), CONE);
  // Bolas de Natal espelhadas
  vec3 b = p - BALL;
  add(m, length(b) - 21., MIRROR);
  add(m, cyl(b - vec3(0, 22.5, 0), 3., 5., 1.), METAL);
  add(m, cap(b, vec3(0, 25., 0), vec3(0, 42., 0), .7), METAL);
  // Pisca-pisca em varal
  float seg = 110., u = mod(p.x, seg) - seg * .5;
  float line = 160. + 20. * (u * u) / (seg * seg * .25) - 4.;
  add(m, length(vec2((p.y - line) * .82, p.z - BACK - 5.)) - .9, BLACK);
  float cell = clamp(floor(u / 18.3 + .5), -2., 2.);
  float ux = cell * 18.3, ly = 160. + 20. * (ux * ux) / (seg * seg * .25) - 4.;
  vec3 l = vec3(u - ux, p.y - ly, p.z - BACK - 5.);
  add(m, cap(l, vec3(0, -1., 0), vec3(0, -4., 0), 2.), BLACK);
  add(m, ell(l - vec3(0, -9., 0), vec3(3.1, 5.2, 3.1)) * .9, BULB);
  // CDs como pista de dança
  vec3 cd = p - vec3(DISC, .8, -62.);
  float disc = max(cyl(cd, .8, 74., .4), 11. - length(cd.xz));
  add(m, disc, CD);
  // Celular como telão
  vec3 t = p - vec3(PHONE, BACK + 7.);
  t.yz = rot(.05) * t.yz;
  add(m, box(t, vec3(66., 34., 4.), 3.8), BLACK);
  add(m, box(t - vec3(0, 0, 3.4), vec3(58., 30., 1.), .4), SCREEN);
  // Copo com cano e pilha de botões
  vec3 g = p - vec3(DRINK, 0., -118.);
  float rr = 19. + g.y * .1;
  float cup = (abs(length(g.xz) - rr) - 1.) * .95;
  cup = max(cup, abs(g.y - 32.) - 32.);
  cup = min(cup, max(length(g.xz) - rr, abs(g.y - 27.) - 26.));
  add(m, cup, CUP);
  add(m, torus(g - vec3(0, 64., 0), 25.4, 1.6), COTTON);
  add(m, cap(g, vec3(-6., 20., 0), vec3(15., 96., 4.), 3.2), STRIPE + 100.);
  for (int i = 0; i < 4; i++) {
    vec3 q = p - vec3(BUTTONS + sin(float(i) * 3.) * 2., 3.5 + float(i) * 6.6, -112.);
    float bt = min(cyl(q, 2.6, 17., 1.6), torus(q - vec3(0, 1.8, 0), 14.6, 1.8));
    vec2 h = abs(q.xz) - 4.;
    add(m, max(bt, 2. - length(h)), BUTTON);
  }
}

// ---------- Cozinha ----------
void spoolTable(inout vec2 m, vec3 p) {
  float bound = cyl(p - vec3(0, 40., 0), 48., 74., 0.);
  if (bound > 14.) { add(m, bound, WOOD); return; }
  add(m, cyl(p - vec3(0, 4., 0), 4., 30., 1.6), WOOD);
  add(m, cyl(p - vec3(0, 44., 0), 4., 62., 2.), WOOD);
  add(m, cyl(p - vec3(0, 24., 0), 17., 19. + .8 * sin(p.y * 2.4 + atan(p.x, p.z)), 1.), THREAD);
}
void strawberry(inout vec2 m, vec3 p) {
  float r = 14. * (1. - smoothstep(-2., 20., -p.y + 6.) * .55);
  float d = smin(ell(p - vec3(0, 4., 0), vec3(14., 11., 14.)), ell(p - vec3(0, -4., 0), vec3(10., 14., 10.)), 9.);
  add(m, d * .9, BERRY);
  float a = atan(p.z, p.x);
  float leaf = ell(p - vec3(0, 15., 0), vec3(13. * (.62 + .38 * cos(a * 6.)), 2., 13. * (.62 + .38 * cos(a * 6.))));
  add(m, leaf * .5, LEAF);
  add(m, cap(p, vec3(0, 15., 0), vec3(3., 22., 0), 1.4), LEAF);
}
void kitchen(inout vec2 m, vec3 p) {
  // Geladeira de latinha
  vec3 c = p - vec3(FRIDGE, 0, -98.);
  float r = 34. - 5. * smoothstep(92., 102., c.y) - 4. * smoothstep(6., 0., c.y);
  add(m, max(length(c.xz) - r, abs(c.y - 52.) - 51.) * .8, CAN);
  add(m, torus(c - vec3(0, 103., 0), 28., 1.8), METAL);
  add(m, box(vec3(c.x - 21., c.y - 62., c.z - 31.), vec3(2., 15., 2.4), 1.8), METAL);
  // Balcão no fundo, com dedal de pia
  vec3 b = p - vec3(SINK, 0, -124.);
  add(m, box(b - vec3(0, 24., 0), vec3(96., 24., 22.), 2.), COUNTER);
  add(m, box(b - vec3(0, 50., 1.), vec3(100., 3., 26.), 1.4), WOOD);
  float dx = clamp(floor(b.x / 48.), -2., 1.) * 48. + 24.;
  add(m, box(b - vec3(dx, 24., 22.), vec3(20., 17., 1.6), 1.), COUNTER);
  add(m, length(b - vec3(dx + 13., 32., 25.)) - 2.6, METAL);
  vec3 th = b - vec3(52., 65., 0);
  float tr = 15. - th.y * .16;
  add(m, max(max(length(th.xz) - tr, abs(th.y) - 12.), -(max(length(th.xz) - tr + 2., -9. - th.y))) * .9, METAL);
  add(m, min(cap(b, vec3(52., 53., -18.), vec3(52., 92., -18.), 2.2), cap(b, vec3(52., 92., -18.), vec3(52., 90., -3.), 2.2)), METAL);
  // Fogãozinho de lata com panela-tampinha
  add(m, cyl(b - vec3(-48., 55., 0), 2., 20., 1.), BLACK);
  add(m, cyl(b - vec3(-48., 65., 0), 8., 17., 1.5), CAN + 100.);
  add(m, ell(b - vec3(-48., 73., 0), vec3(17., 4., 17.)), METAL);
  add(m, length(b - vec3(-48., 78.5, 0)) - 2.8, BLACK);
  // Mesas de carretel e comida gigante
  int table = TABLE;
  vec3 t = p - vec3(uAt[table], 0, -84.);
  spoolTable(m, t);
  if (table == 2) {
    strawberry(m, t - vec3(-26., 63., 4.));
    vec3 q = t - vec3(24., 59., 0);
    q.xz = rot(.5) * q.xz;
    float wedge = max(box(q, vec3(24., 11., 17.), 1.5), dot(q, normalize(vec3(.62, 0, .8))) - 5.);
    wedge = max(wedge, -(length(q - vec3(-8., 4., 9.)) - 5.));
    wedge = max(wedge, -(length(q - vec3(-18., -3., 13.)) - 4.));
    add(m, wedge, CHEESE);
  } else {
    vec3 q = t - vec3(-22., 52., 2.);
    for (int i = 0; i < 3; i++) add(m, cyl(q - vec3(sin(float(i) * 2.) * 2., float(i) * 6.8, cos(float(i) * 3.)), 3., 23. - float(i), 2.6) + noise(q.xz * .4 + float(i) * 5.) * .7, COOKIE);
    vec3 u = t - vec3(30., 48., 4.);
    float mug = max(abs(length(u.xz) - 12.) - 1.1, abs(u.y - 12.) - 12.);
    mug = min(mug, max(length(u.xz) - 12., abs(u.y - 9.) - 9.));
    vec3 hd = u - vec3(14., 12., 0);
    mug = min(mug, length(vec2(length(hd.xy) - 6., hd.z)) - 1.6);
    add(m, mug, DICE + 100.);
  }
  // Luminárias de tampinha
  vec3 s = p - vec3(uAt[table], 161., -70.);
  float a = atan(s.z, s.x);
  float sr = 24. + 1.2 * sin(a * 21.) * smoothstep(3., -6., s.y);
  float shade = max(length(s.xz) - sr + 5. * smoothstep(-4., 7., s.y), abs(s.y) - 7.);
  shade = max(shade, -max(length(s.xz) - sr + 3., s.y - 4.));
  add(m, shade * .7, CAN + 100.);
  add(m, length(s - vec3(0, -3., 0)) - 6.5, LAMP);
  add(m, cap(s, vec3(0, 7., 0), vec3(0, 40., 0), .8), BLACK);
  // Colher e garfo pendurados, prateleira de palito com potes
  vec3 k = p - vec3(CUTLERY - 17., 104., BACK + 4.);
  float spoon = smin(cap(k, vec3(0, -34., 0), vec3(0, 24., 0), 2.2), ell(k - vec3(0, 36., 0), vec3(11., 16., 3.4)), 6.);
  add(m, spoon, METAL);
  vec3 f = k - vec3(34., 0, 0);
  float fork = smin(cap(f, vec3(0, -34., 0), vec3(0, 20., 0), 2.2), box(f - vec3(0, 25., 0), vec3(9.5, 5., 1.8), 1.7), 5.);
  float tine = clamp(floor(f.x / 5.6 + .5), -1., 1.) * 5.6;
  fork = min(fork, cap(f, vec3(tine, 26., 0), vec3(tine, 50., 0), 1.7));
  add(m, fork, METAL);
  // Vasinho de tampa de creme com planta de aquário
  vec3 v = p - vec3(PLANT, 0, -104.);
  add(m, cyl(v - vec3(0, 13., 0), 13., 20., 3.), DICE + 100.);
  for (int i = 0; i < 7; i++) {
    float an = float(i) * 2.4, h = 48. + 28. * hash(vec2(float(i), 1.));
    vec2 dir = vec2(cos(an), sin(an));
    float yy = clamp(v.y - 24., 0., h);
    vec2 bend = dir * (4. + yy * yy * .0055 + sin(yy * .12 + an) * 2.);
    float w = 5.5 * sin(3.1 * clamp(yy / h, .04, .98));
    vec3 lp = vec3(v.xz - bend, v.y - 24. - yy);
    lp.xy = rot(an) * lp.xy;
    add(m, (length(vec3(lp.x, lp.y * .32, lp.z)) - w * .34) * .55, LEAF);
  }
}

vec2 map(vec3 p) {
  vec2 m = vec2(1e4, 0.);
  if (uPiece == 3) { shaft(m, p); return m; }
  if (uPiece == 4) {
    add(m, max(max(pipe(p), -p.z), -doorway(p)), STRIPE + 200.);
    // O cano fica no fundo do vão: a borda do piso passa na frente dele
    add(m, box(p - vec3(0, -SLAB * .5, PIPE), vec3(900., SLAB * .5, 6.), 1.6), FLOOR);
    glassBand(m, p, PIPE + 6.);
    add(m, max(max(seal(p), -p.z), -doorway(p)), BLACK);
    // Borda do corte das portas
    add(m, max(length(vec2(doorway(p), length(p.xz) - PIPE)) - 1.5, -p.z) * .8, STRIPE + 200.);
    return m;
  }
  if (uPiece == 5) {
    vec2 c = floor(p.xy / 11.);
    vec2 f = p.xy - (c + .5) * 11. - (vec2(hash(c), hash(c + 9.)) - .5) * 3.5;
    add(m, ell(vec3(f, p.z), vec3(6.6, 5.8, 7.)) * .7, GRAVEL);
    add(m, p.z + 3., SLABM);
    return m;
  }
  if (uMode != 1) shell(m, p);
  if (room == 0) dormitory(m, p);
  else if (room == 1) party(m, p);
  else kitchen(m, p);
  return m;
}

vec3 normalAt(vec3 p) {
  vec2 e = vec2(.08, -.08);
  return normalize(e.xyy * map(p + e.xyy).x + e.yyx * map(p + e.yyx).x + e.yxy * map(p + e.yxy).x + e.xxx * map(p + e.xxx).x);
}
float march(vec3 ro, vec3 rd, float t, float far, out float id) {
  id = 0.;
  for (int i = 0; i < 220; i++) {
    vec2 m = map(ro + rd * t);
    if (m.x < .03) { id = m.y; return t; }
    t += m.x * .85;
    if (t > far) break;
  }
  if (t < far) id = map(ro + rd * t).y;
  return t;
}
float shadowTo(vec3 p, vec3 l, float far, float soft) {
  float r = 1., t = 1.5;
  for (int i = 0; i < 130; i++) {
    float d = map(p + l * t).x;
    r = min(r, soft * d / t);
    t += clamp(d * .35, .5, 8.);
    if (r < .01 || t > far) break;
  }
  return smoothstep(0., 1., r);
}
float occlusion(vec3 p, vec3 n) {
  float o = 0., w = 1.;
  for (int i = 1; i <= 6; i++) { float h = float(i * i) * .9; o += (h - map(p + n * h).x) / h * w; w *= .8; }
  return clamp(1. - o * .24, 0., 1.);
}

vec3 bulbColor(float x) {
  float i = mod(floor(x / 18.3 + .5), 4.);
  return i < 1. ? vec3(1., .28, .2) : i < 2. ? vec3(1., .78, .2) : i < 3. ? vec3(.25, .85, .45) : vec3(.3, .55, 1.);
}
vec3 wood(vec2 p, vec3 base) {
  float g = fbm(vec2(p.x * .035, p.y * .7) + fbm(p * .03) * 2.);
  return base * (.72 + .5 * g) * (.94 + .12 * noise(vec2(p.x * .3, p.y * 6.)));
}
vec3 fabric(float seed) {
  float i = mod(floor(seed), 4.);
  return i < 1. ? vec3(.62, .13, .12) : i < 2. ? vec3(.1, .34, .36) : i < 3. ? vec3(.7, .42, .1) : vec3(.3, .16, .42);
}

float bedIndex(float x) { return float(nearest(x, 0, 6)); }

/** Cor, brilho, reflexo e luz própria de cada material. */
vec3 material(float id, vec3 p, vec3 n, out float gloss, out float mirror, out vec3 glow) {
  gloss = .08; mirror = 0.; glow = vec3(0);
  if (id == STRIPE + 200.) { gloss = .55; return pipeColor(p) * .8; }
  if (id == CAN + 200.) { gloss = .8; mirror = .1; return p.y > -1. ? vec3(.75, .55, .16) : vec3(.7, .5, .14); }
  float alt = step(100., id);
  id = mod(id, 100.);
  if (id == WALL) {
    if (room < 3 && n.z > .5 && abs(p.x) > W) return wood(p.yx, room == 2 ? vec3(.5, .29, .13) : vec3(.25, .15, .12));
    if (room == 3) return vec3(.1, .2, .22) * (.8 + .3 * noise(p.xy * .05));
    vec2 u = abs(n.z) > .5 ? p.xy : vec2(p.z + 30., p.y);
    if (room == 0) {
      vec3 c = vec3(.07, .105, .235);
      if (p.y < 52.) { float g = abs(fract(u.x / 22.) - .5) * 22.; return wood(u.yx, vec3(.2, .16, .22)) * smoothstep(.2, 1.4, g); }
      if (p.y < 56.) return vec3(.26, .2, .26);
      vec2 cell = floor(u / 26.), f = (fract(u / 26.) - .5) * 26.;
      f += (vec2(hash(cell), hash(cell + 5.)) - .5) * 10.;
      float a = atan(f.x, f.y), star = length(f) * (1. + .32 * cos(a * 5.));
      return mix(c, vec3(.5, .46, .3), smoothstep(3., 2.2, star));
    }
    if (room == 1) {
      float s = smoothstep(.46, .5, abs(fract(u.x / 34.) - .5) * 2.);
      vec3 c = mix(vec3(.22, .06, .15), vec3(.145, .04, .12), s);
      vec2 f = fract(u / vec2(34., 34.)) - .5;
      return c + vec3(.12, .05, .05) * smoothstep(.13, .1, abs(f.x) + abs(f.y)) * (1. - s);
    }
    if (p.y < 112.) {
      gloss = .45;
      vec2 cell = floor(u / 16.), f = abs(fract(u / 16.) - .5);
      float grout = smoothstep(.485, .46, max(f.x, f.y));
      vec3 c = mod(cell.x + cell.y, 2.) < 1. ? vec3(.68, .6, .46) : vec3(.33, .47, .42);
      return mix(vec3(.3, .25, .19), c * (.9 + .16 * hash(cell)), grout);
    }
    if (p.y < 116.) return vec3(.42, .22, .1);
    float s = step(.5, fract(u.x / 26.));
    return mix(vec3(.62, .4, .17), vec3(.7, .5, .25), s);
  }
  if (id == FLOOR) {
    if (n.y < .5 || p.z > FRONT + uAisle - 2. || room == 3) return wood(p.xy, vec3(.34, .19, .1));
    if (room == 2) {
      gloss = .4; mirror = .13;
      vec2 cell = floor(p.xz / 30.), f = abs(fract(p.xz / 30.) - .5);
      vec3 c = mod(cell.x + cell.y, 2.) < 1. ? vec3(.6, .48, .32) : vec3(.32, .13, .08);
      return mix(vec3(.14, .1, .07), c * (.88 + .2 * hash(cell)), smoothstep(.49, .475, max(f.x, f.y)));
    }
    float row = floor(p.z / 15.);
    float off = hash(vec2(row, 2.)) * 90.;
    float cell = floor((p.x + off) / 90.);
    vec2 f = vec2(fract((p.x + off) / 90.) * 90., fract(p.z / 15.) * 15.);
    float gap = smoothstep(0., .9, min(min(f.x, 90. - f.x), min(f.y, 15. - f.y)));
    gloss = room == 1 ? .55 : .25; mirror = room == 1 ? .24 : .06;
    vec3 base = room == 1 ? vec3(.2, .085, .09) : vec3(.3, .18, .12);
    return wood(p.xz + cell * 37. + row * 11., base * (.8 + .4 * hash(vec2(cell, row)))) * mix(.25, 1., gap);
  }
  if (id == SLABM) return wood(p.xz, vec3(.3, .17, .1)) * (p.y < H + 1. ? .8 : 1.);
  if (id == WOOD) { gloss = .2; return wood(abs(n.y) > .6 ? p.xz : p.xy, room == 2 ? vec3(.62, .35, .15) : room == 1 ? vec3(.36, .16, .12) : vec3(.42, .26, .16)); }
  if (id == MATCH) { gloss = .15; return wood(p.yx, vec3(.75, .5, .25)); }
  if (id == CARD) {
    vec3 c = fabric(bedIndex(p.x) + 2.);
    if (n.z > .7 && p.y < 26. && p.z < -60.) {
      if (abs(p.y - 14.) < 7.) return vec3(.17, .08, .06) * (.7 + .6 * noise(p.xy * 1.6)); // lixa
      return mix(c, vec3(.75, .62, .4), .25);
    }
    return vec3(.6, .42, .25) * (.86 + .2 * noise(p.xy * vec2(.2, 2.)));
  }
  if (id == SPONGE) {
    if (alt > .5) { // régua
      gloss = .25;
      float tick = step(fract(p.x / 4.), .16) * step(abs(p.y - SHELF.y), mod(floor(p.x / 4.), 5.) < 1. ? 2. : .8);
      return mix(vec3(.75, .56, .2), vec3(.1), tick * step(.5, n.z));
    }
    return vec3(.82, .62, .18) * (.62 + .45 * smoothstep(.25, .55, noise(p.xy * .75 + p.z * .6)));
  }
  if (id == DOOR) { gloss = .35; return abs(p.y - 46.) < 2. ? vec3(.8, .7, .5) : vec3(.62, .3, .05); }
  if (id == COTTON) { gloss = .02; return vec3(.86, .87, .92); }
  if (id == CLOTH) {
    vec3 c = fabric(bedIndex(p.x) + 1.);
    float q = step(.5, fract(p.x / 13.)) + step(.5, fract((p.z + p.y) / 13.));
    return c * (.8 + .28 * q) * (.92 + .1 * sin(p.x * 3.) * sin(p.z * 3.));
  }
  if (id == MAT) {
    float i = floor(p.x / 98.) + 8.;
    vec2 u = vec2(p.x, p.z);
    vec3 c = mix(fabric(i + 1.), vec3(.35, .33, .42), .35);
    float seam = smoothstep(.04, .12, abs(fract(u.x / 15.7 + u.y / 15.7) - .5)) * smoothstep(.04, .12, abs(fract(u.x / 15.7 - u.y / 15.7) - .5));
    return c * mix(.6, 1., seam);
  }
  if (id == DICE) {
    gloss = .5;
    if (alt > .5) return room == 2 && abs(p.x - PLANT) < 22. && p.z < -80. ? vec3(.2, .42, .5) : (p.y > 64. && n.y > .8 ? vec3(.14, .06, .03) : vec3(.72, .2, .14));
    vec3 d = p - vec3(CANDLE, 13., -112.);
    d.xz = rot(.35) * d.xz;
    vec2 f = abs(d.z) > 12.5 ? d.xy : abs(d.x) > 12.5 ? d.zy : d.xz;
    float pip = min(length(abs(f) - 6.5), length(f));
    return mix(vec3(.05), vec3(.88, .86, .8), smoothstep(2., 2.6, pip));
  }
  if (id == WAX) return mix(vec3(.85, .82, .8), vec3(.75, .2, .28), step(.5, fract((p.y + atan(p.x, p.z) * 1.6) / 6.)));
  if (id == FLAME) { glow = vec3(3.2, 1.7, .5); return vec3(1); }
  if (id == PAPER) {
    vec2 u = p.xy * .11;
    bool stamp = abs(p.x - STAMPS) < 60.;
    vec3 a = fabric(floor((p.x - STAMPS) / 40. + .5) + 5.) * 1.2;
    float hill = step(p.y - 116., 7. * sin(p.x * .13) + 1.);
    vec3 c = mix(mix(vec3(.75, .55, .35), vec3(.4, .55, .65), clamp((p.y - 112.) / 24., 0., 1.)), a, hill);
    float cx = stamp ? STAMPS + clamp(floor((p.x - STAMPS) / 40. + .5), -1., 1.) * 40. : PICTURE;
    float half_ = stamp ? 12. : 21.;
    return abs(p.x - cx) > half_ || abs(p.y - (stamp ? 124. : 128.)) > (stamp ? 15. : 14.) ? vec3(.82, .78, .68) : c;
  }
  if (id == NIGHT) {
    vec2 w = p.xy - WINDOW;
    float moon = smoothstep(8.5, 7.8, length(w - vec2(8., 8.))) * smoothstep(7., 8., length(w - vec2(12., 10.)));
    float st = step(.965, hash(floor(w / 2.2)));
    glow = mix(vec3(.04, .1, .26), vec3(.1, .2, .42), clamp(.5 - w.y / 50., 0., 1.)) + moon * vec3(1.1, 1.05, .8) + st * .5;
    return vec3(.02);
  }
  if (id == METAL) { gloss = .9; mirror = .35; return vec3(.55, .54, .52); }
  if (id == BLACK) { gloss = .45; mirror = .05; return vec3(.035, .03, .045); }
  if (id == CONE) { gloss = .2; return vec3(.12, .11, .15) ; }
  if (id == BULB) { glow = bulbColor(p.x) * 1.5; return bulbColor(p.x); }
  if (id == MIRROR) {
    vec3 b = p - BALL;
    vec2 u = vec2(atan(b.x, b.z) * 6.5, asin(clamp(b.y / 21., -1., 1.)) * 6.5);
    vec2 f = abs(fract(u) - .5);
    float line = smoothstep(.49, .42, max(f.x, f.y));
    float h = hash(floor(u) + step(0., p.x) * 7.);
    gloss = 1.; mirror = .45 * line;
    glow = (vec3(.6, .35, .5) * pow(h, 5.) * 1.6) * line;
    return mix(vec3(.04), vec3(.45, .42, .5) * (.4 + h), line);
  }
  if (id == CD) {
    vec2 u = vec2(p.x - DISC, p.z + 62.);
    float r = length(u);
    if (r < 25.) { gloss = .8; mirror = .3; return vec3(.5, .5, .55); }
    float a = atan(u.y, u.x);
    vec3 rain = .5 + .5 * cos(6.283 * (vec3(0, .33, .67) + a * .64 + r * .006));
    gloss = .9; mirror = .3;
    return mix(vec3(.34, .33, .4), rain, .42) * (.94 + .06 * sin(r * 3.)) * pow(.5 + .5 * abs(cos(a * 2. + .6)), .7);
  }
  if (id == SCREEN) {
    vec2 u = p.xy - PHONE;
    float bar = floor(u.x / 7.);
    float h = 6. + 40. * pow(noise(vec2(bar * .55, 4.)), 1.3) * (1. - abs(u.x) / 90.);
    float on = step(abs(fract(u.x / 7.) - .5), .36) * step(u.y + 24., h) * step(-24., u.y) * step(abs(u.x), 50.) * step(.22, fract(u.y / 4.));
    glow = vec3(.05, .03, .12) + on * mix(vec3(.15, .85, .8), vec3(1., .25, .6), clamp((u.y + 24.) / 40., 0., 1.)) * 1.2;
    gloss = .8; mirror = .08;
    return vec3(.02);
  }
  if (id == CUP) {
    gloss = .4;
    float a = atan(p.x - DRINK, p.z + 118.);
    if (p.y > 52. && n.y > .7) return vec3(.55, .2, .05);
    return abs(p.y - 34. - sin(a * 5.) * 4.) < 5. ? vec3(.85, .75, .3) : vec3(.12, .42, .48);
  }
  if (id == STRIPE) {
    if (alt > .5) return mix(vec3(.85), vec3(.75, .1, .12), step(.5, fract((p.y + p.x) / 9.)));
    float k = floor((p.x - SHELF.x + 40.) / 7.);
    return fabric(k * 1.7) * 1.2 * (abs(p.y - SHELF.y - 8.) < 1. ? 1.8 : 1.);
  }
  if (id == THREAD) {
    vec3 c = room == 2 ? (TABLE == 2 ? vec3(.12, .4, .42) : vec3(.72, .2, .14)) : vec3(.6, .45, .28);
    return c * (.75 + .3 * sin(p.y * 4.));
  }
  if (id == CAN) {
    gloss = .85; mirror = .16;
    if (alt > .5) return p.y > 110. ? vec3(.62, .12, .08) : vec3(.7, .3, .1);
    float a = atan(p.x - FRIDGE, p.z + 98.);
    if (p.y > 94. || p.y < 6.) return vec3(.6);
    float wave = 48. + 9. * sin(a * 2.2 + .4);
    if (abs(p.y - 70.) < .6) return vec3(.08);
    return abs(p.y - wave) < 6. ? vec3(.88, .84, .75) : abs(p.y - wave) < 8.5 ? vec3(.85, .55, .12) : vec3(.12, .4, .44);
  }
  if (id == BERRY) {
    gloss = .6;
    vec3 q = p - vec3(uAt[2] - 26., 63., -80.);
    vec2 u = vec2(atan(q.x, q.z) * 3.4, q.y * .28);
    u.x += .5 * mod(floor(u.y), 2.);
    float seed = length((fract(u) - .5) * vec2(1.6, 1.));
    return mix(vec3(.9, .65, .2), vec3(.72, .035, .03), smoothstep(.13, .2, seed));
  }
  if (id == CHEESE) { gloss = .25; return vec3(.9, .6, .13); }
  if (id == COOKIE) {
    float chip = smoothstep(.62, .68, noise(p.xz * .22 + floor(p.y / 7.) * 3.));
    return mix(vec3(.62, .36, .14) * (.8 + .35 * noise(p.xz * .9 + p.y)), vec3(.09, .04, .02), chip);
  }
  if (id == LEAF) { gloss = .3; return mix(vec3(.07, .3, .08), vec3(.24, .5, .12), clamp(p.y / 110., 0., 1.)); }
  if (id == COUNTER) { gloss = .3; return vec3(.2, .4, .4) * (.92 + .1 * noise(p.xy * .2)); }
  if (id == BUTTON) { gloss = .5; return fabric(floor(p.y / 6.6)) * 1.5; }
  if (id == LAMP) { glow = vec3(2.6, 1.9, 1.); return vec3(1); }
  if (id == GRAVEL) {
    gloss = .3;
    float h = hash(floor(p.xy / 11.) + 4.);
    return h < .3 ? vec3(.5, .42, .32) : h < .6 ? vec3(.16, .36, .38) : h < .8 ? vec3(.6, .55, .48) : vec3(.3, .24, .2);
  }
  return vec3(.5);
}

struct Light { vec3 at; vec3 tint; float reach; };
Light lightAt(int i) {
  if (room == 3) {
    if (i == 0) return Light(vec3(-90., 190., 150.), vec3(1., .94, .85) * 1.2, 400.);
    if (i == 1) return Light(vec3(130., 60., 170.), vec3(.5, .65, .8) * .7, 400.);
    return Light(vec3(0, 150., -20.), vec3(.7, .9, 1.) * .3, 90.);
  }
  return Light(uLampAt[i], uLampTint[i], uLampReach[i]);
}

vec3 shade(vec3 p, vec3 rd, float id, bool full, out float mirror, out vec3 n) {
  n = normalAt(p);
  float gloss; vec3 glow;
  vec3 base = material(id, p, n, gloss, mirror, glow);
  float ao = full ? occlusion(p, n) : 1.;
  vec3 ambient = room < 3 ? uAmbient : vec3(.34, .38, .42);
  vec3 sum = base * ambient * ao * (.75 + .25 * n.y) * 1.15;
  for (int i = 0; i < 3; i++) {
    Light l = lightAt(i);
    vec3 d = l.at - p;
    float len = length(d);
    d /= len;
    float fall = 1. / (1. + (len * len) / (l.reach * l.reach) * 1.6);
    float nl = max(dot(n, d), 0.);
    float sh = full && nl > 0. ? shadowTo(p + n * .5, d, len - 16., 9.) : 1.;
    sum += base * l.tint * nl * fall * sh * mix(.6, 1., ao) * 1.5;
    vec3 h = normalize(d - rd);
    sum += l.tint * gloss * pow(max(dot(n, h), 0.), mix(12., 90., gloss)) * sh * fall * .7;
  }
  if (room == 1) {
    // Luz das lampadinhas na parede e pontos de luz da bola espelhada
    float seg = 110., u = mod(p.x, seg) - seg * .5;
    float ly = 147. + 20. * (u * u) / (seg * seg * .25);
    float near = exp(-pow(abs(p.y - ly) / 13., 2.)) * smoothstep(-110., BACK, p.z);
    sum += base * bulbColor(u) * near * 1.6;
    vec3 b = normalize(p - BALL);
    vec2 g = vec2(atan(b.x, b.z), asin(b.y)) * 5.;
    float spot = smoothstep(.2, .1, length(fract(g) - .5)) * step(.45, hash(floor(g)));
    if (mod(id, 100.) == WALL || mod(id, 100.) == FLOOR) sum += spot * mix(vec3(.9, .5, .8), vec3(.5, .7, 1.), hash(floor(g) + 3.)) * .14 * ao;
  }
  return sum + glow;
}

/** Cor e cobertura de um raio. */
vec4 trace(vec2 at) {
  room = min(uPiece, 3);
  // Um andar vai do teto (H) até embaixo do piso (-SLAB). O cascalho é avulso.
  float top = uPiece == 5 ? 0. : H;
  vec3 target = vec3(at.x - uSize.x * .5, top - at.y, uAisle);
  vec3 ro = vec3(uEye, 900. + uAisle), rd = normalize(target - ro);
  if (uPiece >= 3) {
    // Sem perspectiva: estas peças se emendam uma na outra
    rd = vec3(0, 0, -1.);
    ro = target - rd * EYE_Z;
  }

  float id, start = (uPiece >= 3 ? EYE_Z - 60. : 900. - FRONT - 8.) / -rd.z;
  float far = uPiece == 4 ? 700. : 1500.;
  float t = march(ro, rd, start, far, id);
  if (t >= far) return vec4(0);
  vec3 p = ro + rd * t, n;
  float mirror;
  // Cor pronta: fica fora das salas, e a luz delas não o tinge. O sinal negativo avisa film().
  if (id == GLASS) return vec4(-glassColor(p), 1.);
  vec3 c = shade(p, rd, id, true, mirror, n);
  if (mirror > .01) {
    vec3 r = reflect(rd, n), n2;
    float id2, m2, t2 = march(p + n * .6, r, .5, 500., id2);
    vec3 env = t2 < 500. ? shade(p + n * .6 + r * t2, r, id2, false, m2, n2) : vec3(.08);
    float fresnel = mirror + (1. - mirror) * pow(1. - max(dot(n, -rd), 0.), 5.) * .4;
    c = mix(c, env, fresnel);
  }
  // Ar entre a câmera e o fundo: afasta o cenário e destaca os Reds
  vec3 haze = room == 0 ? vec3(.05, .08, .19) : room == 1 ? vec3(.16, .05, .13) : room == 2 ? vec3(.27, .17, .09) : vec3(.04, .1, .12);
  c = mix(c, haze, .22 * smoothstep(uAisle, BACK, p.z));
  if (uPiece == 4 && id == FLOOR) c *= .7;
  else if (uPiece == 4) {
    // Plástico opaco, com um reflexo comprido
    c += id == BLACK ? 0. : smoothstep(4., 1., abs(p.x + 24.)) * .12;
    c *= mix(1., .55, smoothstep(.6, 1., abs(p.x) / PIPE));
  }
  // O interior, visto pela entrada, é escuro
  if (uPiece == 3 && length(p.xz) < PIPE + 1. && p.y > -1.) c *= .09;
  return vec4(c, 1.);
}

/** Curva de filme: segura os brilhos sem estourar. */
vec3 film(vec3 c) {
  if (c.r < 0.) return -c; // vidro: já vem na cor final
  c = c * (1. + c * .12) / (1. + c * .55);
  return pow(clamp(c * 1.12, 0., 1.), vec3(1. / 2.2));
}

/** Cor final de um ponto da malha, com a luz já aplicada. */
vec3 bakePoint(vec3 p) {
  if (vShell == 1) {
    // Parte de um pouco à frente, para pegar rodapé, tapetes e quadros.
    vec3 from = p + vNormal * 4.;
    float t = 0.;
    vec2 m = map(from);
    if (m.x > 0.) {
      for (int i = 0; i < 60 && t < 5.; i++) { m = map(from - vNormal * t); if (m.x < .02) break; t += m.x * .8; }
      p = from - vNormal * t;
    }
  } else {
    // Encosta na superfície exata: a malha é só uma aproximação dela.
    for (int i = 0; i < 6; i++) p -= normalAt(p) * map(p).x * .8;
  }
  // Brilhos e reflexos ficam gravados como vistos do meio da sala.
  vec3 rd = normalize(p - vec3(p.x * .6, 110., 900.));
  vec3 n, n2;
  float mirror, id = map(p).y;
  vec3 c = shade(p, rd, id, true, mirror, n);
  // Reflexo no piso muda com a câmera; gravado, pareceria pintado no chão.
  if (vShell == 1) mirror = 0.;
  if (mirror > .01) {
    vec3 r = reflect(rd, n);
    float id2, m2, t2 = march(p + n * .6, r, .5, 500., id2);
    vec3 env = t2 < 500. ? shade(p + n * .6 + r * t2, r, id2, false, m2, n2) : vec3(.08);
    c = mix(c, env, mirror + (1. - mirror) * pow(1. - max(dot(n, -rd), 0.), 5.) * .4);
  }
  vec3 haze = room == 0 ? vec3(.05, .08, .19) : room == 1 ? vec3(.16, .05, .13) : vec3(.27, .17, .09);
  return film(mix(c, haze, .22 * smoothstep(uAisle, BACK, p.z)));
}

void main() {
  room = min(uPiece, 3);
  if (uMode == 1) {
    color = vec4(map(uOrigin + vec3(gl_FragCoord.xy - .5, uOffset.x) * uCell).x);
    return;
  }
  if (uMode == 2) {
    // Quatro amostras por ponto da textura
    vec3 dx = dFdx(vPoint) * .25, dy = dFdy(vPoint) * .25, sum = vec3(0);
    for (int i = 0; i < 4; i++) sum += bakePoint(vPoint + dx * (float(i & 1) * 2. - 1.) + dy * (float(i >> 1) * 2. - 1.));
    color = vec4(sum / 4., 1.);
    return;
  }
  vec4 sum = vec4(0);
  const int N = 3;
  for (int y = 0; y < N; y++) for (int x = 0; x < N; x++) {
    vec2 pixel = gl_FragCoord.xy + uOffset + (vec2(x, y) + .5) / float(N) - .5;
    vec4 s = trace(pixel / uScale);
    sum += vec4(film(s.rgb) * s.a, s.a);
  }
  color = sum.a > 0. ? vec4(sum.rgb / sum.a, sum.a / float(N * N)) : vec4(0);
}
