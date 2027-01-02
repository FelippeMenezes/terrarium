#version 300 es
// Peças do aquário em 3D, mobiliadas com objetos de tamanho normal (os Reds é que
// encolheram). Roda só em "npm run bake:rooms".
// Coordenadas: x = 0 no meio da peça, y = altura do piso; z negativo vai para o fundo.
// Nas salas, os Reds andam de z = uAisle (junto ao vidro) até os móveis.
precision highp float;

uniform vec2 uSize;      // tamanho da imagem, em unidades do jogo
uniform float uScale;    // pixels por unidade
uniform vec2 uOffset;    // canto do ladrilho, em pixels
uniform int uPiece;      // ambiente (0 = quarto, 1 = sala vazia, 2 = sala das rodas, 3 = sala de vidro, 4 = tratamento de água, 5 = cozinha, 6 = entrada, 7 = depósito, 8 = ambiente clínico, 9 = laboratório, 10 = sala de localização, 11 = fábrica de armas, 12 = ateliê, 13 = academia, 14 = estande de tiro, 15 = sala de cardio e 16 = sala de circuito, na ordem de ROOMS) ou peça avulsa, a partir de LOOSE
uniform float uHalf;     // salas: do meio até o lado de dentro da parede
uniform float uAt[12];   // onde fica cada beliche e furo do canudo de ar: ver furnitureOf, em bake-rooms.mjs
uniform vec3 uAmbient;   // luz da sala: ver roomLights.ts
uniform vec3 uLampAt[3];
uniform vec3 uLampTint[3];
uniform float uLampReach[3];
uniform float uCm;      // unidades do jogo em 1 cm: ver CM, em map.ts
uniform vec3 uSlab;     // entre os andares: altura total, grossura de cada tábua e recuo do vidro
uniform vec3 uBox;      // caixa de smartphone: comprimento, altura e largura
uniform float uBedDepth; // meio do beliche, a partir do vidro
uniform float uRise;     // quanto a cama de cima está acima da de baixo
uniform float uRungs;    // degraus até ela
uniform vec2 uMarks;     // meio das marcas da caixa: altura, na ponta; e z, embaixo da tampa
uniform vec4 uCloset;    // armário no meio de cada módulo, na parede do fundo do quarto: meia largura, altura, fundura e grossura das caixas
uniform sampler2D uBoxes; // as caixas de creme dental, lado a lado (paint-boxes.js)
uniform float uAir[4];   // canudos de ar: raio, raio dos furos, distância da quina e z da saída do teto
uniform float uPower[6]; // fios e LED: raio do fio e do cobre, distância do teto; raio, altura e z da LED
uniform float uLeds[3];  // x de cada LED
uniform float uWater[9]; // encanamento: raio do tubo e das emendas; do teto e da parede até o principal; da parede até a
                          // subida e do teto até o ramal; sprinkler: altura, raio do anel e do botão
uniform vec4 uSprinklers; // x de cada um, distância entre as emendas do cano principal, e z
uniform float uOutlet;   // x da saída de ar do teto
uniform float uWheel[5]; // rodas: do meio do módulo até o eixo, altura do eixo, raio de fora, z da frente e de trás
uniform vec4 uMotor;     // motorzinho atrás de cada roda: raio, comprimento, altura a partir do eixo dela e z da frente
uniform vec3 uCharger;   // carregador de pilhas: meia largura, altura e grossura
uniform vec4 uBattery;   // pilha: raio, comprimento e altura em que se apoia
uniform float uBatteries[4]; // x de cada pilha
uniform vec3 uLoose[4];   // pilhas soltas no chão: x, z e giro (9 = em pé)
uniform sampler2D uLabel; // o que vai impresso no carregador e nas pilhas, visto de frente
uniform sampler2D uMotherboard; // placas-mãe das paredes da sala de energia, lado a lado
uniform float uMotherboards;    // largura de todas juntas
uniform float uStation[32]; // tratamento de água: ver os #define de PUMP_AT em diante, e STATION (sim/furniture/)
uniform vec4 uParts[19];   // peças de reposição: x, z, giro e tipo (0 = nenhuma): ver PART_KINDS (sim/furniture/)
uniform vec4 uCoils[17];   // rolos de fio: x, z, giro e altura de baixo (-1 = nenhum): ver WIRE_COILS (sim/furniture/)
uniform vec2 uGears[3];   // engrenagens de reserva, deitadas no chão: x e z: ver SPARE_GEARS (sim/furniture/)
uniform vec4 uGear;       // raio até o meio dos dentes, quantos são, grossura e raio até a ponta deles
uniform vec4 uMotors[3];  // motorzinhos de reserva: x, z, giro e altura em que se apoiam: ver SPARE_MOTORS (sim/furniture/)
uniform vec3 uPinion;     // pinhão deles: raio até o meio dos dentes, quantos são e grossura
uniform vec2 uCoil;       // raio até a volta de fora e comprimento da ponta solta
uniform float uToilet[12]; // banheiro (x a partir do meio do módulo, z, raio e altura), vão da porta, cano (x, altura), se a porta está fechada e placa dela (altura do meio e metade dos lados): ver TOILET (sim/furniture/)
uniform float uSpareTube; // comprimento de um tubo de reposição
uniform sampler2D uWaterPrints; // rótulos da sala de água (paint-water.js)
uniform vec4 uPrints[4];  // lugar de cada um na folha, de 0 a 1: canto de baixo e tamanho
uniform float uKitchen[39]; // cozinha: ver os #define de FRIDGE_AT em diante, e KITCHEN (sim/furniture/)
uniform sampler2D uMatchbox; // as caixas de fósforo da bancada do buffet (paint-matchbox.js)
uniform vec4 uTable; // mesa da cozinha, uma por módulo: x, z, raio e altura (DINER, em sim/furniture/)
uniform vec2 uDiner[2]; // as duas cadeiras dela, a do lado do vidro primeiro: x e z
uniform vec2 uStool; // raio e altura da cadeira
uniform sampler2D uExhaust; // a frente do exaustor (paint-exhaust.js)
uniform vec4 uExhaustSize; // altura do meio, metade do lado, grossura e moldura: ver EXHAUST (sim/furniture/)
uniform vec2 uExhaustAt; // x dos do fundo, a partir do meio do módulo; e z dos das paredes laterais
uniform vec3 uWall;       // enfeites da parede da cozinha: x do relógio, do calendário e das prateleiras
uniform sampler2D uWatch; // a frente do relógio (paint-watch.js)
uniform sampler2D uBadge; // a marca da sanduicheira (paint-badge.js)
uniform sampler2D uCalendar; // e a do calendário (paint-calendar.js)
uniform float uShut; // depósito: 1 = as peças que os Reds abrem aparecem, fechadas. É delas que sai a pintura das peças do jogo
uniform float uStorage[36]; // depósito: ver os #define de DRAWERS_AT em diante, e STORAGE (sim/furniture/)
uniform sampler2D uTin;   // as tampas das latas de sardinha, a da esquerda e a da direita (paint-storage.js)
uniform sampler2D uDays;  // os dias da semana dos porta-comprimidos (paint-storage.js)
uniform float uBlister[18]; // de cada cartela: x, metade da altura em pé, metade da largura e da altura dela, giro e inclinação
uniform vec4 uTablet[19]; // de cada comprimido: x e y na cartela, raio (0: já usado) e qual cartela
uniform float uClinic[59]; // ambiente clínico: ver os #define de GURNEY_AT em diante, e CLINIC (sim/furniture/)
uniform sampler2D uClinicPrints; // o que vai impresso nos objetos dele (paint-clinic.js)
uniform float uLab[36]; // laboratório: ver os #define de PHONE_AT em diante, e LAB (sim/furniture/)
uniform sampler2D uLabPrints; // o que vai impresso nos objetos dele (paint-lab.js)
uniform float uRadar[52]; // sala de localização: ver os #define de RADAR_AT em diante, e RADAR (sim/furniture/)
uniform vec4 uRadarPrints[26]; // lugar de cada pintura na folha, de 0 a 1: canto de baixo e tamanho. A partir da 8, são as da fábrica de armas, da 13, as do ateliê, da 18, as da academia, da 21, as da sala de cardio e da 23, as da sala de circuito
uniform sampler2D uRadarSheet; // o que vai impresso nos objetos dela (paint-radar.js)
uniform float uFactory[56]; // fábrica de armas: ver os #define de MACHINE_Z em diante, e FACTORY (sim/furniture/)
uniform sampler2D uStreetMap; // o mapa de ruas da tela do smartphone dela (paint-radar.js)
uniform vec2 uBunk;      // profundidade do travesseiro, a partir do vidro; e o meio da escada, a partir do meio do beliche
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
/** Peças avulsas: poço, frente do cano e cascalho. Os números antes de LOOSE são dos ambientes. */
const int LOOSE = 100, SHAFT = 100, PIPE_FRONT = 101, PEBBLES = 102;
#define SLAB uSlab.x
#define BOARD uSlab.y
const float H = 190., BACK = -150., FRONT = 14.;
const float EYE_Z = 600.;
/** Porta lateral: distância do vidro, meia largura e altura. Ver rooms.ts. */
const vec3 DOOR_AT = vec3(44., 34., 98.);
/** Tampa da entrada, só na parede esquerda dela: distância do vidro e raio, que é também a altura do meio. */
uniform vec2 uHatch;
/** Salas feitas só de vidro: a comum (3) e a de entrada (6). */
#define ALL_GLASS (room == 3 || room == 6)

const float WALL = 1., FLOOR = 2., SLABM = 3., WOOD = 4., CARD = 5., PENCIL = 6., COTTON = 7.,
  CLOTH = 8., METAL = 13., BLACK = 14., MATCH = 15.,
  MAT = 27., GRAVEL = 30., STRIPE = 34., DOOR = 35., GLASS = 36., STRAW = 40., WIRE = 41., COPPER = 42., LED = 43., CHARGER = 44., BATTERY = 45., CHARGING = 46., PEN = 47., CAP = 48., GOLD = 49., SPRAY = 50., LOOSE_BATTERY = 51.,
  PUMP = 52., FILTER = 53., HOSE = 54., STICK = 55., BOTTLE = 57., PVC = 58., BRONZE = 59.,
  COOLER = 60., TRAY = 61., GELPACK = 62., ICE = 63., GRIDDLE = 65., SANDWICH = 66., POT = 68., MATCHBOX = 70., DISH = 71., LETTUCE = 73., SHAKER = 74.,
  CHEESE = 75., BROCCOLI = 76., CARROT = 77., EGG = 78., SAUSAGE = 79., TOMATO = 80., POPCORN = 81., EXHAUST = 82., WATCH = 83., CALENDAR = 84., RULER = 85., BADGE = 86.,
  CARTON = 87., GARMENT = 88., SPOOL = 17., THREAD = 18., CORK = 19., TOOTHPICK = 93., FOLDED = 94., SHOE = 95., BASIN = 96., DRY = 97., COG = 98., PINION = 99., BOOTH = 9.,
  DRAWER = 10., TIN = 11., PILLS = 12., BRICK = 20.,
  GAUZE = 16., TAPE = 22., JAR = 23., BLISTER = 24., SKELETON = 29., SMARTWATCH = 32., DRIP = 33.,
  CAPSULE = 39., TORCH = 64., GURNEY = 69.,
  PHONE = 25., CONSOLE = 26., PLASTIC = 38., TRIPOD = 72., COIN = 90., RAY = 31., DISC = 37.;

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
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
  // Tapetes e quadros são finos: ficam pintados no piso e na parede, sem malha.
  if (uMode == 1 && id == MAT) return;
  if (d < m.x) m = vec2(d, id);
}

// ---------- Vidro entre os andares ----------
/** A tábua do piso, a do teto de baixo e, recuado entre elas, o vidro. `front`: z da frente das tábuas. */
void slab(inout vec2 m, vec3 p, float back, float front) {
  vec3 size = vec3(900., BOARD * .5, (front - back) * .5);
  p.z -= (front + back) * .5;
  add(m, box(p - vec3(0, -BOARD * .5, 0), size, 1.2), FLOOR);
  add(m, box(p - vec3(0, BOARD * .5 - SLAB, 0), size, 1.2), FLOOR);
  // Só nas fotos: no jogo 3D o vidro é desenhado à parte (Tank3D.ts).
  if (uMode == 0) add(m, box(p - vec3(0, -SLAB * .5, -uSlab.z * .5), vec3(900., SLAB * .5 - BOARD, size.z - uSlab.z * .5), .1), GLASS);
}
/** Vidro grosso visto de lado, com as mesmas cores de Tank3D.ts. */
vec3 glassColor(vec3 p) {
  float y = (-BOARD - p.y) / (SLAB - 2. * BOARD);
  // Em pé, dentro da parede
  if (uPiece < LOOSE && p.y > -BOARD) y = (abs(p.x) - W - BOARD) / (SLAB * .5 - BOARD);
  vec3 c = mix(vec3(.37, .66, .67), vec3(.24, .5, .53), smoothstep(.13, .5, y) * smoothstep(1., .6, y));
  c = mix(c, vec3(.65, .86, .85), smoothstep(.13, .06, y) + smoothstep(.85, .94, y));
  c = mix(c, vec3(.91, 1., .98), smoothstep(.06, .0, y));
  // Emenda das placas, no meio do elevador (JOINT, em glass.ts). A das paredes entre salas é
  // desenhada pelo jogo, porque depende do vizinho.
  float side = abs(p.x);
  if (uPiece == PIPE_FRONT && side < 5.75) {
    if (side > 3.75) return mix(vec3(.96, 1., .99), vec3(.65, .86, .85), y);
    if (side > 2.25) return vec3(.12, .28, .3);
    return mix(vec3(.83, .85, .87), vec3(.48, .53, .55), y);
  }
  // Reflexos inclinados, longe das emendas entre uma foto e outra
  float along = p.x - p.y + W, at = mod(along, 230.);
  bool whole = along - at + 133. < 2. * W;
  float shine = smoothstep(60., 63., at) * smoothstep(98., 90., at) * .3
    + smoothstep(122., 125., at) * smoothstep(133., 130., at) * .2;
  if (uPiece < LOOSE && whole && p.y < -BOARD) c = mix(c, vec3(1), shine);
  return c;
}

// ---------- Casca da sala ----------
void shell(inout vec2 m, vec3 p) {
  // A parede do fundo
  add(m, p.z - BACK, WALL);
  // Paredes laterais, com o vão da porta: a tábua do lado da sala e, recuado, o vidro (o jogo o cobre com o dele,
  // que muda conforme o vizinho). A folha fica recuada dentro da parede.
  float x = abs(p.x) - W;
  vec2 q = abs(vec2(p.z - uAisle - FRONT + DOOR_AT.x, p.y)) - DOOR_AT.yz;
  float gap = max(q.x, q.y);
  bool hatch = room == 6 && p.x < 0.;
  if (hatch) gap = length(vec2(p.z - uAisle - FRONT + uHatch.x, p.y - uHatch.y)) - uHatch.y;
  float front = FRONT + uAisle;
  add(m, max(max(max(-x, x - BOARD), max(p.z - front, -p.y)), -gap), WALL);
  add(m, max(max(max(BOARD - x, x - 60.), p.z - front + uSlab.z), -gap), uMode == 0 ? GLASS : WALL);
  // A tampa e a boca dela são do jogo
  if (!hatch) {
    add(m, max(max(5. - x, x - 9.), gap), DOOR);
    add(m, max(max(max(-1.5 - x, x), gap - 5.), -gap), WOOD);
  }
  float back = -230., middle = (back + FRONT + uAisle) * .5, deep = FRONT + uAisle - middle;
  slab(m, p, back, front);
  add(m, box(p - vec3(0, H + SLAB * .5, middle), vec3(900., SLAB * .5, deep), 1.6), SLABM);
  if (!ALL_GLASS) add(m, box(p - vec3(0, H - 3., BACK), vec3(700., 4., 3.5), 1.2), WOOD);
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
/** Anel de vedação de borracha, onde o cano encosta no vidro. */
float seal(vec3 p) { return length(vec2(length(p.xz) - PIPE - .8, p.y + BOARD - .8)) - 1.3; }
vec3 pipeColor(vec3 p) {
  // A marca do fabricante é impressa pelo jogo (pipeBrand.ts)
  return vec3(.84, .83, .78) * (.96 + .06 * noise(vec2(atan(p.x, p.z) * 14., p.y * .06)));
}
void shaft(inout vec2 m, vec3 p) {
  add(m, p.z + 75., WALL);
  add(m, max(uSize.x * .5 - SLAB * .5 + BOARD - abs(p.x), p.z + 40.), WALL);
  // O elevador não tem tábuas de piso nem de teto: só o vidro entre um andar e outro
  add(m, box(p - vec3(0, -SLAB * .5, -80.), vec3(900., SLAB * .5 - BOARD, 80. + FRONT), .1), WALL);
  float back = max(pipe(p), p.z);
  add(m, back, STRIPE + 200.);
  add(m, max(collars(p), p.z), STRIPE + 200.);
}
// ---------- Quarto ----------
/** O mais próximo entre `count` móveis iguais, a partir da posição `first` de uAt. */
int nearest(float x, int first, int count) {
  int best = first;
  for (int i = first + 1; i < first + count; i++) if (abs(x - uAt[i]) < abs(x - uAt[best])) best = i;
  return best;
}
#define BED nearest(p.x, 0, 6)
/** Para que lado do beliche fica a escada: sempre o do armário, no meio do módulo. */
#define INNER(bed) (inModule(uAt[bed]) < 0. ? 1. : -1.)
/** Meio da cama, em z. */
#define BED_Z (uAisle + FRONT - uBedDepth)

/** Meia caixa de smartphone, aberta para cima, com um colchão de espuma. `p`: a partir do fundo dela. */
void boxBed(inout vec2 m, vec3 p) {
  vec3 b = uBox.zyx * .5;
  float tray = box(p - vec3(0, b.y, 0), b, 1.4);
  tray = max(tray, -box(p - vec3(0, b.y + 3., 0), b - vec3(1.8, 0, 1.8), 1.));
  add(m, tray, CARD);
  float foam = box(p - vec3(0, 13.5, 0), vec3(b.x - 2.4, 9., b.z - 2.4), 4.);
  add(m, foam + noise(p.xz * .12) * .6, COTTON);
  // Travesseiro: uma bolinha de algodão achatada, na ponta do fundo
  vec3 k = p - vec3(0, 23., uBedDepth - uBunk.x);
  add(m, smin(ell(k - vec3(-7., 0, 0), vec3(14., 6., 12.5)), ell(k - vec3(7., 0, 0), vec3(14., 6., 12.5)), 5.) + noise(p.xz * .4 + p.y * .4) * .8, COTTON);
  // Coberta: um paninho de limpar tela, estendido no meio da cama
  float fold = sin(p.z * .22 + p.x * .1) * .5 + sin(p.x * .3 - p.z * .08) * .3;
  float cover = box(p - vec3(0, 19.5, 8.), vec3(b.x + 1.2, 3.6, 38.), 2.5) - fold * .4;
  add(m, cover * .8, CLOTH);
}

/** O fundo da caixa embaixo e a tampa em cima, apoiada em quatro lápis, com a escada na frente. */
void bunkBed(inout vec2 m, vec3 p) {
  vec3 b = uBox.zyx * .5;
  float bound = box(p - vec3(0, 70., 2.), vec3(b.x + 13., 74., b.z + 8.), 0.);
  if (bound > 12.) { add(m, bound, CARD); return; }
  boxBed(m, p);
  boxBed(m, p - vec3(0, uRise, 0));
  // Lápis de 7 mm de grossura, gastos até uns 15 cm
  vec3 k = vec3(abs(p.x) - b.x - 2.6, p.y - 64., abs(p.z) - b.z + 12.);
  add(m, cyl(k, 64., .35 * uCm, .6), PENCIL);
  // Escada de fósforos longos, com 3 mm de grossura
  vec3 l = p - vec3(uBunk.y, 0, b.z + 3.4);
  add(m, cap(vec3(abs(l.x) - 13., l.yz), vec3(0), vec3(0, uRise + 34., 0), 1.6), MATCH);
  float gap = uRise / uRungs;
  float at = clamp(floor(l.y / gap + .5), 1., uRungs) * gap;
  add(m, cap(l - vec3(0, at, 1.2), vec3(-16.5, 0, 0), vec3(16.5, 0, 0), 1.35), MATCH);
  add(m, ell(l - vec3(16.5, at, 1.2), vec3(3., 2.1, 2.1)), MATCH);
}

/**
 * Um canudo dobrável. Segue por +x, dobra em direção a +y no ponto x = 0, com raio `R` e ângulo
 * `turn`, e continua reto. `ends`: onde começa e onde acaba, medido ao longo dele.
 * Devolve: distância, ângulo em volta do canudo, quanto falta até a boca e o quanto se está do meio.
 */
vec4 straw(vec3 p, float R, float turn, vec2 ends, float r) {
  // `s`: posição ao longo do canudo. `d`: quanto se está para o lado, no plano da dobra.
  float s = p.x, d = p.x <= 0. ? p.y : 1e3;
  vec2 v = p.xy - vec2(0, R);
  float a = atan(v.x, -v.y), curve = R - length(v);
  if (a >= 0. && a <= turn && abs(curve) < abs(d)) { s = a * R; d = curve; }
  vec2 e = p.xy - vec2(sin(turn), 1. - cos(turn)) * R, way = vec2(cos(turn), sin(turn));
  float after = dot(e, way), side = dot(e, vec2(-way.y, way.x));
  if (after >= 0. && abs(side) < abs(d)) { s = turn * R + after; d = side; }
  if (d > 9e2) { s = 0.; d = curve; }
  // A sanfona da dobra. É fina demais para a malha: lá entra só a grossura média.
  float bend = smoothstep(-6., -4., s) * smoothstep(turn * R + 6., turn * R + 4., s);
  float fold = uMode == 1 ? .3 : .3 + .45 * cos(s * 2.1);
  float middle = length(vec2(d, p.z));
  return vec4(max(middle - r - bend * fold, max(ends.x - s, s - ends.y)) * .85, atan(p.z, d), ends.y - s, middle / r);
}
/** O canudo mais próximo, com o mesmo resultado de `straw`. Medidas em AIR (sim/furniture/). */
vec4 straws(vec3 p) {
  // O principal: pela quina do fundo, entrando nas duas paredes laterais
  vec3 k = vec3(p.x, p.y - H + uAir[2], p.z - BACK - uAir[2]);
  float R = 11., middle = length(k.yz);
  vec4 best = vec4(max(middle - uAir[0], abs(p.x) - W - 1.), atan(k.y, k.z), 1e3, middle / uAir[0]);
  // Até a saída do teto, onde dobra para baixo
  vec4 one = straw(vec3(p.z - uAir[3] + R, -k.y, p.x - uOutlet), R, 1.1, vec2(BACK + uAir[2] - uAir[3] + R, 1.1 * R + 12.), uAir[0]);
  return one.x < best.x ? one : best;
}

/** Dois fios por cima dos canudos, com um ramal até cada LED. Medidas em POWER (sim/furniture/). */
void power(inout vec2 m, vec3 p) {
  float r = uPower[0], y = H - uPower[2], z = uPower[5];
  // Tudo a partir da lâmpada mais próxima
  float near = uLeds[0];
  for (int i = 1; i < 3; i++) if (abs(p.x - uLeds[i]) < abs(p.x - near)) near = uLeds[i];
  float wall = abs(p.x) - W - 1.;
  p.x -= near;
  // O cobre é fino demais para a malha: lá, engorda um pouco
  float bare = uMode == 1 ? max(uPower[1], 1.05) : uPower[1];
  for (float i = 0.; i < 2.; i++) {
    float side = i * 2. - 1., back = BACK + 7. + i * 3.6;
    // Pela parede do fundo, de ponta a ponta. Diante de cada lâmpada, desencapado, sai o ramal dela.
    float main = length(vec2(p.y - y, p.z - back));
    add(m, max(max(main - r, wall), 13. - abs(p.x)), WIRE);
    add(m, max(main - bare, abs(p.x) - 14.), COPPER);
    // O ramal, enrolado no fio principal, segue pelo teto por cima do outro canudo
    vec3 q = vec3(p.x - side * 2., p.y - y, p.z);
    add(m, length(vec2(length(q.yz - vec2(0, back)) - r, q.x - 1.2 * sin(atan(q.y, q.z - back)))) - bare, COPPER);
    add(m, cap(p, vec3(side * 2., y, back), vec3(side * 2., y, back + 6.), bare), COPPER);
    // Passada a saída de ar, os dois se abrem em V, um de cada lado da LED, e terminam desencapados
    vec3 turn = vec3(side * 2., y, z - 34.), end = vec3(side * 11., y, z - 5.);
    add(m, cap(p, vec3(side * 2., y, back + 5.), turn, r), WIRE);
    add(m, cap(p, turn, end, r), WIRE);
    vec3 leg = vec3(side * 1.6, H - 3., z);
    add(m, cap(p, end, leg, bare), COPPER);
    add(m, cap(p, leg, leg - vec3(0, 2., 0), bare * .8), METAL);
  }
  // LED redonda: a aba, o corpo e a ponta arredondada
  vec3 l = p - vec3(0, H - 4.6, z);
  float body = cap(l, vec3(0, 0, 0), vec3(0, uPower[3] - uPower[4], 0), uPower[3]);
  add(m, max(body, l.y), LED);
  add(m, cyl(l + vec3(0, .8, 0), .8, uPower[3] + .8, .3), LED);
}
/** x a partir do meio do módulo mais próximo, onde fica a LED. */
float inModule(float x) {
  float near = uLeds[0];
  for (int i = 1; i < 3; i++) if (abs(x - uLeds[i]) < abs(x - near)) near = uLeds[i];
  return x - near;
}
/** Um ponto visto a partir de uma pilha solta, como se ela estivesse em pé, com o rótulo para a frente (+z). */
vec3 fromBattery(vec3 p, vec3 at) {
  p.xz -= at.xy;
  if (at.z > 8.) return p;
  p.xz = rot(at.z) * p.xz;
  p.y -= uBattery.x;
  // Deitada, com o polo positivo à esquerda. Rolou um pouco: o rótulo olha para a frente e para cima
  return vec3(rot(-.5) * p.yz, uBattery.y * .5 - p.x).xzy;
}
/** A pilha solta mais próxima. */
vec3 looseBattery(vec3 p) {
  vec3 near = uLoose[0];
  for (int i = 1; i < 4; i++) if (distance(p.xz, uLoose[i].xy) < distance(p.xz, near.xy)) near = uLoose[i];
  return near;
}
/** Um rolo de fio deitado: 3 camadas de 2 voltas, um pouco tortas, presas com duas abraçadeiras pretas. */
void wireCoil(inout vec2 m, vec3 p, vec4 coil) {
  if (coil.w < 0.) return;
  float r = uPower[0], tall = r * 6.;
  vec3 q = p - vec3(coil.x, coil.w, coil.y);
  float c = cos(coil.z), s = sin(coil.z);
  // O giro leva o lado direito do rolo para a frente
  q.xz = vec2(q.x * c + q.z * s, q.z * c - q.x * s);
  float around = length(q - vec3(0, tall * .5, 0)) - uCoil.x - uCoil.y;
  if (around > 10.) { add(m, around, WIRE); return; }
  float a = atan(q.z, q.x), out_ = length(q.xz);
  // Para a malha, o rolo é maciço: as voltas ficam só na textura
  if (uMode == 1) {
    vec2 e = abs(vec2(out_ - uCoil.x + r, q.y - tall * .5)) - vec2(r * 2., tall * .5) + 1.;
    add(m, length(max(e, 0.)) + min(max(e.x, e.y), 0.) - 1., WIRE);
  } else for (int i = 0; i < 6; i++) {
    float layer = float(i / 2), ring = float(i - i / 2 * 2);
    float bend = .35 * sin(a * 2. + layer * 2.3 + ring * 1.7);
    add(m, length(vec2(out_ - uCoil.x + ring * r * 2. + bend, q.y - r * (1. + layer * 2.) - .25 * sin(a * 3. + ring * 2. + layer))) - r, WIRE);
  }
  // As abraçadeiras, em lados opostos
  vec2 tie = abs(vec2(out_ - uCoil.x + r, q.y - tall * .5)) - vec2(r * 2. + .5, tall * .5 + .4);
  add(m, max(max(tie.x, tie.y), abs(q.x * .5 + q.z * .866) - 1.3), BLACK);
  // A ponta solta, só nos de baixo: no chão ou em cima de uma engrenagem
  if (coil.w > .5 && abs(coil.w - uGear.z) > .1) return;
  // Com o cobre à mostra
  vec3 from = vec3(uCoil.x, r, 0), end = vec3(uCoil.x, r, uCoil.y - 4.);
  add(m, cap(q, from, end, r), WIRE);
  add(m, cap(q, end, end + vec3(0, 0, 4.), uMode == 1 ? 1.05 : uPower[1]), COPPER);
}
/** Um ponto visto por uma engrenagem de reserva, olhando de cima para ela: z = 0 no meio da grossura. */
vec3 fromGear(vec3 p, vec2 gear) { return vec3(p.x - gear.x, gear.y - p.z, p.y - uGear.z * .5); }
void spareGear(inout vec2 m, vec3 p, vec2 gear) {
  vec3 q = fromGear(p, gear);
  float around = length(q) - uGear.w - uGear.z * .5;
  if (around > 10.) { add(m, around, COG); return; }
  // Para a malha, é um disco: os dentes ficam na textura
  float high = uGear.w - uGear.x, tooth = clamp(cos(atan(q.y, q.x) * uGear.y) * 2., -1., 1.);
  float d = cylz(q, uGear.z * .5, uGear.x + (uMode == 1 ? high * .7 : high * tooth), .3);
  if (uMode != 1) d = max(d, -cylz(q, uGear.z, 3.2, .1));
  add(m, d * .7, COG);
}
/** Um ponto visto por um motorzinho de reserva: z = 0 no meio da lata, e o pinhão para o lado de z positivo. */
vec3 fromMotor(vec3 p, vec4 motor) {
  vec2 k = p.xz - motor.xy;
  float c = cos(motor.z), s = sin(motor.z);
  // Deitado sobre um dos lados chatos da lata
  return vec3(k.x * c - k.y * s, p.y - motor.w - uMotor.x * .9, k.x * s + k.y * c);
}
/** O mesmo motor de trás das rodas, fora do suporte, com o pinhão que nelas é desenhado pelo jogo. */
void spareMotor(inout vec2 m, vec3 p, vec4 motor) {
  vec3 q = fromMotor(p, motor);
  float around = length(q) - uMotor.y - 2.;
  if (around > 10.) { add(m, around, METAL); return; }
  float end = uMotor.y * .5;
  add(m, max(cylz(q, end, uMotor.x, 1.2), abs(q.y) - uMotor.x * .9), METAL);
  add(m, cylz(q + vec3(0, 0, end + 1.6), 1.8, uMotor.x * .72, .8), BLACK);
  add(m, cylz(q - vec3(0, 0, end + 1.5), 2., 1.2, .1), METAL);
  float size = uPinion.x * 2. / uPinion.y, tooth = clamp(cos(atan(q.y, q.x) * uPinion.y) * 2., -1., 1.);
  // Para a malha, um disco grosso, sem vão até a lata: com o vão, as duas peças se misturavam, e o pinhão saía manchado
  float gap = uMode == 1 ? 2.4 : 0.;
  float d = cylz(q - vec3(0, 0, end + 2.4 + (uPinion.z - gap) * .5), (uPinion.z + gap) * .5, uPinion.x + size * (uMode == 1 ? .8 : tooth), .2);
  add(m, d * .7, PINION);
}
/**
 * Sala de gerar energia: o suporte e o motorzinho de cada roda, os fios e o carregador. A roda e as
 * engrenagens, que giram, são desenhadas pelo jogo (Machinery3D.ts). Medidas em WHEEL, MOTOR, CHARGER e BATTERY (sim/furniture/).
 */
void generator(inout vec2 m, vec3 p) {
  vec3 whole = p;
  p.x = inModule(p.x);
  float side = p.x < 0. ? -1. : 1., r = uPower[0];
  // Um lado é o espelho do outro. `w`: a partir do eixo, no fundo da roda.
  vec3 q = vec3(abs(p.x), p.yz), w = q - vec3(uWheel[0], uWheel[1], uWheel[4]);
  // Costas das engrenagens: daí para trás fica o suporte
  float plate = uMotor.w - uWheel[4], rack = plate - 4.;
  // O suporte de arame grosso: duas pernas abertas até o chão, que seguem para a frente, por baixo da roda
  vec3 leg = vec3(abs(w.x), w.yz), foot = vec3(40., 1.9 - uWheel[1], rack);
  add(m, cap(leg, vec3(7., -3., rack), foot, 1.9), METAL);
  add(m, cap(leg, foot, vec3(40., foot.y, uWheel[3] - uWheel[4] - 4.), 1.9), METAL);
  add(m, box(w - vec3(0, foot.y, rack), vec3(40., 1.5, 1.5), .8), METAL);
  add(m, cylz(w - vec3(0, 0, rack), 1.8, 11., .8), METAL);
  // O motor, em cima do suporte, com uma base preta estreita: a lata prateada aparece em volta do pinhão
  vec3 k = w - vec3(0, uMotor.z, plate);
  float back = plate - 2.4 - uMotor.y;
  add(m, max(cylz(k + vec3(0, 0, uMotor.y * .5 + 2.4), uMotor.y * .5, uMotor.x, 1.2), abs(k.x) - uMotor.x * .9), METAL);
  add(m, cylz(k + vec3(0, 0, uMotor.y + 4.), 1.8, uMotor.x * .72, .8), BLACK);
  add(m, box(w - vec3(0, uMotor.z * .5, plate - 1.4), vec3(3.4, uMotor.z * .5 + 4., 1.2), .9), BLACK);
  // O carregador, encostado na parede: a caixa preta, o vão das pilhas, as quatro pilhas AA e as duas luzes
  vec3 c = p - vec3(0, 0, BACK);
  float top = uCharger.y, thick = uCharger.z, bed = uBattery.x * 2. + .6;
  float well = box(c - vec3(0, uBattery.z + uBattery.y * .5 + .6, thick + 10. - bed), vec3(uCharger.x - 2.6, uBattery.y * .5 + 2.4, 10.), .8);
  add(m, max(box(c - vec3(0, top * .5, thick * .5), vec3(uCharger.x, top * .5, thick * .5), 2.5), -well), CHARGER);
  for (int i = 0; i < 4; i++) {
    vec3 b = c - vec3(uBatteries[i], uBattery.z + uBattery.y * .5, thick - uBattery.x - .3);
    add(m, cyl(b, uBattery.y * .5, uBattery.x, .7), BATTERY);
    add(m, cyl(b - vec3(0, uBattery.y * .5 + .5, 0), .7, 2.3, .3), BATTERY);
  }
  add(m, box(vec3(abs(c.x) - 13.8, c.y - 4.6, c.z - thick), vec3(3., 1., .6), .4), CHARGING);
  // As pilhas soltas, de enfeite
  for (int i = 0; i < 4; i++) {
    vec3 b = fromBattery(whole, uLoose[i]) - vec3(0, uBattery.y * .5, 0);
    add(m, cyl(b, uBattery.y * .5, uBattery.x, .7), LOOSE_BATTERY);
    add(m, cyl(b - vec3(0, uBattery.y * .5 + .5, 0), .7, 2.3, .3), LOOSE_BATTERY);
  }
  for (int i = 0; i < 17; i++) wireCoil(m, whole, uCoils[i]);
  for (int i = 0; i < 3; i++) spareGear(m, whole, uGears[i]);
  for (int i = 0; i < 3; i++) spareMotor(m, whole, uMotors[i]);
  // Os fios de cada roda: descem do motor, seguem pelo chão, junto à parede, e entram na lateral do carregador
  float floorZ = uWheel[4] + back - 7.;
  for (float i = 0.; i < 2.; i++) {
    float out_ = i * 2. - 1.;
    vec3 a = vec3(uWheel[0] + out_ * 3.5, uWheel[1] + uMotor.z - 2., uWheel[4] + back - 3.);
    vec3 b = vec3(uWheel[0] - 5. + out_ * 3.5, r, floorZ - i * 5.);
    vec3 d = vec3(uCharger.x + 14., r, b.z), e = vec3(uCharger.x + 4., 7., b.z), f = vec3(uCharger.x - 1., 7., b.z);
    add(m, cap(q, a, b, r), WIRE);
    add(m, cap(q, b, d, r), WIRE);
    add(m, cap(q, d, e, r), WIRE);
    // A ponta desencapada, que entra no carregador
    add(m, cap(q, e, f, uMode == 1 ? max(uPower[1], 1.05) : uPower[1]), COPPER);
  }
  // Do carregador, a energia sobe pela parede do fundo até os fios do teto
  vec3 s = vec3(abs(p.x), p.yz), wall = vec3(6., top + 12., BACK + r + 1.2), high = vec3(6., H - 5., wall.z);
  vec3 from = vec3(6., top + .8, BACK + thick * .5);
  add(m, cap(s, from, from + vec3(0, 6., -4.), r), WIRE);
  add(m, cap(s, from + vec3(0, 6., -4.), wall, r), WIRE);
  add(m, cap(s, wall, high, r), WIRE);
  add(m, cap(s, high, vec3(6., H - uPower[2], BACK + 7. + (side + 1.) * 1.8), uMode == 1 ? 1.05 : uPower[1]), COPPER);
  add(m, cyl(s - from - vec3(0, .3, 0), .9, 2.4, .5), COPPER);
}
/** Tubo de caneta, sextavado, com uma quina para cima. `k`: corte dele; `r`: do meio até as faces. */
float hexagon(vec2 k, float r) { k = abs(k); return max(k.x * .5 + k.y * .8660, k.x) - r; }
// Bomba (x, meia largura, meia fundura, altura e z), filtro (x, raio, pernas, travessa, topo e z), registro (x, altura, raio
// do volante, z dele e z do cano), garrafa (x, raio, altura e z) cano da casa (x, altura e raio)
// tubo que sobe (x e altura de onde sai). Depois, a altura da base da bomba
// e o bebedouro (raio, altura, fundura da bacia, z, e x e altura do bico).
#define PUMP_AT vec3(uStation[0], uStation[25], uStation[4])
#define FOUNTAIN_AT vec3(uStation[16], uStation[27], uStation[29])
#define PUMP_SIZE vec3(uStation[1], uStation[3], uStation[2])
#define FILTER_AT vec3(uStation[5], 0., uStation[10])
#define VALVE_AT vec3(uStation[11], uStation[12], uStation[15])
#define BOTTLE_AT vec3(uStation[16], 0., uStation[19])
#define INLET_AT vec3(uStation[20], uStation[21], BACK)
/** Rótulo da garrafa: altura do meio e metade da altura dele. */
const vec2 LABEL = vec2(101.5, 17.5);
/** As camadas do filtro, de baixo para cima. */
const float COTTON_TOP = 79., COAL_TOP = 94., SAND_TOP = 110., GRAVEL_TOP = 129., FILTER_WATER = 146.;
/** Garrafa em pé: raio em cada altura. `neck`: onde começa o gargalo. */
float bottleShape(vec3 q, float r, float tall, float neck) {
  float at = mix(r, 12., smoothstep(neck - 34., neck, q.y));
  return max((length(q.xz) - at) * .82, max(-q.y, q.y - tall));
}
/** x a partir do banheiro do módulo. */
float atToilet(float x) { return inModule(x) - uToilet[0]; }
/** Um ponto a partir da garrafa mais próxima: a de água ou a do banheiro. */
vec3 fromBottle(vec3 p) {
  vec3 near = vec3(inModule(p.x), p.yz) - BOTTLE_AT;
  vec3 booth = vec3(atToilet(p.x), p.y, p.z - uToilet[1]);
  return length(booth.xz) < length(near.xz) ? booth : near;
}
/** Quanto o plástico entra em cada ponto: um sulco em cada ponta do rótulo, ondas embaixo dele e os cinco gomos do fundo. */
float bottleWaist(vec3 e) {
  float waist = .9 * (smoothstep(2.2, .6, abs(e.y - LABEL.x - LABEL.y - 1.5)) + smoothstep(2.2, .6, abs(e.y - LABEL.x + LABEL.y + 1.5)));
  if (e.y < LABEL.x - LABEL.y - 3.) waist += .7 * smoothstep(.2, 1., sin(e.y * .3 + 1.6 * noise(vec2(e.x * .07, e.y * .04))));
  return waist + 3.4 * smoothstep(13., 1., e.y) * (.5 + .5 * cos(5. * atan(e.x, e.z)));
}
/** Garrafa de água, em pé, com a tampa. O banheiro usa a mesma, para as duas serem sempre iguais. */
float waterBottle(inout vec2 m, vec3 e, float waist) {
  float tall = uStation[18];
  add(m, cyl(e - vec3(0, tall - 19.5, 0), 1.2, 13.6, .6), BOTTLE);
  add(m, cyl(e - vec3(0, tall - 9., 0), 7., 13., 1.2), CAP);
  return bottleShape(e, uStation[17] - waist, tall - 15., tall - 24.);
}
/** Grossura da garrafa do banheiro, que é oca. */
const float SHELL = 3.;
/** Banheiro: a mesma garrafa, oca e com o vão da porta, que é do jogo (Toilets3D.ts), e o cano. */
void toilet(inout vec2 m, vec3 p) {
  vec3 q = vec3(atToilet(p.x), p.y, p.z - uToilet[1]);
  float bound = length(q.xz) - 50.;
  if (bound > 12.) { add(m, bound, CAP); return; }
  float doorTall = uToilet[5], waist = bottleWaist(q), body = waterBottle(m, q, waist);
  float room_ = max((length(q.xz) - uToilet[2] + waist + SHELL) * .82, max(1. - q.y, q.y - doorTall - 5.));
  // Com a porta fechada (uToilet[8]), a garrafa fica inteira: é dela que sai a pintura da porta
  float gap = uToilet[8] > .5 ? 99. : box(q - vec3(0, doorTall * .5 + .5, uToilet[2]), vec3(uToilet[4], doorTall * .5 - .5, uToilet[2]), 0.);
  add(m, max(body, -min(room_, gap)), BOOTH);
  // O cano: um tubo de caneta que desce do principal, rente à parede do fundo, e entra na garrafa por uma curva
  float joint = uWater[1], low = H - uWater[2], back = BACK + uWater[3] - uToilet[1], x = uToilet[6], end = uToilet[7];
  add(m, cyl(vec3(q.y - low, q.x - x, q.z - back), 6.5, joint, 1.), CAP);
  add(m, cap(q, vec3(x, low, back), vec3(x, low - 9., back), joint), CAP);
  add(m, max(hexagon(vec2(q.x - x, q.z - back), uWater[0]), max(end - q.y, q.y - low)), PEN);
  add(m, cap(q, vec3(x, end + 9., back), vec3(x, end, back), joint), CAP);
  add(m, cap(q, vec3(x, end, back), vec3(20., end, back + 8.), joint), CAP);
}
/** Mangueira transparente, em uma curva só: sai de `a` na direção de `b` e chega a `d` vinda de `c`. */
float hose(vec3 p, vec3 a, vec3 b, vec3 c, vec3 d) {
  vec3 low = min(min(a, b), min(c, d)), high = max(max(a, b), max(c, d));
  float far = box(p - (low + high) * .5, (high - low) * .5 + 3.4, 0.);
  if (far > 6.) return far;
  float near = 1e3;
  vec3 from = a;
  for (int i = 1; i <= 9; i++) {
    float t = float(i) / 9., s = 1. - t;
    vec3 to = a * s * s * s + 3. * s * t * (b * s + c * t) + d * t * t * t;
    near = min(near, cap(p, from, to, 3.4));
    from = to;
  }
  return near;
}
/**
 * Tratamento de água: uma estação por módulo. A bomba ligada ao cano da casa, o filtro na torre de palitos, a
 * garrafa de água tratada e a torneira dela. O volante, que gira, é desenhado pelo jogo (Machinery3D.ts).
 */
void waterworks(inout vec2 m, vec3 p) {
  p.x = inModule(p.x);
  vec3 e = p - BOTTLE_AT;
  // Longe de tudo, basta uma distância aproximada
  float bound = p.z - max(uStation[14] + 4., uStation[29] + uStation[26] + 5.);
  if (bound > 12.) { add(m, bound, STICK); return; }
  // A bomba preta: a base, o corpo, os frisos que esfriam o motor, na direita, e a saída da água, ao lado
  vec3 size = PUMP_SIZE, k = p - PUMP_AT;
  float ribs_ = k.x > 21. && k.x < size.x - 6. ? 1.7 * smoothstep(-.2, .6, cos(k.x * .68)) : 0.;
  add(m, box(k - vec3(0, 3.5, 0), vec3(size.x + 1.5, 3.5, size.z + 1.5), 1.5), PUMP);
  add(m, box(k - vec3(0, size.y * .5 + 2.5, 0), vec3(size.x, size.y * .5 - 2.5, size.z) - ribs_, 11.) * .9, PUMP);
  // Em cima não há espaço até o canudo de ar do teto: a água sai pelo lado
  vec3 spout = PUMP_AT + vec3(size.x, 50., 0);
  vec3 fromSpout = p - spout;
  add(m, cyl(fromSpout.yxz - vec3(0, 4., 0), 7., 7., 1.), BLACK);
  // O fio que a liga aos do teto
  vec3 plug = vec3(k.x, k.y, p.z), up = vec3(size.x + 4., H - 5. - PUMP_AT.y, BACK + 2.4);
  add(m, cap(plug, vec3(size.x - 3., 34., uStation[4] - 20.), vec3(up.x, 36., BACK + 6.), uPower[0]), WIRE);
  add(m, cap(plug, vec3(up.x, 36., BACK + 6.), vec3(up.x, 44., BACK + 2.4), uPower[0]), WIRE);
  add(m, cap(plug, vec3(up.x, 44., BACK + 2.4), up, uPower[0]), WIRE);
  // A tampa redonda da frente, por onde se limpa
  add(m, cylz(k - vec3(-28., 32., size.z), 3., 16., 1.2), BLACK);

  // Torre de palitos de picolé: quatro pernas e duas voltas de travessas, coladas por fora
  vec3 f = p - FILTER_AT;
  float leg = uStation[7], rail = uStation[8], deep = uStation[6] + 3.;
  vec3 s = vec3(abs(f.x), f.y, abs(f.z));
  add(m, box(s - vec3(leg, rail * .5 + 6., deep), vec3(4.3, rail * .5 + 6., .9), .8), STICK);
  for (int i = 0; i < 2; i++) {
    float y = i == 0 ? rail : 16.;
    add(m, box(s - vec3(0, y, deep + 1.8), vec3(leg + 9., 4.3, .9), .8), STICK);
    add(m, box(s - vec3(leg + 5.2, y + 8.6, 0), vec3(.9, 4.3, deep + 5.), .8), STICK);
  }
  // A garrafa PET de cabeça para baixo, sem o fundo, com a tampa azul furada
  float top = uStation[9];
  float body = bottleShape(vec3(f.x, top - f.y, f.z), uStation[6], top - 54., top - 62.);
  add(m, max(body, -cyl(f - vec3(0, FILTER_WATER + 20., 0), 20., uStation[6] - 1.8, 1.)), FILTER);
  add(m, cyl(f - vec3(0, 50., 0), 6.5, 13., 1.2), CAP);

  // Registro de latão fundido, já gasto. Uma luva abraça o cano que sobe até a bomba; dela saem a rosca e o corpo bojudo
  vec3 v = p - VALVE_AT;
  float wallZ = PUMP_AT.z + uStation[22] - VALVE_AT.z;
  add(m, cylz(v - vec3(0, 0, wallZ * .5 - 1.), 1. - wallZ * .5, 6.4, .6), BRONZE);
  add(m, cylz(v - vec3(0, 0, wallZ), 2.6, 11., 1.), BRONZE);
  add(m, torus((v - vec3(0, 0, wallZ + 5.)).xzy, 6.8, 1.4), BRONZE);
  add(m, length(v * vec3(1., .92, 1.)) - 10., BRONZE);
  vec3 sleeve = p - vec3(INLET_AT.x, VALVE_AT.y, PUMP_AT.z);
  add(m, cyl(sleeve, 11., uStation[22] + 2.2, 1.), BRONZE);
  add(m, cyl(vec3(sleeve.x, abs(sleeve.y) - 10., sleeve.z), 2., uStation[22] + 3.6, .8), BRONZE);
  // Para a frente, em degraus, até a haste do volante
  add(m, cylz(v - vec3(0, 0, 8.), 2.4, 9., 1.2), BRONZE);
  add(m, max(hexagon(v.xy, 6.4), abs(v.z - 11.) - 2.6), BRONZE);
  add(m, cylz(v - vec3(0, 0, 14.), 6., 2.8, .5), BRONZE);

  // Mangueiras: da bomba ao filtro, e dele à garrafa
  vec3 pump = spout + vec3(8., 0, 0), out_ = FILTER_AT + vec3(0, 44., 0);
  // A suja contorna a garrafa do filtro e entra por cima da borda da frente
  vec3 turn = FILTER_AT + vec3(-20., top - 4., 30.);
  add(m, hose(p, pump, pump + vec3(8., 0, 0), turn + vec3(-14., -14., -6.), turn), HOSE);
  add(m, hose(p, turn, turn + vec3(9., 9., 4.), FILTER_AT + vec3(-6., top + 18., 20.), FILTER_AT + vec3(-5., top - 9., 14.)), HOSE);
  // A limpa sai da tampa, passa entre as duas travessas da frente e sobe diante da torre até o ombro da garrafa ao lado
  vec3 mid = FILTER_AT + vec3(20., 40., 41.), inlet = BOTTLE_AT + vec3(-13., 131., 13.), above = FILTER_AT + vec3(38., 150., 38.);
  add(m, hose(p, out_, out_ + vec3(0, -22., 4.), mid + vec3(-16., -16., -7.), mid), HOSE);
  add(m, hose(p, mid, mid + vec3(16., 16., 7.), above, inlet), HOSE);
  vec3 way = normalize(above - inlet);
  add(m, cap(p, inlet - way * 2., inlet + way * 4., 5.2), CAP);

  // Bebedouro: uma tampa de garrafa virada para cima, presa na garrafa de água, com a ponta de uma caneta e uma tachinha
  vec3 g = p - FOUNTAIN_AT;
  float wide_ = uStation[26], tall_ = uStation[28];
  // Rasa por dentro: a água fica quase na borda
  add(m, max(cyl(g - vec3(0, tall_ * .5, 0), tall_ * .5, wide_, 1.2), -cyl(g - vec3(0, tall_ + 1., 0), 4., wide_ - 1.8, .6)), BASIN);
  vec3 tip = vec3(uStation[30], tall_ + uStation[31], 0);
  add(m, cap(g, vec3(tip.x + 1.6, 1.5, 0), vec3(tip.x + 1.6, tip.y - 2., 0), 1.7), BRONZE);
  add(m, cap(g, vec3(tip.x + 1.6, tip.y - 2., 0), tip, 1.3), BRONZE);
  // O botão, do lado do vidro
  add(m, cylz(g - vec3(-5., tall_ - 3.2, wide_ * .93 + .6), 1.4, 3.2, .8), METAL);

  vec3 b = p - BOTTLE_AT;
  // Em duas linhas: dentro de `add`, a tampa que ela põe em `m` se perderia
  float body_ = waterBottle(m, e, bottleWaist(e));
  add(m, body_, BOTTLE);
  // Da base, a água limpa sai por um tubo de caneta, que sobe ao lado da garrafa até o cano do teto. As curvas e as
  // emendas são tampas azuis
  float pipeY = H - uWater[2], back = BACK + uWater[3] - BOTTLE_AT.z;
  vec3 tube = vec3(p.x - uStation[23], p.y, b.z);
  add(m, max(hexagon(tube.xz, uWater[0]), max(uStation[24] - p.y, p.y - pipeY)), PEN);
  add(m, cap(tube, vec3(BOTTLE_AT.x + uStation[17] - 2. - uStation[23], uStation[24], 0), vec3(0, uStation[24], 0), uWater[1]), CAP);
  add(m, cap(tube, vec3(0, uStation[24], 0), vec3(0, uStation[24] + 9., 0), uWater[1]), CAP);
  add(m, cap(tube, vec3(0, pipeY - 6., 0), vec3(0, pipeY, 0), uWater[1]), CAP);
  add(m, cap(tube, vec3(0, pipeY, 0), vec3(0, pipeY, back), uWater[1]), CAP);
  add(m, cyl(vec3(tube.y - pipeY, tube.x, tube.z - back), 6.5, uWater[1], 1.), CAP);
  // O cano de PVC da casa: sai da parede por um anel de metal, faz a curva em um joelho e sobe até a base da bomba
  vec3 w = p - INLET_AT;
  float wide = uStation[22], turnZ = uStation[4] - BACK;
  add(m, cylz(w - vec3(0, 0, turnZ * .5), turnZ * .5, wide, .3), PVC);
  float rise = (PUMP_AT.y - INLET_AT.y) * .5;
  add(m, cyl(w - vec3(0, rise, turnZ), rise, wide, .3), PVC);
  vec3 bend = w - vec3(0, 0, turnZ);
  add(m, length(bend) - wide - 2.2, PVC);
  add(m, cylz(bend + vec3(0, 0, 8.), 8., wide + 2.2, .8), PVC);
  add(m, cyl(bend - vec3(0, 8., 0), 8., wide + 2.2, .8), PVC);
  add(m, cylz(w - vec3(0, 0, 1.2), 1.2, wide + 6., .8), METAL);
  add(m, cyl(p - vec3(uStation[20], PUMP_AT.y - 2.5, uStation[4]), 4., wide + 4., 1.2), BLACK);
}
/** Um dos desenhos da folha. `u`: de 0 a 1, a partir do canto de baixo. */
vec4 waterPrint(int i, vec2 u) {
  vec4 ink = textureLod(uWaterPrints, uPrints[i].xy + clamp(u, .004, .996) * uPrints[i].zw, 1.);
  return vec4(pow(ink.rgb, vec3(2.2)), ink.a);
}
/** x a partir do sprinkler mais próximo. */
float fromSprinkler(float x) { vec2 d = x - uSprinklers.xy; return abs(d.x) < abs(d.y) ? d.x : d.y; }
/** O sprinkler, de cabeça para baixo: a emenda, o anel de metal do frasco, a haste e o botão, com o furinho para o vidro. */
void sprinkler(inout vec2 m, vec3 s) {
  float low = H - uWater[5], joint = uWater[1], tip = H - uWater[6];
  add(m, cyl(s - vec3(0, low, 0), 4.6, joint, 1.), CAP);
  add(m, cyl(s - vec3(0, low - 6.6, 0), 2.9, uWater[7], .9), GOLD);
  add(m, cyl(s - vec3(0, low - 10.5, 0), 1.6, 2.2, .3), GOLD);
  float top = low - 11.2, tall = top - tip;
  float button = cyl(s - vec3(0, tip + tall * .5, 0), tall * .5, uWater[8], 1.1);
  vec3 hole = s - vec3(0, tip + tall * .5, uWater[8]);
  add(m, uMode == 1 ? button : max(button, -cylz(hole, 1., 1.7, .1)), SPRAY);
}
/** Canos de água e sprinklers. Medidas em WATER (sim/furniture/). */
void water(inout vec2 m, vec3 p) {
  float r = uWater[0], joint = uWater[1], y = H - uWater[2], z = BACK + uWater[3], low = H - uWater[5], out_ = BACK + uWater[4];
  float bound = max(y - joint - 3. - p.y, 0.);
  // Longe dele, basta uma distância aproximada: os raios e a malha andam mais rápido
  if (bound > 12.) { add(m, bound, PEN); return; }
  float x = fromSprinkler(p.x), end = uSprinklers.w;
  // O principal, de uma parede lateral à outra, e as emendas: uma no ramal, e as outras a cada tubo
  add(m, max(hexagon(vec2(p.z - z, p.y - y), r), abs(p.x) - W - 1.), PEN);
  float side = abs(mod(x + uSprinklers.z * .5, uSprinklers.z) - uSprinklers.z * .5);
  add(m, max(cyl(vec3(p.y - y, side, p.z - z), 6.5, joint, 1.), abs(p.x) - W + .5), CAP);
  // O ramal: uma tampa leva a água até a frente do canudo de ar e sobe; no teto, outro tubo vai até o sprinkler
  vec3 q = vec3(x, p.yz);
  add(m, cap(q, vec3(0, y, z), vec3(0, y, out_), joint - .5), CAP);
  add(m, cap(q, vec3(0, y, out_), vec3(0, low, out_), joint - .5), CAP);
  add(m, cylz(q - vec3(0, low, out_ + 4.), 5., joint - .2, .8), CAP);
  add(m, max(hexagon(q.xy - vec2(0, low), r), max(out_ - p.z, p.z - end)), PEN);
  sprinkler(m, q - vec3(0, 0, end));
}
/** Um ponto visto por uma peça de reposição. No sprinkler, na régua do que pende do teto; nos tubos, y é ao longo dele. */
vec3 fromPart(vec3 p, vec4 part) {
  vec3 q = p - vec3(part.x, 0, part.y);
  float c = cos(part.z), s = sin(part.z), low = H - uWater[5];
  if (part.w > 4.5) {
    q = vec3(q.x * c + q.y * s, q.y * c - q.x * s, q.z);
    if (part.w < 5.5) return q;
    // Apoiado na parede do fundo: a outra ponta recua até ela
    float in_ = (part.y - BACK - uWater[0] * 1.2) / uSpareTube, up = sqrt(1. - in_ * in_);
    return vec3(q.x, q.y * up - q.z * in_, q.z * up + q.y * in_);
  }
  q.xz = vec2(q.x * c - q.z * s, q.x * s + q.z * c);
  if (part.w > 3.5) return vec3(q.y - uWater[7], low - 8. - q.x, q.z);
  return q - vec3(0, uWater[1], 0);
}
/** Um pedaço de tampa azul, oco, em pé. `half_`: metade do comprimento. */
float sleeveOf(vec3 q, float half_, float r) {
  float d = cyl(q, half_, r, .8);
  return uMode == 1 ? d : max(d, -cyl(q, half_ + 2., r - 1.4, .1));
}
/** Peças de reposição do encanamento (SPARE_PARTS, em sim/furniture/). */
void spareParts(inout vec2 m, vec3 p) {
  if (uParts[0].w < .5) return;
  float bound = p.y - uSpareTube - 4.;
  if (bound > 12.) { add(m, bound, CAP); return; }
  float joint = uWater[1];
  for (int i = 0; i < 19; i++) {
    vec4 part = uParts[i];
    if (part.w < .5) break;
    // Longe de uma peça do chão, basta a distância até a bola em volta dela
    float around = length(p - vec3(part.x, 6., part.y)) - 18.;
    if (part.w < 4.5 && around > 10.) { add(m, around, CAP); continue; }
    vec3 q = fromPart(p, part);
    if (part.w > 4.5) {
      float d = max(hexagon(q.xz, uWater[0]), abs(q.y - uSpareTube * .5) - uSpareTube * .5);
      add(m, uMode == 1 ? d : max(d, -cyl(q - vec3(0, uSpareTube, 0), 6., uWater[0] - 1., .1)), DRY);
    } else if (part.w > 3.5) sprinkler(m, q);
    else if (part.w > 2.5) add(m, sleeveOf(q.yxz, 6.5, joint), CAP);
    else {
      // A curva: um braço no chão e o outro para cima ou, na deitada, para o fundo
      vec3 up = part.w > 1.5 ? vec3(q.x, -q.z, q.y) : q;
      up.x += 6.;
      add(m, min(sleeveOf(up.yxz - vec3(0, 7., 0), 7., joint), sleeveOf(up - vec3(0, 7., 0), 7., joint)), CAP);
      add(m, length(up) - joint, CAP);
    }
  }
}
// Geladeira (x, meia largura, altura, meia fundura, z e altura da alça), sanduicheira (x, meia largura, altura da chapa e
// da tampa, z da frente e de trás e avanço da alça), buffet (x, meia largura, altura, z e meia fundura)
// e saleiro (raio, altura, z e x a partir do meio do módulo da direita).
#define FRIDGE_AT vec3(uKitchen[0], 0., uKitchen[4])
#define FRIDGE_SIZE vec3(uKitchen[1], uKitchen[2], uKitchen[3])
/** O meio da sanduicheira, no chão. */
#define STOVE_AT vec3(uKitchen[6], 0., (uKitchen[10] + uKitchen[11]) * .5)
#define STOVE_SIZE vec3(uKitchen[7], uKitchen[8], (uKitchen[10] - uKitchen[11]) * .5)
/** Relógio: altura do meio, raio, grossura e mostrador. */
#define WATCH_SIZE vec3(uKitchen[23], uKitchen[24], uKitchen[25])
/** Marca na frente da sanduicheira: largura dividida pela altura; altura do meio e metade da largura. */
#define BADGE_RATIO uKitchen[35]
#define BADGE_FRONT vec2(uKitchen[36], uKitchen[37])
/** Calendário: altura do meio; e metade da largura, da altura e a grossura. */
#define CALENDAR_AT vec3(uWall.y, uKitchen[26], BACK)
#define CALENDAR_SIZE vec3(uKitchen[27], uKitchen[28], uKitchen[29])
/** Prateleiras: altura das duas; metade da largura, fundura e grossura. */
#define SHELF_LOW uKitchen[30]
#define SHELF_HIGH uKitchen[31]
#define SHELF_SIZE vec3(uKitchen[32], uKitchen[33], uKitchen[34])
/** Um ponto a partir do meio do relógio, na parede. */
vec3 fromWatch(vec3 p) { return p - vec3(uWall.x, uKitchen[22], BACK); }
#define BUFFET_AT vec3(uKitchen[13], 0., uKitchen[16])
/** Uma caixa de fósforos, da largura do balcão: são 2, uma atrás da outra, em 3 camadas (MATCHBOX, em sim/furniture/). */
#define MATCHBOX_SIZE vec3(uKitchen[14] * 2., uKitchen[15] / 3., uKitchen[17])
/** Travessas do buffet: x = fileira (0 = a da frente, 1 = a da parede) e y = coluna, 0 ou 1, a cada 32 unidades. */
#define DISH_WIDE 12.9
vec2 dishCell(vec3 b) { return vec2(step(b.z, 0.), step(0., b.x)); }
vec2 dishAt(vec2 cell) { return vec2(cell.y * 32. - 16., (.5 - cell.x) * MATCHBOX_SIZE.z); }
/**
 * O que há em cada uma: na frente, uma comida e a travessa em que se serve (2); na parede, os pratos (0) e a comida mais alta.
 * As comidas mudam de um módulo para o outro: salsicha e queijo, tomate e cenoura, brócolis e queijo.
 */
float dishId(vec2 cell, float module) {
  if (cell.x < .5) return cell.y > .5 ? 2. : module < .5 ? 3. : module < 1.5 ? 7. : 1.;
  return cell.y < .5 ? 0. : module == 1. ? 6. : 5.;
}
/** Quanto a travessa fica acima do tampo: a fileira da parede sobe uma caixa, para a da frente não a esconder. */
float dishLift(vec2 cell) { return cell.x * MATCHBOX_SIZE.y; }
/** Rodelas quase deitadas, duas a duas: baixas, porque ficam na frente da travessa em que os Reds servem. */
vec3 flatAt(vec3 d, float i) {
  vec3 q = d - vec3(mod(i, 2.) * 15.6 - 7.8, 7.4, 6.4 - floor(i / 2.) * 11.);
  q.yz = rot(-1.05) * q.yz;
  return q;
}
/** Rodelas em fila, inclinadas como telhas, de cara para o vidro. `d`: a partir do meio da travessa; o eixo é z. */
vec3 sliceAt(vec3 d, float i) {
  vec3 q = d - vec3(mod(i, 2.) * 2.4 - 1.2, 10., 7.8 - i * 5.2);
  q.yz = rot(-.6) * q.yz;
  return q;
}
/** Os três tomates da travessa. */
vec3 tomatoAt(vec3 d, float i) { float a = i * 2.0944 + .52; return d - vec3(cos(a) * 8.4, 9., sin(a) * 8.4); }
/** Prateleira da geladeira. */
const float SHELF = 62.;
/** Panelinha na chapa: a partir do meio da sanduicheira. */
const vec3 POT_AT = vec3(-30., 0., 22.);
const float POT_TALL = 19.;
/** Alça em arco, no plano xy: começa em x = `wide` e avança `out_`. É simétrica. */
float arch(vec3 p, float wide, float out_, float r) {
  p.x = abs(p.x);
  vec3 a = vec3(wide, -4., 0), b = vec3(wide - 2., out_ * .55, 0), c = vec3(wide - 12., out_ - r, 0);
  return min(min(cap(p, a, b, r), cap(p, b, c, r)), cap(p, c, vec3(0, out_ - r + 1., 0), r));
}
/** Raminho de brócolis em pé, de uns 14 de altura. */
float broccoli(vec3 q) {
  float d = ell(q - vec3(0, 10.4, 0), vec3(4.6, 4., 4.6));
  for (int i = 0; i < 5; i++) { float a = float(i) * 1.2566; d = min(d, length(q - vec3(cos(a) * 4., 8.8, sin(a) * 4.)) - 3.1); }
  d += .3 * sin(q.x * 2.3) * sin(q.y * 2.4) * sin(q.z * 2.2);
  return min(d, cap(q, vec3(0, 1.4, 0), vec3(0, 7., 0), 1.7));
}
float popcorn(vec3 q) {
  float d = length(q - vec3(0, 5., 0)) - 5.;
  d = smin(d, length(q - vec3(4.4, 4., 1.5)) - 4., 1.);
  d = smin(d, length(q - vec3(-4., 4.4, 1.)) - 4.2, 1.);
  return smin(d, length(q - vec3(.6, 8.4, 2.)) - 3.6, 1.);
}
/**
 * Cozinha: uma estação por módulo. O mini cooler, a sanduicheira aberta e o balcão de buffet.
 * A porta do cooler e a frigideira são do jogo (kitchen.ts).
 */
/** Um ponto a partir da cadeira mais perto dele. */
vec3 fromStool(vec3 p) {
  vec2 near = p.xz - uDiner[0], far = p.xz - uDiner[1];
  vec2 q = dot(near, near) < dot(far, far) ? near : far;
  return vec3(q.x, p.y, q.y);
}
/** A mesa, um carretel de linha em pé, e as duas cadeiras: rolhas de vinho cortadas ao meio, também em pé. */
void diner(inout vec2 m, vec3 p) {
  vec3 t = p - vec3(uTable.x, 0, uTable.y);
  float wide = uTable.z, tall = uTable.w;
  // Do lado do vidro fica a primeira cadeira; do fundo, a segunda. As duas, à esquerda da mesa
  vec2 low = vec2(min(uDiner[0].x, uDiner[1].x), uDiner[1].y) - uStool.x, high = vec2(uTable.x + wide, uDiner[0].y + uStool.x);
  vec2 mid = (low + high) * .5;
  float far = box(p - vec3(mid.x, tall * .5, mid.y), vec3((high.x - low.x) * .5, tall * .5, (high.y - low.y) * .5) + 2., 0.);
  if (far > 10.) { add(m, far, SPOOL); return; }
  add(m, cyl(t - vec3(0, 2.6, 0), 2.6, wide, .8), SPOOL);
  add(m, cyl(t - vec3(0, tall - 2.6, 0), 2.6, wide, .8), SPOOL);
  // A linha enrolada, mais gorda no meio
  float y = (t.y - tall * .5) / (tall * .5);
  add(m, max(length(t.xz) - 15.5 + 2.2 * y * y, abs(t.y - tall * .5) - tall * .5 + 4.) * .9, THREAD);
  // A rolha, um pouco apertada no meio, como sai do gargalo
  vec3 c = fromStool(p);
  float pinch = .5 * (1. - pow(abs(c.y / uStool.y * 2. - 1.), 2.));
  add(m, cyl(c - vec3(0, uStool.y * .5, 0), uStool.y * .5, uStool.x - pinch, .9) * .95, CORK);
}
void kitchen(inout vec2 m, vec3 p) {
  vec3 whole = p;
  p.x = inModule(p.x);
  // Os fios da sanduicheira e da geladeira sobem pela parede até os do teto. Vêm antes do atalho abaixo, que os cortaria
  // junto ao cano de água. O da geladeira some atrás dela, ao lado da alça.
  vec3 cord = vec3(uKitchen[6] + uKitchen[7] + uKitchen[38], 24., BACK + 3.);
  add(m, cap(p, vec3(cord.x - 10., 18., uKitchen[11] + 10.), cord, uPower[0]), WIRE);
  add(m, cap(p, cord, vec3(cord.x, H - 5., cord.z), uPower[0]), WIRE);
  float behind = uKitchen[0] + 27.;
  add(m, cap(p, vec3(behind, uKitchen[2] - 20., cord.z), vec3(behind, H - 5., cord.z), uPower[0]), WIRE);
  // Longe de tudo, basta uma distância aproximada
  // Até a frente da geladeira ou a da cadeira mais perto do vidro
  float front = max(uKitchen[10] + uKitchen[12], uDiner[0].y + uStool.x);
  float bound = max(p.z - front - 3., p.y - 159.);
  if (bound > 12.) { add(m, bound, COOLER); return; }

  // A geladeira: um mini cooler de cantos redondos, aberto para a frente
  vec3 size = FRIDGE_SIZE, k = p - FRIDGE_AT;
  float around = box(k - vec3(0, 74., 0), vec3(size.x, 76., size.z) + 2., 0.);
  if (around > 10.) add(m, around, COOLER);
  else {
    float hollow = box(k - vec3(0, size.y * .5 + 1., 8.), vec3(size.x - 9., size.y * .5 - 10., size.z), 6.);
    add(m, max(box(k - vec3(0, size.y * .5 + 1.5, -1.), vec3(size.x, size.y * .5 - 1.5, size.z - 1.), 11.), -hollow), COOLER);
    // Os pezinhos e a alça
    add(m, cyl(vec3(abs(k.x) - size.x + 13., k.y - 2., abs(k.z) - size.z + 12.), 3., 4.5, .8), COOLER);
    vec3 h = k - vec3(0, size.y, 2.);
    add(m, arch(vec3(h.xy, h.z * .55), 19., uKitchen[5], 3.2), COOLER);
    // A grade preta do meio
    add(m, box(k - vec3(0, SHELF, 0.), vec3(size.x - 8.5, 1.2, size.z - 7.), .6), TRAY);
    // Embaixo: o gelox azul, encostado no fundo, e cubos de gelo de 2 cm
    float ground = 11.;
    add(m, box(k - vec3(-4., ground + 18., -21.), vec3(18., 18., 5.), 4.), GELPACK);
    vec3 i = k - vec3(-15., ground + 8.6, 6.);
    add(m, box(vec3(rot(.12) * i.xz, i.y).xzy, vec3(8.6), 2.), ICE);
    i = k - vec3(-12., ground + 25.8, 5.);
    add(m, box(vec3(rot(.6) * i.xz, i.y).xzy, vec3(8.6), 2.), ICE);
    // Ao lado do gelo, dois tomates-cereja
    add(m, ell(k - vec3(6.4, ground + 8., 11.), vec3(8., 8., 8.)), TOMATO);
    add(m, ell(k - vec3(17., ground + 8., -2.), vec3(8., 8., 8.)), TOMATO);
    // Em cima: cubinhos de queijo, rodelas de salsicha e de cenoura e brócolis
    float shelf = SHELF + 1.2;
    add(m, box(k - vec3(-19., shelf + 5.6, 8.), vec3(5.6), 1.), CHEESE);
    add(m, box(k - vec3(-18.6, shelf + 5.6, -6.), vec3(5.6), 1.), CHEESE);
    i = k - vec3(-18.8, shelf + 16.8, 2.);
    add(m, box(vec3(rot(.4) * i.xz, i.y).xzy, vec3(5.6), 1.), CHEESE);
    for (int b = 0; b < 3; b++) add(m, cyl(k - vec3(-3. + float(b) * .6, shelf + 2.6 + float(b) * 5.1, 9.), 2.5, 8., .8), SAUSAGE);
    for (int b = 0; b < 4; b++) add(m, cyl(k - vec3(-2. - float(b) * .5, shelf + 2.6 + float(b) * 5.1, -9.), 2.5, 8., .8), CARROT);
    add(m, broccoli(k - vec3(15.4, shelf, 9.)), BROCCOLI);
    add(m, broccoli(k - vec3(18., shelf, -5.)), BROCCOLI);
  }

  // O relógio de pulso, sem a pulseira: a caixa com o aro alto, as quatro garras, a coroa e os dois botões
  vec3 w = fromWatch(whole), clock = WATCH_SIZE;
  float away = length(w) - clock.x * 1.5;
  if (away > 8.) add(m, away, WATCH);
  else {
    add(m, max(cylz(w, clock.y, clock.x, 1.2), -cylz(w - vec3(0, 0, clock.y), 1.6, clock.x * clock.z, 0.)), WATCH);
    add(m, box(vec3(abs(w.x) - clock.x * .5, abs(w.y) - clock.x * .92, w.z - 3.), vec3(2.4, clock.x * .27, 3.), 1.2), WATCH);
    add(m, cyl((w - vec3(clock.x + 1.6, 0, clock.y * .5)).yxz, 2.4, 3., .7), WATCH);
    vec3 side = vec3(w.x, abs(w.y), w.z - clock.y * .5);
    side.xy = rot(.5) * side.xy;
    if (side.x < 0.) side.x = 0.;
    add(m, cyl((side - vec3(clock.x + 1.2, 0, 0)).yxz, 2.4, 2.1, .6), WATCH);
  }

  // O calendário, em outra estação
  vec3 page = CALENDAR_SIZE;
  add(m, box(whole - CALENDAR_AT - vec3(0, 0, page.z * .5), vec3(page.xy, page.z * .5 + .4), .5), CALENDAR);

  // As prateleiras, com comidas cruas
  vec3 r = whole - vec3(uWall.z, SHELF_LOW, BACK), ruler = SHELF_SIZE;
  float gap = SHELF_HIGH - SHELF_LOW;
  away = box(r - vec3(0, gap * .5, ruler.y * .5), vec3(ruler.x, gap * .5 + 22., ruler.y * .5) + 2., 0.);
  if (away > 8.) add(m, away, RULER);
  else {
    for (int i = 0; i < 2; i++) {
      vec3 s = r - vec3(0, float(i) * gap, 0);
      add(m, box(s - vec3(0, -ruler.z * .5, ruler.y * .5), vec3(ruler.x, ruler.z * .5, ruler.y * .5), .4), RULER);
      // Palitos de fósforo como mão-francesa
      s.x = abs(s.x);
      add(m, cap(s, vec3(ruler.x - 7., -14., 1.), vec3(ruler.x - 7., -ruler.z - .6, ruler.y * .7), 1.2), RULER);
    }
    add(m, ell(r - vec3(-29., 7.6, 13.), vec3(8., 7.6, 8.)), TOMATO);
    add(m, ell(r - vec3(-11.6, 7.6, 11.), vec3(8., 7.6, 8.)), TOMATO);
    for (int i = 0; i < 3; i++) add(m, cyl(r - vec3(8. + float(i) * .7, 2.6 + float(i) * 5.1, 12.), 2.5, 8.4, .8), CARROT);
    add(m, broccoli((r - vec3(28., 0, 12.)) / 1.2) * 1.2, BROCCOLI);
    vec3 u = r - vec3(0, gap, 0);
    add(m, box(u - vec3(-31., 5.6, 12.), vec3(5.6), 1.), CHEESE);
    add(m, box(u - vec3(-18.6, 5.6, 13.), vec3(5.6), 1.), CHEESE);
    vec3 top = u - vec3(-25., 16.8, 12.);
    top.xz = rot(.4) * top.xz;
    add(m, box(top, vec3(5.6), 1.), CHEESE);
    for (int i = 0; i < 3; i++) add(m, cyl(u - vec3(3. - float(i) * .6, 2.6 + float(i) * 5.1, 12.), 2.5, 8., .8), SAUSAGE);
    add(m, ell(u - vec3(26., 7.6, 12.), vec3(8., 7.6, 8.)), TOMATO);
  }

  // A sanduicheira aberta: a base, com a chapa e a alça para a frente, e a tampa em pé, com a chapa e a alça dela
  vec3 g = p - STOVE_AT, plate = STOVE_SIZE;
  float reach = uKitchen[12];
  around = box(g - vec3(0, 60., reach * .5), vec3(plate.x, 64., plate.z + reach * .5) + 2., 0.);
  if (around > 10.) add(m, around, SANDWICH);
  else {
    const float RIM = 5.;
    float lid = uKitchen[9] - 16.;
    float bed = box(g - vec3(0, plate.y + 6., 7.), vec3(plate.x - RIM, 7.2, plate.z - 7. - RIM), 3.);
    add(m, max(box(g - vec3(0, plate.y * .5 + 2.5, 0), vec3(plate.x, plate.y * .5 - .5, plate.z), 8.), -bed), SANDWICH);
    add(m, box(vec3(abs(g.x), g.y, abs(g.z)) - vec3(plate.x - 13., 2.4, plate.z - 13.), vec3(5., 2.4, 5.), 1.), SANDWICH);
    // A plaquinha da marca, na frente, embaixo da alça
    add(m, box(g - vec3(0, BADGE_FRONT.x, plate.z), vec3(BADGE_FRONT.y, BADGE_FRONT.y / BADGE_RATIO, 1.5), .4), BADGE);
    // Ranhuras de verdade, como as da chapa de grelhar, no sentido da largura
    float groove = .8 * cos(g.z * .95);
    add(m, box(g - vec3(0, plate.y - 4., 7.), vec3(plate.x - RIM - .4, 3.4 + groove * .5, plate.z - 7.4 - RIM), 1.) * .85, GRIDDLE);
    add(m, arch(vec3(g.x, g.z - plate.z, (g.y - plate.y * .62) * .8), 36., reach, 3.6), SANDWICH);
    // A tampa, atrás
    vec3 l = g - vec3(0, plate.y + (lid - plate.y) * .5 + 1., 8. - plate.z);
    vec3 half_ = vec3(plate.x, (lid - plate.y) * .5, 8.);
    float well = box(l - vec3(0, 0, 10.), vec3(half_.x - RIM, half_.y - RIM, 5.5), 3.);
    add(m, max(box(l, half_, 6.5), -well), SANDWICH);
    groove = .8 * cos(l.y * .95);
    add(m, box(l - vec3(0, 0, 3.4), vec3(half_.x - RIM - .4, half_.y - RIM - .4, 2.2 + groove * .5), 1.) * .85, GRIDDLE);
    add(m, arch(vec3(l.x, l.y - half_.y, l.z * .8), 36., 16., 3.6), SANDWICH);
    // As dobradiças
    add(m, cyl(vec3(g.y - plate.y - 1., abs(g.x) - 34., g.z + plate.z - 17.), 5., 3.4, .6), SANDWICH);

    // Na chapa: uma panelinha de pipoca, um ovo de codorna frito e rodelas de salsicha. O lugar da frigideira, que é do
    // jogo, fica livre na frente, à direita
    vec3 f = g - vec3(0, plate.y, 0), c = f - POT_AT;
    float wide = length(c.xz);
    add(m, max(max(wide - 15.5, abs(c.y - POT_TALL * .5) - POT_TALL * .5), -max(wide - 14.3, 1.2 - c.y)) * .9, POT);
    add(m, torus(c - vec3(0, POT_TALL, 0), 15., 1.1), POT);
    add(m, box(vec3(abs(c.x) - 18.6, c.y - 13., c.z), vec3(3.4, 1.2, 4.2), 1.), POT);
    for (int i = 0; i < 6; i++) {
      float a = float(i) * 1.2566;
      vec3 at = i == 5 ? vec3(0, POT_TALL - 3., 0) : vec3(cos(a) * 8.2, POT_TALL - 6.5, sin(a) * 8.2);
      vec3 q = c - at;
      q.xz = rot(a * 2.) * q.xz;
      add(m, popcorn(q), POPCORN);
    }
    vec3 o = f - vec3(-29., 0, -15.);
    float edge = 17. + 1.8 * sin(atan(o.z, o.x) * 3. + 1.) + 1.2 * sin(atan(o.z, o.x) * 7.);
    add(m, max(length(o.xz) - edge, abs(o.y - .7) - 1.) * .8, EGG);
    add(m, max(ell(o - vec3(2., 1.2, 1.), vec3(7.4, 5.2, 7.4)), -o.y), EGG);
    add(m, cyl(f - vec3(8., 2.4, -14.), 2.4, 8.2, .7), SAUSAGE);
    add(m, cyl(f - vec3(28., 2.4, -10.), 2.4, 8.2, .7), SAUSAGE);
    vec3 r = f - vec3(20., 6., -17.);
    r.xy = rot(-.5) * r.xy;
    add(m, cyl(r, 2.4, 8.2, .7), SAUSAGE);
  }
  // O buffet: um balcão de caixas de fósforo empilhadas, com a lixa virada para o vidro
  vec3 b = p - BUFFET_AT;
  vec2 counter = vec2(uKitchen[14], uKitchen[17]);
  float high = uKitchen[15];
  float module = floor((whole.x - p.x - uLeds[0]) / (uLeds[1] - uLeds[0]) + .5);
  around = box(b - vec3(0, 42., 0), vec3(counter.x, 44., counter.y) + 2., 0.);
  // De longe basta a caixa em volta, mas ela precisa contar: sem isso, o raio pula o balcão
  if (around > 10.) add(m, around, MATCHBOX);
  else {
    // Uma peça por camada, um pouco fora do prumo: as divisas entre uma caixa e a vizinha são pintadas (matchbox)
    vec3 one = MATCHBOX_SIZE;
    for (int i = 0; i < 3; i++) {
      vec2 off = i == 0 ? vec2(.4, -.6) : i == 1 ? vec2(-.6, .5) : vec2(.2, 0);
      add(m, box(b - vec3(off.x, (float(i) + .5) * one.y, off.y), vec3(counter.x - .4, one.y * .5, counter.y - .4), .5), MATCHBOX);
    }
    // O degrau, junto à parede: mais uma fileira de caixas
    add(m, box(b - vec3(0, high + one.y * .5 - 1., -one.z * .5), vec3(counter.x - .4, one.y * .5 + 1., one.z * .5 - .3), .6), MATCHBOX);
    // Pinças: grampos de cabelo, deitados nas caixas entre uma travessa e outra
    vec3 g = b - vec3(0, high + .9, one.z * .5);
    vec3 pin = vec3(-2.4, 0, -10.), tip = vec3(-1.4, 0, 10.);
    add(m, min(cap(g, pin, tip, .75), cap(g, pin, tip + vec3(3.6, 0, 0), .75)), METAL);
    // Um prato branco em cada lugar, e o que há em cada um: ver dishId
    // A travessa mais perto e a vizinha: como elas ficam em alturas diferentes, só com a primeira o raio de luz pularia a outra
    vec2 mine = dishCell(b);
    for (int near = 0; near < 2; near++) {
      vec2 cell = near == 0 ? mine : vec2(1. - mine.x, mine.y);
      vec2 at = dishAt(cell);
      float id = dishId(cell, module);
      vec3 d = b - vec3(at.x, high + dishLift(cell), at.y);
      float wide = length(d.xz), turn = atan(d.z, d.x);
      if (id < .5) {
        // No canto, junto à parede: a pilha de pratos limpos
        float pile = 24.;
        add(m, max(wide - DISH_WIDE + 1.2 - .7 * cos(d.y * 3.14), abs(d.y - pile * .5) - pile * .5) * .8, DISH);
      } else {
        add(m, max(max(wide - 9.4 - d.y * 1.1, abs(d.y - 1.7) - 1.7), 0. - (wide * .02 + d.y + .2)) * .7, DISH);
        // A beirada de alface crespa
        float curl = wide - 10.6 - .7 * sin(turn * 9.);
        add(m, (length(vec2(curl, d.y - 3.6 - 1.1 * sin(turn * 13. + 1.))) - 1.5) * .6, LETTUCE);
        if (id == 2.) {
          // A travessa em que os Reds põem a comida: só a cama de alface
          add(m, (ell(d - vec3(0, 2., 0), vec3(9.6, 3.2, 9.6)) + .5 * sin(d.x * 1.4) * sin(d.z * 1.5)) * .7, LETTUCE);
        } else if (id == 3.) {
          // As mesmas comidas da geladeira, no mesmo tamanho (FOOD_SIZE, em sim/residents/food.ts), já prontas
          for (int i = 0; i < 4; i++) add(m, cylz(flatAt(d, float(i)), 2.6, 8.1, .8), SAUSAGE);
        } else if (id == 1.) {
          for (int i = 0; i < 3; i++) {
            float a = float(i) * 2.0944 + 1.57;
            add(m, broccoli((d - vec3(cos(a) * 6.8, 3., sin(a) * 6.8)) / 1.2) * 1.2, BROCCOLI);
          }
        } else if (id == 5.) {
          for (int i = 0; i < 4; i++) {
            float a = float(i) * 2.0944 + .52;
            vec3 q = d - (i == 3 ? vec3(0, 19.4, 0) : vec3(cos(a) * 7., 8., sin(a) * 7.));
            q.xz = rot(a * 1.7) * q.xz;
            add(m, box(q, vec3(5.6), 1.), CHEESE);
          }
        } else if (id == 7.) {
          for (int i = 0; i < 3; i++) add(m, ell(tomatoAt(d, float(i)), vec3(7.4, 6.9, 7.4)), TOMATO);
        } else {
          for (int i = 0; i < 4; i++) add(m, cylz(sliceAt(d, float(i)), 2.6, 8.6, .8), CARROT);
        }
      }
    }
  }

  diner(m, p);

  // Saleiro e pimenteiro, entre dois módulos
  for (int i = 1; i < 3; i++) {
    vec3 v = whole - vec3(uLeds[i] + uKitchen[21], 0, uKitchen[20]);
    float r = uKitchen[18], tall = uKitchen[19];
    float glassy = r - 2.8 * smoothstep(0., tall * .8, v.y);
    // Vidro em oito faces
    float a = mod(atan(v.x, v.z) + .3927, .7854) - .3927;
    add(m, max(length(v.xz) * cos(a) - glassy, max(-v.y, v.y - tall * .8)) * .9, SHAKER);
    add(m, max(cyl(v - vec3(0, tall * .8 + 3., 0), 4., r - 2.6, 1.), -1e3), METAL);
    add(m, max(ell(v - vec3(0, tall * .8 + 7., 0), vec3(r - 2.8, tall * .2 - 7., r - 2.8)), tall * .8 + 6. - v.y), METAL);
  }
}
/**
 * Um ponto visto a partir do meio do exaustor mais perto, como se ele olhasse para a frente (+z). `back`: os da parede do
 * fundo, um por módulo, que só a cozinha tem; senão, os das paredes laterais, um em cada.
 */
vec3 fromExhaust(vec3 p, bool back) {
  if (back) return vec3(inModule(p.x), p.yz) - vec3(uExhaustAt.x, uExhaustSize.x, BACK);
  return vec3((p.z - uExhaustAt.y) * sign(p.x), p.y - uExhaustSize.x, W - abs(p.x));
}
/** Uma caixa de aço, com as venezianas recuadas dentro da moldura. */
float exhaustBox(vec3 fan) {
  float side = uExhaustSize.y, deep = uExhaustSize.z, opening = side * (1. - 2. * uExhaustSize.w);
  // Começa um pouco dentro da parede, sem passar para o outro lado dela
  return max(box(fan - vec3(0, 0, deep * .5 - 1.), vec3(side, side, deep * .5 + 1.), .6), -box(fan - vec3(0, 0, deep), vec3(opening, opening, 2.), 0.));
}
void exhaust(inout vec2 m, vec3 p) {
  add(m, exhaustBox(fromExhaust(p, false)), EXHAUST);
  if (room == 5) add(m, exhaustBox(fromExhaust(p, true)), EXHAUST);
}

void airAndPower(inout vec2 m, vec3 p) {
  add(m, straws(p).x, STRAW);
  water(m, p);
  power(m, p);
}

// ---------- Armário ----------
/** Altura do palito que serve de cabideiro, e de cada prateleira. */
const float RAIL = 121.;
const vec2 CLOSET_SHELVES = vec2(27., 53.);
/** Uma das 5 roupas penduradas, meio de lado para mostrar a frente. x: ombro a ombro; y: a partir do palito, para baixo. */
vec3 fromHanger(vec3 q, float i) {
  vec3 g = q - vec3((i - 2.) * 11., RAIL, uCloset.z * .5);
  g.xz = rot(.95) * g.xz;
  return vec3(g.x, -g.y - 5., g.z);
}
float garment(vec3 g, float i) {
  float x = abs(g.x), d;
  if (i == 3.) {
    // Calça, presa pela cintura
    vec2 leg = vec2(x - 4.5 - .03 * g.y, g.y - 23.);
    d = min(box(vec3(leg, 0), vec3(3.9, 22., 1.), 1.), box(vec3(x, g.y - 5.5, 0), vec3(8.2, 5.5, 1.), 1.));
  } else {
    bool dress = i == 1.;
    float tall = dress ? 47. : i == 2. ? 25. : 28., wide = dress ? 7. + max(g.y - 12., 0.) * .19 : 10.;
    d = max(x - wide, max(g.y - tall, x * .42 - g.y));
    // Mangas curtas no vestido e na camiseta; compridas nas outras
    vec2 cuff_ = dress ? vec2(12., 9.) : i == 2. ? vec2(15.5, 12.) : vec2(14.5, 25.);
    d = smin(d, cap(vec3(x, g.y, 0), vec3(7.5, 5.6, 0), vec3(cuff_, 0), dress ? 2.8 : 3.3), 1.5);
    d = max(d, 3.4 - length(vec2(x, g.y + .4)));
  }
  // Pregas do pano pendurado, mais fundas perto da barra
  float thick = 1.9 + .9 * sin(g.x * .85 + i * 2.) * smoothstep(2., 26., g.y);
  vec2 e = vec2(d + 1.2, abs(g.z) - thick + 1.2);
  return (min(max(e.x, e.y), 0.) + length(max(e, 0.)) - 1.2) * .75;
}
/**
 * O armário do quarto: caixas de creme dental achatadas, um palito de dente como cabideiro, cabides de clipe de
 * papel e roupas, que são só enfeite. As portas são do jogo (Closets3D.ts).
 */
void wardrobe(inout vec2 m, vec3 p) {
  vec3 q = p - vec3(0, 0, BACK);
  float w = uCloset.x, h = uCloset.y, d = uCloset.z, t = uCloset.w * .5;
  float around = box(q - vec3(0, h * .5, d * .5), vec3(w, h * .5, d * .5) + 2., 0.);
  if (around > 10.) { add(m, around, CARTON); return; }
  add(m, box(vec3(abs(q.x) - w + t, q.y - h * .5, q.z - d * .5), vec3(t, h * .5, d * .5), .5), CARTON);
  add(m, box(vec3(q.x, abs(q.y - h * .5) - h * .5 + t, q.z - d * .5), vec3(w, t, d * .5), .5), CARTON);
  add(m, box(q - vec3(0, h * .5, 1.), vec3(w - 1., h * .5 - 1., 1.), .3), CARTON);
  for (int i = 0; i < 2; i++) {
    float shelf = i == 0 ? CLOSET_SHELVES.x : CLOSET_SHELVES.y;
    add(m, box(q - vec3(0, shelf, d * .5 - 1.), vec3(w - t, t, d * .5 - 1.), .5), CARTON);
    // Três pilhas de roupa dobrada em cada uma
    float pile = clamp(floor(q.x / 22. + .5), -1., 1.);
    for (int j = 0; j < 3; j++) {
      if (i == 1 && j == 2) continue;
      vec3 f = q - vec3(pile * 22. + (hash(vec2(float(j), pile + float(i) * 3.)) - .5) * 1.6, shelf + t + 2.4 + float(j) * 4.7, d * .5 + 1.);
      add(m, box(f, vec3(9.2, 2.35, 13.5), 2.1), FOLDED);
    }
  }
  add(m, cap(q, vec3(-w, RAIL, d * .5), vec3(w, RAIL, d * .5), 1.15), TOOTHPICK);
  for (int i = 0; i < 5; i++) {
    vec3 g = fromHanger(q, float(i));
    add(m, garment(g, float(i)), GARMENT + float(i));
    // O gancho do cabide
    add(m, max(torus(vec3(g.x, g.z, g.y + 4.2), 2.2, .7), g.y + 4.2 - 1.6), METAL);
    add(m, cap(g, vec3(0, -2.4, 0), vec3(0, 3., 0), .7), METAL);
    if (i == 3) add(m, cap(g, vec3(-8., 1.2, 0), vec3(8., 1.2, 0), .8), METAL);
  }
  // Embaixo, três pares de tênis
  vec3 s = q - vec3(clamp(floor(q.x / 22. + .5), -1., 1.) * 22., 2. * t, d * .5 + 2.);
  s.x = abs(s.x) - 4.7;
  float shoe = cap(s, vec3(0, 3.4, -5.), vec3(0, 2.8, 6.5), 3.7);
  shoe = smin(shoe, cap(s, vec3(0, 3.4, -5.), vec3(0, 7.6, -5.4), 3.3), 3.);
  shoe = max(shoe, -cap(s, vec3(0, 8., -5.4), vec3(0, 14., -5.6), 2.3));
  add(m, max(shoe, -s.y), SHOE);
}

void bedroom(inout vec2 m, vec3 p) {
  airAndPower(m, p);
  int bed = BED;
  bunkBed(m, vec3((p.x - uAt[bed]) * INNER(bed), p.y, p.z - BED_Z));
  wardrobe(m, vec3(inModule(p.x), p.yz));

  // Tapete acolchoado
  float rug = 2. * W / floor(W / 49. + .5);
  vec3 t = vec3(mod(p.x + W, rug) - rug * .5, p.y, p.z - 44.);
  float puff = .9 * sin(t.x * .2) * sin(t.z * .2);
  if (abs(p.x) < W + 1.) add(m, (box(t - vec3(0, .2, 0), vec3(rug * .5 - 3., 2.4, 34.), 2.) - puff * .4) * .8, MAT);
}

// ---------- Depósito ----------
// Gaveteiro (x, meia largura, altura e fundura), latinhas (x do meio das duas, meia largura, altura, fundura, grossura da
// tampa e vão entre elas), porta-comprimidos (x, meia largura, altura de cada um e fundura), mesa (x, z do
// meio e metade de cada lado), cadeira (x, z do meio, giro e altura), furos do painel, ganchos (y, x do primeiro e quanto saem)
// e camadas do gaveteiro.
#define DRAWERS_AT vec3(uStorage[0], 0., BACK)
#define DRAWERS_SIZE vec3(uStorage[1], uStorage[2], uStorage[3])
#define TINS_AT vec3(uStorage[4], uStorage[6] * .5, BACK)
#define TIN_SIZE vec3(uStorage[5], uStorage[6], uStorage[7])
#define PILLS_AT vec3(uStorage[10], 0., BACK)
#define PILLS_SIZE vec3(uStorage[11], uStorage[12], uStorage[13])
#define DESK_AT vec3(uStorage[14], 0., uStorage[15])
#define DESK_HALF vec2(uStorage[16], uStorage[17])
#define CHAIR_AT vec3(uStorage[18], 0., uStorage[19])
/** Blocos de montar: de um pino ao outro, altura do bloco e da placa. */
#define STUD (.8 * uCm)
#define BLOCK (.96 * uCm)
#define PLATE (.32 * uCm)
#define PEG uStorage[22]
/** Camadas de caixas de fósforo. */
#define ROWS uStorage[26]
/** A gaveta e a tampinha que os Reds abrem: coluna e fileira. A tampa da lata é a da direita. No jogo, elas são peças à parte. */
#define USED_DRAWER vec2(uStorage[27], uStorage[28])
#define USED_PILL vec2(uStorage[29], uStorage[30])
/** O papel em cima da mesa: x, z e metade de cada lado; e o giro dele, que é o da cadeira. */
#define PAPER_AT vec2(uStorage[31], uStorage[32])
#define PAPER_HALF vec2(uStorage[33], uStorage[34])
#define PAPER_TOP uStorage[35]
/** Gavetas abertas: coluna, fileira a partir de baixo e quanto saem. */
const vec3 OPEN_DRAWERS[2] = vec3[2](vec3(0, 2, 16), vec3(2, 1, 11));
/** A tampinha aberta de cada porta-comprimidos, de baixo para cima. */
const float OPEN_PILLS[3] = float[3](4., 3., 5.);
/** Latinha vista de frente: cantos redondos no plano xy. `half_`: metade de cada lado. */
float tinShape(vec3 q, vec3 half_, float e) {
  // Cantos bem redondos, como os de uma lata de sardinha
  const float ROUND = 14.;
  vec2 d = abs(q.xy) - half_.xy + ROUND;
  vec2 w = vec2(length(max(d, 0.)) + min(max(d.x, d.y), 0.) - ROUND, abs(q.z) - half_.z) + e;
  return min(max(w.x, w.y), 0.) + length(max(w, 0.)) - e;
}
/** Um ponto visto pela tampa, que gira pelo lado direito. `q`: a partir do meio da latinha, na parede. z = 0 no meio dela. */
vec3 tinLid(vec3 q, float open) {
  vec2 v = q.xz - vec2(uStorage[5], uStorage[7] - uStorage[8]);
  float c = cos(open), s = sin(open);
  return vec3(uStorage[5] - dot(v, vec2(-c, s)), q.y, dot(v, vec2(s, c)) - uStorage[8] * .5);
}
/** Palito de picolé deitado ao longo de x, de pontas redondas. `long_`: metade do comprimento. */
float popsicle(vec3 q, float long_) {
  return max(length(vec2(max(abs(q.x) - long_ + 4.3, 0.), q.y)) - 4.3, abs(q.z) - .9);
}
/** Mesa de escritório de blocos de montar: um pé estreito, um gaveteiro junto à parede, um painel na frente e o tampo. */
void desk(inout vec2 m, vec3 p) {
  vec3 q = p - DESK_AT;
  vec2 half_ = DESK_HALF;
  float legs = 4. * BLOCK, top = legs + PLATE;
  float around = box(q - vec3(0, top * .5, 0), vec3(half_.x, top * .5 + 1., half_.y) + 2., 0.);
  if (around > 8.) { add(m, around, BRICK); return; }
  float y = q.y - legs * .5;
  add(m, box(vec3(q.x + half_.x - STUD, y, q.z), vec3(STUD, legs * .5, half_.y) - .1, .3), BRICK);
  add(m, box(vec3(q.x - half_.x + 2. * STUD, y, q.z), vec3(2. * STUD, legs * .5, half_.y) - .1, .3), BRICK);
  add(m, box(q - vec3(0, legs - BLOCK, half_.y - STUD * 1.5), vec3(half_.x - .2, BLOCK, STUD * .5) - .1, .3), BRICK);
  add(m, box(q - vec3(0, legs + PLATE * .5, 0), vec3(half_.x, PLATE * .5, half_.y) - .1, .3), BRICK);
  // O papel, em cima dos pinos, na direção de quem se senta
  vec2 sheet = rot(uStorage[20]) * (p.xz - PAPER_AT);
  add(m, box(vec3(sheet.x, p.y - PAPER_TOP, sheet.y), vec3(PAPER_HALF.x, .35, PAPER_HALF.y), .1), BRICK);
  // Os pinos do tampo
  vec2 stud = (clamp(floor(q.xz / STUD), -half_ / STUD, half_ / STUD - 1.) + .5) * STUD;
  add(m, cyl(vec3(q.x - stud.x, q.y - top - .7, q.z - stud.y), .9, .24 * uCm, .3), BRICK);
}
/** Cadeira de palitos de picolé cortados. O encosto fica em +z, antes do giro. */
void chair(inout vec2 m, vec3 p) {
  vec3 q = p - CHAIR_AT;
  float high = uStorage[21], seat = 23.;
  float around = box(q - vec3(0, high * .5, 0), vec3(22., high * .5 + 2., 22.), 0.);
  if (around > 8.) { add(m, around, STICK); return; }
  q.xz = rot(uStorage[20]) * q.xz;
  // O assento: três palitos lado a lado
  float col = clamp(floor(q.x / 8.8 + .5), -1., 1.) * 8.8;
  add(m, box(q - vec3(col, seat, 0), vec3(4.2, .9, 13.), .5), STICK);
  float side = abs(q.x) - 14.1;
  // Pés da frente, e os de trás, que sobem até o encosto
  add(m, box(vec3(side, q.y - seat * .5, q.z + 8.), vec3(.9, seat * .5, 4.3), .4), STICK);
  add(m, max(popsicle(vec3(q.y - high * .5 + 3., q.z - 8., side), high * .5 + 3.), -q.y), STICK);
  // As travessas do encosto e as que seguram o assento
  add(m, popsicle(vec3(q.x, q.y - high + 6., q.z - 13.2), 18.), STICK);
  add(m, popsicle(vec3(q.x, q.y - high + 18., q.z - 13.2), 18.), STICK);
  add(m, box(vec3(q.x, q.y - seat + 5.3, abs(q.z) - 13.2), vec3(15., 4.3, .9), .4), STICK);
}
/** Um móvel por tipo de item: roupas, armas e bugigangas. Tudo vazio: os itens ainda não existem. */
void storage(inout vec2 m, vec3 p) {
  p.x = inModule(p.x);
  desk(m, p);
  chair(m, p);
  // A mesa do módulo vizinho fica rente à divisa: sem contá-la, o raio que vem deste lado passaria por dentro dela
  if (p.x < -140.) desk(m, p + vec3(PEG * 18., 0, 0));
  // Longe de tudo, basta uma distância aproximada
  float bound = max(p.z - BACK - DRAWERS_SIZE.z - 26., p.y - uStorage[23] - 8.);
  if (bound > 12.) { add(m, bound, DRAWER); return; }

  // O gaveteiro: camadas de 3 caixas de fósforo. Os puxadores são cabeças de percevejo
  vec3 q = p - DRAWERS_AT, size = DRAWERS_SIZE;
  float around = box(q - vec3(0, size.y * .5, size.z * .5 + 12.), vec3(size.x, size.y * .5, size.z * .5 + 12.) + 2., 0.);
  if (around > 10.) add(m, around, DRAWER);
  else {
    vec2 one = vec2(size.x * 2. / 3., size.y / ROWS);
    float boxes = box(q - vec3(0, size.y * .5, size.z * .5), vec3(size.x, size.y * .5, size.z * .5), .6);
    // O vão da gaveta que os Reds abrem
    vec3 gap = vec3((USED_DRAWER.x + .5) * one.x - size.x, (USED_DRAWER.y + .5) * one.y, size.z - 14.);
    if (uShut < .5) boxes = max(boxes, -box(q - gap, vec3(one * .5 - vec2(1.5, 1.3), 16.), .3));
    add(m, boxes, DRAWER);
    vec2 cell = clamp(floor((q.xy + vec2(size.x, 0)) / one), vec2(0), vec2(2, ROWS - 1.));
    vec2 k = q.xy + vec2(size.x, 0) - (cell + .5) * one;
    bool shut = true;
    bool used = cell == USED_DRAWER && uShut < .5;
    if (used) shut = false;
    for (int i = 0; i < 2; i++) {
      vec3 open = OPEN_DRAWERS[i];
      if (cell == open.xy) shut = false;
      vec3 d = q - vec3((open.x + .5) * one.x - size.x, (open.y + .5) * one.y, size.z + open.z * .5 - 1.);
      vec3 half_ = vec3(one * .5 - vec2(1., .9), open.z * .5 + 1.);
      add(m, max(box(d, half_, .4), -box(d - vec3(0, 2.2, -.4), half_ - vec3(2., .4, 2.), .3)), DRAWER);
      add(m, cylz(d - vec3(0, 0, half_.z + 1.2), 1.4, 2.7, .8), GOLD);
    }
    if (shut) add(m, cylz(vec3(k, q.z - size.z - 1.2), 1.4, 2.7, .8), GOLD);
  }

  // As latinhas em pé: a da esquerda fechada, e a da direita sem a tampa, que é do jogo, com dois palitos de dente atravessados
  vec3 t = p - TINS_AT, tin = TIN_SIZE;
  float lid = uStorage[8], deep = tin.z - lid;
  around = box(t - vec3(0, 0, 32.), vec3(2. * tin.x + 2., tin.y * .5, 32.) + 2., 0.);
  if (around > 10.) add(m, around, TIN);
  else for (float side = -1.; side < 2.; side += 2.) {
    vec3 k = t - vec3(side * (tin.x + uStorage[9] * .5), 0, 0);
    vec3 base = vec3(tin.x - .8, tin.y * .5 - .8, deep * .5), l = tinLid(k, 0.);
    float body = tinShape(k - vec3(0, 0, deep * .5), base, .6), door = tinShape(l, vec3(tin.xy * vec2(1., .5), lid * .5), 1.4);
    if (side > 0. && uShut < .5) {
      body = max(body, -tinShape(k - vec3(0, 0, deep * .5 + 2.), base - vec3(1.9, 1.9, 0), .3));
      door = 1e4;
      vec3 rack = vec3(k.x, abs(k.y) - 17., k.z - deep * .5);
      add(m, max(cap(rack, vec3(-tin.x, 0, 0), vec3(tin.x, 0, 0), 1.2), abs(k.x) - tin.x + 2.), TOOTHPICK);
    }
    add(m, body, TIN);
    add(m, door, TIN);
  }
  // O cadeado de mala, preso na beirada da porta trancada
  vec3 lock = t - vec3(-uStorage[9] * .5 - 9., -27., tin.z + 3.);
  add(m, box(lock, vec3(6.2, 5.4, 2.8), 1.2), GOLD);
  add(m, max(torus((lock - vec3(0, 6.5, 0)).xzy, 4., 1.1), -lock.y + 3.), METAL);

  // Os porta-comprimidos, no chão, encostados na parede
  vec3 w = p - PILLS_AT, pill = PILLS_SIZE;
  around = box(w - vec3(0, pill.y * 1.5, 24.), vec3(pill.x, pill.y * 1.5, 24.) + 2., 0.);
  if (around > 10.) add(m, around, PILLS);
  else {
    float day = pill.x * 2. / 7.;
    for (int i = 0; i < 3; i++) {
      vec3 k = w - vec3(0, (float(i) + .5) * pill.y, pill.z * .5);
      float body = box(k, vec3(pill.x, pill.y * .5 - .5, pill.z * .5), 1.8);
      float x = k.x + pill.x - (OPEN_PILLS[i] + .5) * day;
      vec3 hole = vec3(day * .5 - 1.6, pill.y * .5 - 3., pill.z * .5);
      body = max(body, -box(vec3(x, k.yz) - vec3(0, 0, 5.), hole, 1.));
      // O vão da tampinha que os Reds abrem
      if (float(i) == USED_PILL.y && uShut < .5)
        body = max(body, -box(vec3(k.x + pill.x - (USED_PILL.x + .5) * day, k.yz) - vec3(0, 0, 5.), hole, 1.));
      add(m, body, PILLS);
      // A tampinha dela, para cima e para a frente
      vec3 a = vec3(x, k.y - pill.y * .5 + 3., k.z - pill.z * .5);
      a.yz = rot(-.35) * a.yz;
      add(m, box(a - vec3(0, 0, 11.), vec3(day * .5 - 1.4, 1.1, 11.5), .5), PILLS);
      // O dente por onde se abre cada uma das outras
      float col = clamp(floor((k.x + pill.x) / day), 0., 6.);
      bool missing = vec2(col, i) == USED_PILL && uShut < .5;
      if (col != OPEN_PILLS[i] && !missing) add(m, box(vec3(k.x + pill.x - (col + .5) * day, k.y + pill.y * .5 - 4., k.z - pill.z * .5), vec3(3.4, .9, 1.5), .5), PILLS);
    }
  }

  // Os ganchos, encaixados nos furos do painel e ainda sem nada
  float at = clamp(floor((p.x - uStorage[24]) / (2. * PEG) + .5), 0., 4.) * 2. * PEG + uStorage[24], out_ = uStorage[25];
  vec3 h = p - vec3(at, uStorage[23], BACK);
  add(m, min(cap(h, vec3(0), vec3(0, -2., out_ - 4.), 1.3), cap(h, vec3(0, -2., out_ - 4.), vec3(0, 5., out_), 1.3)), METAL);
  add(m, box(h - vec3(0, -4., .8), vec3(2.6, 7., .9), .5), METAL);
}

// ---------- Ambiente clínico ----------
// Na ordem de clinicNumbers, em bake-rooms.mjs: maca, soros, relógio, cápsulas, frascos, lanterna e esqueleto.
#define GURNEY_AT vec3(uClinic[0], 0., uClinic[1])
#define GURNEY_HALF vec2(uClinic[2], uClinic[3])
/** O alto do estrado, a grossura do colchão e o raio das rodas. */
#define DECK uClinic[4]
#define MATTRESS uClinic[5]
#define CASTER uClinic[6]
#define DRIP_AT vec3(uClinic[8], 0., uClinic[9])
#define DRIP_TOP uClinic[10]
#define DRIP_ARM uClinic[11]
#define SMARTWATCH_AT vec3(uClinic[12], uClinic[13], BACK)
#define SMARTWATCH_SIZE vec3(uClinic[14], uClinic[15], uClinic[16])
#define STRAP uClinic[32]
/** Cada frasco: x, z, raio e altura. */
#define JAR_OF(i) vec4(uClinic[23 + i * 4], uClinic[24 + i * 4], uClinic[25 + i * 4], uClinic[26 + i * 4])
#define TORCH_RADIUS uClinic[31]
/** A lente da lanterna, a outra ponta dela e onde acaba cada clipe. */
#define TORCH_POINT(i) vec3(uClinic[33 + i * 3], uClinic[34 + i * 3], uClinic[35 + i * 3])

/** Uma cápsula caída, vista ao longo dela. `i`: qual das duas. */
vec3 fromCapsule(vec3 p, int i) {
  vec3 q = p - vec3(uClinic[17 + i * 3], .375 * uCm, uClinic[18 + i * 3]);
  q.xz = rot(uClinic[19 + i * 3]) * q.xz;
  return q;
}
/** Um ponto visto pela lanterna: x para o lado, no plano da parede, y ao longo dela, a partir da lente. */
vec3 fromTorch(vec3 p) {
  vec3 way = normalize(TORCH_POINT(1) - TORCH_POINT(0)), side = normalize(vec3(-way.y, way.x, 0)), q = p - TORCH_POINT(0);
  return vec3(dot(q, side), dot(q, way), dot(q, cross(side, way)));
}
/** Um trecho roliço, de `from` a `to`. */
float turnedPart(vec3 q, float from, float to, float r, float e) { return cyl(q - vec3(0, (from + to) * .5, 0), (to - from) * .5, r, e); }
/** Um clipe de papel de `a` a `b`: duas voltas de arame, uma dentro da outra. Na malha, grossa demais para o vão entre elas, a de dentro é uma haste. */
float paperclip(vec3 p, vec3 a, vec3 b) {
  vec3 way = normalize(b - a), side = normalize(cross(way, vec3(0, 0, 1))), q = p - (a + b) * .5;
  vec3 k = vec3(dot(q, way), dot(q, side), dot(q, cross(way, side)));
  float half_ = length(b - a) * .5 + 1.5, wire = uMode == 1 ? 1.4 : .9;
  float outer = length(vec2(length(vec2(max(abs(k.x) - half_ + 5., 0.), k.y)) - 5., k.z)) - wire;
  float inner = length(vec2(length(vec2(max(abs(k.x + 3.) - half_ + 6.5, 0.), k.y)) - (uMode == 1 ? 0. : 2.2), k.z - .6)) - wire;
  return min(outer, inner);
}
/** Uma placa com os quatro cantos redondos, de raio `r`, vistos de frente. */
float roundedSlab(vec3 q, vec3 h, float r) {
  vec2 d = abs(q.xy) - h.xy + r;
  vec2 w = vec2(length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r, abs(q.z) - h.z) + 1.;
  return length(max(w, 0.)) + min(max(w.x, w.y), 0.) - 1.;
}
/**
 * Os frascos de remédio, a partir do fundo. O 0 é o pote de vitaminas, de plástico, com a base e a tampa da mesma largura; o 1,
 * o de antibiótico, de vidro, com ombros redondos e tampa mais estreita.
 */
float jar(vec3 q, float r, float tall, int i) {
  if (i == 0) {
    float pot = min(turnedPart(q, 0., tall * .13, r, 1.4), turnedPart(q, 1., tall * .8, r * .95, 2.));
    return min(pot, turnedPart(q, tall * .795, tall, r, 1.8));
  }
  float glass = smin(turnedPart(q, 0., tall * .72, r, r * .3), turnedPart(q, tall * .6, tall * .83, r * .62, 1.), 7.);
  return min(glass, min(turnedPart(q, tall * .815, tall * .84, r * .76, .6), turnedPart(q, tall * .845, tall, r * .73, 1.4)));
}
/** Um ponto visto pela cartela `i`, a partir do meio dela. O pé está no chão, e o alto encosta na parede. */
vec3 fromBlister(vec3 p, int i) {
  float tall = uBlister[i * 6 + 1], lean = uBlister[i * 6 + 5], c = cos(lean), s = sin(lean);
  vec3 q = p - vec3(uBlister[i * 6], 0., BACK + 2. * tall * s);
  q = vec3(q.x, q.y * c - q.z * s - tall, q.y * s + q.z * c);
  q.xy = rot(uBlister[i * 6 + 4]) * q.xy;
  return q;
}
vec2 blisterHalf(int i) { return vec2(uBlister[i * 6 + 2], uBlister[i * 6 + 3]); }
#define SKELETON_AT vec3(uClinic[45], 0., uClinic[46])
/** O rolo de esparadrapo em que ele fica: raio e altura. */
#define PEDESTAL vec2(uClinic[47], uClinic[48])
/** As juntas, na régua do modelo dos Reds: altura do quadril, do peito e do pescoço. */
#define BONE(i) uClinic[49 + i]
#define BONE_SCALE uClinic[58]
/** Um ponto na régua do esqueleto, com os pés em y = 0. */
vec3 fromSkeleton(vec3 p) { return (p - SKELETON_AT - vec3(0, PEDESTAL.y + 1.5, 0)) / BONE_SCALE; }
#define SKULL vec3(0, BONE(2) + 6.6, .6)
#define RIBS vec3(0, BONE(1) - 1.4, .1)
/** Os ossos de um Red. Costelas, olhos e dentes são só pintados: finos assim, sumiriam na malha. */
float bones(vec3 q) {
  vec3 k = vec3(abs(q.x), q.yz);
  float d = smin(ell(q - SKULL, vec3(6., 5.8, 5.7)), box(q - SKULL - vec3(0, -5., 1.3), vec3(2.6, 1.6, 2.7), 1.3), 1.4);
  // As covas dos olhos
  d = max(d, -ell(k - SKULL - vec3(2.3, -.7, 5.4), vec3(1.6, 1.8, 1.8)));
  d = min(d, cap(q, vec3(0, BONE(0), -.6), SKULL - vec3(0, 4., 1.), 1.05));
  d = min(d, ell(q - RIBS, vec3(4.1, 5.4, 3.1)));
  // Clavículas, bacia e membros, com as pontas mais grossas
  vec3 shoulder = vec3(BONE(3) + .4, BONE(4), 0), elbow = shoulder + vec3(.7, -BONE(5), -.3), wrist = elbow + vec3(.3, -BONE(5) + .6, .9);
  d = min(d, cap(k, vec3(0, BONE(4) + .8, 1.4), shoulder, .85));
  d = min(d, smin(ell(k - vec3(2.1, BONE(0) + .7, 0), vec3(2.6, 2.7, 1.9)), ell(q - vec3(0, BONE(0) - 1.2, .4), vec3(2.2, 1.3, 1.6)), .8));
  vec3 thigh = vec3(BONE(6), BONE(0) - .8, 0), knee = vec3(BONE(6), BONE(7), .4), ankle = vec3(BONE(6), BONE(8) - 1., 0);
  float limbs = min(cap(k, shoulder, elbow, .9), cap(k, elbow, wrist, .85));
  limbs = min(limbs, min(cap(k, thigh, knee, 1.05), cap(k, knee, ankle, .95)));
  float ends = min(length(k - shoulder) - 1.35, min(length(k - elbow) - 1.2, min(length(k - knee) - 1.55, length(k - thigh) - 1.4)));
  d = min(d, smin(limbs, ends, .6));
  d = min(d, ell(k - wrist - vec3(0, -1.9, .2), vec3(1.1, 2.1, .9)));
  return min(d, ell(k - vec3(BONE(6), 1.1, 1.7), vec3(1.5, 1.1, 3.4)));
}
void clinic(inout vec2 m, vec3 p) {
  p.x = inModule(p.x);
  // O módulo vizinho começa a mais de 30 da divisa: o raio nunca anda mais que isso às cegas, senão passaria por dentro dele
  add(m, 228. - abs(p.x), GURNEY);

  // A mesa e a cadeira do depósito, no mesmo lugar do módulo
  desk(m, p);
  chair(m, p);

  // A maca de rodinhas, de palitos: dois X, o estrado com os cabos, as grades e o colchão
  vec3 q = p - GURNEY_AT;
  vec2 bed = GURNEY_HALF;
  float around = box(q - vec3(0, 28., 0), vec3(bed.x + 2., 30., bed.y + 5.), 0.);
  if (around > 8.) add(m, around, GURNEY);
  else {
    vec3 k = vec3(q.xy, abs(q.z));
    float leg = bed.y - 3., low = CASTER + 1., foot = 36., bar = 1.9;
    float wood_ = min(cap(k, vec3(-foot, low, leg), vec3(foot - 6., DECK - 2.5, leg), bar), cap(k, vec3(foot, low, leg - 3.8), vec3(6. - foot, DECK - 2.5, leg - 3.8), bar));
    // Os eixos, e as travessas em que o estrado se apoia
    wood_ = min(wood_, cap(vec3(abs(q.x), k.yz), vec3(foot, low, 0), vec3(foot, low, leg), 1.5));
    wood_ = min(wood_, cap(vec3(abs(q.x), k.yz), vec3(foot - 6., DECK - 2.5, 0), vec3(foot - 6., DECK - 2.5, leg), 1.5));
    // Os dois varões, que passam do estrado e viram cabos, e as ripas
    wood_ = min(wood_, cap(k, vec3(2. - bed.x, DECK, bed.y - 2.), vec3(bed.x - 2., DECK, bed.y - 2.), 2.));
    float slat = clamp(floor(q.x / 11. + .5), -4., 4.) * 11.;
    wood_ = min(wood_, box(q - vec3(slat, DECK + 1.2, 0), vec3(3.4, .9, bed.y - 1.), .4));
    // As grades
    wood_ = min(wood_, cap(k, vec3(-34., DECK + 12., bed.y - 1.), vec3(34., DECK + 12., bed.y - 1.), 1.5));
    float post_ = clamp(floor(q.x / 30. + .5), -1., 1.) * 30.;
    wood_ = min(wood_, cap(k, vec3(post_, DECK, bed.y - 1.), vec3(post_, DECK + 12., bed.y - 1.), 1.4));
    add(m, wood_, GURNEY);
    vec3 pad = q - vec3(0, DECK + 2. + MATTRESS * .5, 0);
    add(m, box(pad, vec3(bed.x - 13., MATTRESS * .5, bed.y - 4.), 3.) + .5 * noise(pad.xz * .16) - .25, GAUZE);
    // As rodas, de borracha, com o miolo de metal
    vec3 wheel = vec3(abs(q.x) - foot, q.y - CASTER, k.z - bed.y - .5);
    add(m, cylz(wheel, 1.7, CASTER, .7), BLACK);
    add(m, cylz(wheel, 2.2, CASTER * .5, .4), METAL);
  }

  // Os frascos, atrás da maca
  for (int i = 0; i < 2; i++) {
    vec4 one = JAR_OF(i);
    add(m, jar(p - vec3(one.x, 0, one.y), one.z, one.w, i), JAR);
  }

  // As cartelas, em pé no chão, apoiadas na parede. A 0 tem a embalagem por cima da metade de baixo, e a 2 é oval
  if (p.z < BACK + 30.) for (int i = 0; i < 3; i++) {
    vec3 k = fromBlister(p, i);
    vec2 size = blisterHalf(i);
    float near_ = box(k - vec3(0, 0, 4.), vec3(size + 5., 6.), 0.);
    if (near_ > 8.) { add(m, near_, BLISTER); continue; }
    float card = i == 2 ? max((length(k.xy / size) - 1.) * size.y, abs(k.z - 1.) - 1.) : roundedSlab(k - vec3(0, 0, 1.), vec3(size, 1.), i == 1 ? 5. : 3.);
    if (i == 0) card = min(card, roundedSlab(k - vec3(0, -size.y * .42, 1.8), vec3(size.x + .4, size.y * .58, 1.8), 1.5));
    for (int j = 0; j < 19; j++) if (int(uTablet[j].w + .5) == i && uTablet[j].z > 0.)
      card = min(card, ell(k - vec3(uTablet[j].xy, 1.8), vec3(uTablet[j].z, uTablet[j].z, 3.)));
    add(m, card, BLISTER);
  } else add(m, p.z - BACK - 20., BLISTER);

  // O esqueleto de estudo: o rolo de esparadrapo, a haste com o gancho e os ossos
  q = p - SKELETON_AT;
  around = box(q - vec3(0, 58., 0), vec3(20., 60., 20.), 0.);
  if (around > 8.) add(m, around, SKELETON);
  else {
    add(m, turnedPart(q, 0., PEDESTAL.y, PEDESTAL.x, .8), TAPE);
    float top_ = PEDESTAL.y + (SKULL.y + 9.) * BONE_SCALE;
    add(m, min(cap(q, vec3(0, PEDESTAL.y, -10.), vec3(0, top_, -10.), 1.4), cap(q, vec3(0, top_, -10.), vec3(0, top_ - 5., 0), 1.4)), METAL);
    add(m, bones(fromSkeleton(p)) * BONE_SCALE, SKELETON);
  }

  // A lanterna, com frisos perto da lente e a presilha de bolso, e os clipes que a seguram
  q = fromTorch(p);
  float long_ = length(TORCH_POINT(1) - TORCH_POINT(0)), wide_ = TORCH_RADIUS;
  around = turnedPart(q, -4., long_ + 4., wide_ + 5., 0.);
  if (around > 8.) add(m, around, TORCH);
  else {
    float light = max(turnedPart(q, 0., 20., wide_, 1.2), -turnedPart(q, -4., 3.5, wide_ - 2., .2));
    for (float i = 0.; i < 3.; i++) light = min(light, turnedPart(q, 20. + i * 3.4, 22.6 + i * 3.4, wide_ - 1. - i * .6, .5));
    light = min(light, turnedPart(q, 19., 35., wide_ * .74, .6));
    light = min(light, turnedPart(q, 34., long_ - 14., wide_ * .7, .6));
    light = min(light, turnedPart(q, long_ - 13., long_, wide_ * .76, 1.4));
    light = min(light, min(cap(q, vec3(wide_ * .5, long_ - 14., 3.), vec3(wide_ + 1., long_ - 16., 4.), 1.3), cap(q, vec3(wide_ + 1., long_ - 16., 4.), vec3(wide_ * .86, 32., 3.), 1.3)));
    add(m, light, TORCH);
  }
  add(m, min(paperclip(p, TORCH_POINT(1), TORCH_POINT(2)), paperclip(p, TORCH_POINT(2), TORCH_POINT(3))), METAL);
  // O fio que acende a lanterna: sai dos fios do teto, no fundo, vem por cima e desce ao lado dos clipes até ela
  float cord = uMode == 1 ? max(uPower[0], 1.45) : uPower[0];
  vec3 tail = TORCH_POINT(1), into = mix(tail, TORCH_POINT(0), .12), over = vec3(tail.x + 17., H - uPower[2], tail.z);
  add(m, cap(p, vec3(over.xy, BACK + 7.), over, cord), WIRE);
  // A descida é uma curva, em pedacinhos: do teto, para baixo, até entrar de lado
  vec3 bow = tail + vec3(22., -4., 4.), from_ = over;
  for (float i = 1.; i < 9.; i++) {
    float t = i / 8.;
    vec3 to_ = mix(mix(over, bow, t), mix(bow, into, t), t);
    add(m, cap(p, from_, to_, cord), WIRE);
    from_ = to_;
  }
  // O esparadrapo que prende o clipe no teto
  add(m, box(p - TORCH_POINT(3), vec3(13., 1.2, 6.), .4), TAPE);

  // Os soros: o cotonete em pé em uma tampa azul, o arame, as duas bolsinhas e os tubos até a maca
  q = p - DRIP_AT;
  around = box(q - vec3(-10., 44., -4.), vec3(26., 50., 18.), 0.);
  if (around > 8.) add(m, around, DRIP);
  else {
    add(m, turnedPart(q, 0., 11., 9., 1.), DRIP);
    add(m, turnedPart(q, 8., DRIP_TOP - 8., 1.4, .2), DRIP);
    add(m, ell(q - vec3(0, DRIP_TOP - 6., 0), vec3(3.2, 8., 3.2)) + noise(q.xy * .8 + q.z) * .3, GAUZE);
    float hang = DRIP_TOP - 17., arm = DRIP_ARM;
    vec3 k = vec3(abs(q.x), q.yz);
    add(m, min(cap(k, vec3(0, hang, 2.), vec3(arm, hang + 2.5, 2.), 1.), cap(k, vec3(arm, hang + 2.5, 2.), vec3(arm, hang - 3., 2.), 1.)), METAL);
    float bag = cap(k, vec3(arm, hang - 7.5, 2.), vec3(arm, hang - 20., 2.), 4.3);
    add(m, smin(bag, cap(k, vec3(arm, hang - 22., 2.), vec3(arm, hang - 28., 2.), 1.7), 2.), DRIP);
    vec3 bedside = vec3(-31., DECK + MATTRESS + 3., -13.);
    for (float side = -1.; side < 2.; side += 2.) {
      vec3 low = vec3(side * arm, 29., -3.);
      add(m, min(cap(q, vec3(side * arm, hang - 28., 2.), low, 1.4), cap(q, low, bedside + vec3(side * 2., 0, 0), 1.4)), DRIP);
    }
  }

  // O relógio, com a pulseira esticada: a caixa de cantos redondos, a tela e a coroa
  q = p - SMARTWATCH_AT;
  vec3 face = SMARTWATCH_SIZE;
  around = box(q - vec3(0, 0, 5.), vec3(face.x + 4., STRAP + 2., 7.), 0.);
  if (around > 8.) add(m, around, SMARTWATCH);
  else {
    add(m, roundedSlab(q - vec3(0, 0, face.z * .5 + 1.), vec3(face.xy, face.z * .5), 9.), SMARTWATCH);
    add(m, box(q - vec3(0, 0, 1.4), vec3(face.x * .72, STRAP, 1.6), .9), SMARTWATCH);
    add(m, cyl((q - vec3(face.x + .8, 7., face.z * .55 + 1.)).yxz, 1.6, 2.6, .5), SMARTWATCH);
  }

  for (int i = 0; i < 2; i++) {
    vec3 k = fromCapsule(p, i);
    add(m, cap(k, vec3(-.65 * uCm, 0, 0), vec3(.65 * uCm, 0, 0), k.x < 0. ? .375 * uCm : .345 * uCm), CAPSULE);
  }
}

// ---------- Laboratório de tecnologia ----------
// Na ordem de labNumbers, em bake-rooms.mjs: telão, mesa de comando, computador quântico, tripés e raio crescedor.
#define PHONE_AT vec3(uLab[0], uLab[1], BACK)
#define PHONE_SIZE vec3(uLab[2], uLab[3], uLab[4])
#define PANEL_AT vec3(uLab[5], uLab[9], uLab[6])
#define PANEL_HALF vec2(uLab[7], uLab[8])
#define QUANTUM_AT vec3(uLab[11], 0., uLab[12])
#define QUANTUM_TOP uLab[14]
#define QUANTUM_GAP uLab[15]
#define TRIPOD_APART uLab[21]
#define TRIPOD_REACH uLab[22]
/** O raio crescedor: a lente, a outra ponta, e os discos da parede. */
#define RAY_HEAD vec3(uLab[23], uLab[24], uLab[25])
#define RAY_TAIL vec3(uLab[26], uLab[27], uLab[28])
#define RAY_RADIUS uLab[29]
#define DISC_RADIUS uLab[34]
#define DISC_THICK uLab[35]
/** Altura do meio do colar de metal dos tripés (TRIPOD_COLLAR, em bake-rooms.mjs). */
const float COLLAR = 32.;

/** Um ponto visto pela calculadora: x para o lado, y para fora da frente dela, z descendo até quem a usa. */
vec3 fromPanel(vec3 p) {
  vec3 q = p - PANEL_AT;
  float c = cos(uLab[10]), s = sin(uLab[10]);
  return vec3(q.x, q.y * c + q.z * s, q.z * c - q.y * s);
}
/** Um ponto visto pelo tripé mais perto, a partir do chão embaixo do meio dele. */
vec3 fromTripod(vec3 p) {
  float x = p.x - PANEL_AT.x;
  return vec3(x - (x < 0. ? -TRIPOD_APART : TRIPOD_APART), p.y, p.z - PANEL_AT.z);
}
/** A borboleta que aperta a articulação, deitada, do lado esquerdo. */
float tripodKnob(vec3 q) { return cyl((q - vec3(-6.6, COLLAR + 8.6, 0)).yxz, 1.8, 3.2, .5); }
/** Minitripé de câmera: três pernas emborrachadas, a coluna, o colar de metal e a articulação. Sem a plaquinha de cima. */
float tripod(vec3 q) {
  float d = cyl(q - vec3(0, COLLAR, 0), 2.7, 6., .6);
  d = min(d, cyl(q - vec3(0, 18., 0), 11., 3., .8));
  // A articulação, e o parafuso que a atravessa
  d = min(d, cyl(q - vec3(0, COLLAR + 4., 0), 2., 3.8, .5));
  d = min(d, box(q - vec3(0, COLLAR + 9., 0), vec3(3.2, 5.5, 2.8), 1.));
  d = min(d, min(tripodKnob(q), cyl((q - vec3(0, COLLAR + 8.6, 0)).yxz, 5.4, 1.5, .3)));
  for (int i = 0; i < 3; i++) {
    float a = 3.14159 + float(i) * 2.0944;
    vec2 way = vec2(sin(a), cos(a));
    // Na perna: x de lado, y ao longo dela, do alto ao pé, e z na grossura
    vec2 top = vec2(4.4, COLLAR - 3.6), down = vec2(TRIPOD_REACH - 2., 2.4) - top;
    float long_ = length(down);
    down /= long_;
    vec2 k = vec2(dot(q.xz, way), q.y) - top;
    vec3 leg = vec3(dot(q.xz, vec2(-way.y, way.x)), dot(k, down) - long_ * .5, k.x * down.y - k.y * down.x);
    d = min(d, box(leg, vec3(3., long_ * .5 + 1.6, 2.1), 1.5));
  }
  return max(d, -q.y);
}
/** Um ponto visto pelo canhão: y ao longo dele, a partir da lente; z para cima. */
vec3 fromRay(vec3 p) {
  vec3 way = normalize(RAY_TAIL - RAY_HEAD), side = normalize(cross(way, vec3(0, 1, 0))), q = p - RAY_HEAD;
  return vec3(dot(q, side), dot(q, way), dot(q, cross(side, way)));
}
/** Um ponto visto pelo disco mais perto: x e y no plano da parede, z para fora dela. */
vec3 fromDisc(vec3 p) {
  float x = p.x < (uLab[30] + uLab[31]) * .5 ? uLab[30] : uLab[31], y = p.y < (uLab[32] + uLab[33]) * .5 ? uLab[32] : uLab[33];
  return p - vec3(x, y, BACK);
}
/** O canhão: anéis de metal em volta de um miolo, com as voltas da bobina, aletas e frisos vermelhos. */
void rayGun(inout vec2 m, vec3 q, float long_) {
  float R = RAY_RADIUS;
  // A lente, no fundo de um aro, e a bobina
  float body_ = max(turnedPart(q, 0., 8., R, 1.2), -turnedPart(q, -4., 4., R - 4., .3));
  body_ = min(body_, turnedPart(q, 7., 20., R - 1.6, .4) - .5 * sin(q.y * 2.4) * step(8., q.y) * step(q.y, 19.));
  // Três discos, cada vez menores, com vãos entre eles
  body_ = min(body_, turnedPart(q, 19., 54., R * .58, .6));
  body_ = min(body_, min(turnedPart(q, 23., 27., R, .8), min(turnedPart(q, 31., 34., R * .92, .8), turnedPart(q, 38., 41., R * .84, .8))));
  // As aletas do dissipador, e a tampa de trás, com quatro parafusos
  float a = (fract(atan(q.x, q.z) / 6.2832 * 10.) - .5) / 10. * 6.2832, r = length(q.xz);
  vec3 k = vec3(r * sin(a), q.y, r * cos(a));
  body_ = min(body_, box(k - vec3(0, 47., R * .62), vec3(1.5, 7., 2.4), .4));
  body_ = min(body_, min(turnedPart(q, 53., long_ - 3., R * .78, 1.4), turnedPart(q, long_ - 4., long_, R * .5, 1.)));
  vec3 bolt = vec3(abs(q.x) - R * .44, q.y, abs(q.z) - R * .44);
  add(m, min(body_, turnedPart(bolt, long_ - 4., long_ - 1., 1.9, .4)), RAY);
}
void growthRay(inout vec2 m, vec3 p) {
  vec3 q = fromRay(p);
  float long_ = length(RAY_TAIL - RAY_HEAD), around = turnedPart(q, -4., long_ + 4., RAY_RADIUS + 4., 0.);
  if (around > 8.) add(m, around, RAY);
  else rayGun(m, q, long_);
  // Dois clipes de papel o prendem ao teto, com esparadrapo
  for (float i = 0.; i < 2.; i++) {
    vec3 at = mix(RAY_HEAD, RAY_TAIL, i < .5 ? .36 : .88);
    float rise = RAY_RADIUS * (i < .5 ? .98 : .76);
    add(m, paperclip(p, at + vec3(0, rise - 3., 0), vec3(at.x, H - 1.5, at.z)), METAL);
    add(m, box(p - vec3(at.x, H - .6, at.z), vec3(11., 1.2, 5.), .4), TAPE);
  }
  // O fio vermelho: sai dos fios do teto, no fundo, vem por cima e desce em curva até a traseira
  float cord = uMode == 1 ? max(uPower[0], 1.45) : uPower[0];
  vec3 into = mix(RAY_HEAD, RAY_TAIL, .86) + vec3(-RAY_RADIUS * .7, 0, 0), over = vec3(into.x - 16., H - uPower[2], into.z + 2.), bow = into + vec3(-20., -12., 4.), from_ = over;
  add(m, cap(p, vec3(over.xy, BACK + 7.), over, cord), WIRE);
  for (float i = 1.; i < 9.; i++) {
    float t = i / 8.;
    vec3 to_ = mix(mix(over, bow, t), mix(bow, into, t), t);
    add(m, cap(p, from_, to_, cord), WIRE);
    from_ = to_;
  }

  // Os discos: o aro, com quatro presilhas, e o vidro, mais fundo
  q = fromDisc(p);
  around = length(q.xy) - DISC_RADIUS - 4.;
  if (max(around, q.z - DISC_THICK - 3.) > 8.) add(m, max(around, q.z - DISC_THICK - 3.), DISC);
  else {
    float ring = max(cylz(q - vec3(0, 0, DISC_THICK * .5), DISC_THICK * .5, DISC_RADIUS, 1.2), -cylz(q - vec3(0, 0, DISC_THICK), 2.4, DISC_RADIUS - 3.6, .4));
    add(m, ring, DISC);
    vec2 k = rot(.7854) * q.xy;
    k = vec2(max(abs(k.x), abs(k.y)), min(abs(k.x), abs(k.y)));
    add(m, box(vec3(k.x - DISC_RADIUS, k.y, q.z - DISC_THICK * .5), vec3(3., 3., DISC_THICK * .5 + 1.), .8), DISC);
  }
  // O fio deles: liga as duas fileiras e sobe até os fios do teto
  for (float i = 0.; i < 2.; i++) {
    float x = uLab[30 + int(i)];
    add(m, cap(p, vec3(x, uLab[32] + DISC_RADIUS, BACK + 2.), vec3(x, uLab[33] - DISC_RADIUS, BACK + 2.), cord), WIRE);
    add(m, cap(p, vec3(x, uLab[33] + DISC_RADIUS, BACK + 2.), vec3(x, H - 6., BACK + 2.), cord), WIRE);
  }
}
void lab(inout vec2 m, vec3 p) {
  p.x = inModule(p.x);

  // O telão, apoiado em dois percevejos
  vec3 q = p - PHONE_AT;
  vec3 screen = PHONE_SIZE;
  add(m, roundedSlab(q - vec3(0, 0, screen.z * .5 + 1.), vec3(screen.xy, screen.z * .5), 7.), PHONE);
  add(m, cylz(vec3(abs(q.x) - screen.x * .6, q.y + screen.y + 3., q.z - 5.), 5., 3.2, .9), GOLD);
  // O cabo dele, que sobe pela frente do cano de água e entra por cima na tampa do computador quântico (pedido do dono)
  vec3 lid = QUANTUM_AT + vec3(0, QUANTUM_TOP, 0) - PHONE_AT;
  vec3 plug = vec3(-screen.x - 5., 0, screen.z * .5 + 1.);
  add(m, box(q - plug, vec3(5.5, 2.8, 2.2), 1.), PLASTIC);
  vec3 start = plug - vec3(5., 0, 0), from_ = start;
  for (float i = 1.; i < 13.; i++) {
    float t = i / 12., s = 1. - t;
    vec3 to_ = s * s * s * start + 3. * s * s * t * (start + vec3(-34., 40., 6.)) + 3. * s * t * t * (lid + vec3(30., 34., -50.)) + t * t * t * (lid + vec3(12., 1., 0));
    add(m, cap(q, from_, to_, 1.6), PLASTIC);
    from_ = to_;
  }

  // A mesa de comando: a calculadora, com 30 teclas, em cima de dois tripés
  q = fromPanel(p);
  add(m, box(q, vec3(PANEL_HALF.x, 2.6, PANEL_HALF.y), 1.6), CONSOLE);
  vec2 button = vec2(clamp(floor(q.x / 11.8) + .5, -4.5, 4.5), clamp(floor((q.z - 2.5) / 8. + .5), 0., 2.));
  add(m, box(q - vec3(button.x * 11.8, 2.8, 2.5 + button.y * 8.), vec3(4.6, 1.3, 3.2), .6), CONSOLE);
  // A plaquinha de cada tripé acompanha a inclinação dela
  add(m, cyl(vec3(abs(q.x) - TRIPOD_APART, q.y + 3.6, q.z), 1.4, 7.5, .4), TRIPOD);
  q = fromTripod(p);
  float stand = box(q - vec3(0, 24., 0), vec3(24., 26., 24.), 0.);
  add(m, stand > 8. ? stand : tripod(q), TRIPOD);

  // O computador quântico: a tampa, as moedas, os fios de cobre, com as voltas deles, e o dedal na ponta
  q = p - QUANTUM_AT;
  float around = box(q - vec3(0, 122., 0), vec3(uLab[13] + 2., 74., uLab[13] + 2.), 0.);
  if (around > 8.) add(m, around, GOLD);
  else {
    add(m, cyl(q - vec3(0, QUANTUM_TOP, 0), 3., uLab[13], 1.2), GOLD);
    float low = QUANTUM_TOP - 4. * QUANTUM_GAP;
    for (int i = 0; i < 4; i++) add(m, cyl(q - vec3(0, QUANTUM_TOP - float(i + 1) * QUANTUM_GAP, 0), 1.3, uLab[16 + i], .4), COIN);
    // Quatro hastes, do teto até a última moeda
    vec2 rod = abs(q.xz) - 4.6;
    add(m, max(length(rod) - 1.4, max(low - q.y, q.y - H - 1.)), GOLD);
    add(m, max(length(abs(q.xz) - 10.5) - 1.5, max(QUANTUM_TOP - q.y, q.y - H - 1.)), GOLD);
    // Seis voltas de fio entre um andar e o seguinte
    float turn = (floor(atan(q.z, q.x) / 1.0472) + .5) * 1.0472;
    vec2 way = vec2(cos(turn), sin(turn));
    vec3 k = vec3(dot(q.xz, way), 0., dot(q.xz, vec2(-way.y, way.x)));
    float step_ = clamp(floor((QUANTUM_TOP - q.y) / QUANTUM_GAP), 0., 3.);
    k.y = q.y - QUANTUM_TOP + (step_ + .5) * QUANTUM_GAP;
    vec2 bow = k.xy - vec2(8., 0);
    float loop_ = length(vec2(length(bow / vec2(.8, 1.)) - QUANTUM_GAP * .46, k.z)) - 1.4;
    add(m, max(loop_, -bow.x) * .8, COPPER);
    float tall = uLab[20];
    add(m, turnedPart(q - vec3(0, low - 2. - tall, 0), 0., tall, 7.6, 3.), COIN);
  }
  // Os dois fios que o ligam à eletricidade
  float cord = uMode == 1 ? max(uPower[0], 1.45) : uPower[0];
  for (float side = -1.; side < 2.; side += 2.) {
    vec3 bend = vec3(QUANTUM_AT.x + side * 3., H - uPower[2], QUANTUM_AT.z - 14.);
    add(m, cap(p, vec3(bend.xy, BACK + 7.), bend, cord), WIRE);
    add(m, cap(p, bend, vec3(bend.x, QUANTUM_TOP + 2., bend.z), cord), WIRE);
  }
  growthRay(m, p);

}

// ---------- Sala de localização de novos Reds ----------
// Na ordem de radarNumbers, em bake-rooms.mjs. Os materiais dela têm números próprios, a partir de RADAR_AT.
const float RADAR_AT = 300., TABLET = 301., REMOTE = 302., DOMINO = 303., TOWER = 304., TART = 305., PINHEAD = 306., HANDSET = 307., TART_PIN = 308., DIE = 309., CHART = 310.,
  COMPASS = 311., TRACKER = 314., GLOBE = 316., STEEL = 317., RUBBER = 318.;
#define TABLET_AT vec3(uRadar[0], uRadar[1], BACK)
#define TABLET_SIZE vec3(uRadar[2], uRadar[3], uRadar[4])
#define REMOTE_AT vec3(uRadar[5], uRadar[6], uRadar[7])
#define REMOTE_HALF vec2(uRadar[8], uRadar[9])
#define DOMINO_APART uRadar[11]
#define DOMINO_HALF vec3(uRadar[12], uRadar[13] * .5, uRadar[14])
#define ANTENNA_AT vec3(uRadar[15], 0., uRadar[16])
#define TOWER_SIZE vec2(uRadar[17], uRadar[18])
#define TART_AT vec3(uRadar[15], uRadar[19], uRadar[16])
#define TART_SIZE vec2(uRadar[20], uRadar[21])
#define TART_AIM normalize(vec3(uRadar[22], uRadar[23], uRadar[24]))
#define COMPASS_SIZE vec2(uRadar[27], uRadar[28])
#define TRACKER_SIZE vec2(uRadar[29], uRadar[30])
#define GLOBE_AT vec3(uRadar[34], uRadar[35], uRadar[36])
#define GLOBE_RADIUS uRadar[37]
#define GLOBE_BASE uRadar[38]
/** x do meio do pedaço do mapa que aparece na tela dele, a partir do meio do mapa. */
const float PHONE_VIEW = -240.;
#define HANDSET_AT vec3(uRadar[39], uRadar[40], BACK)
#define HANDSET_SIZE vec3(uRadar[41], uRadar[42], uRadar[43])

/** Um ponto visto pelo controle remoto, como em fromPanel. */
vec3 fromRemote(vec3 p) {
  vec3 q = p - REMOTE_AT;
  float c = cos(uRadar[10]), s = sin(uRadar[10]);
  return vec3(q.x, q.y * c + q.z * s, q.z * c - q.y * s);
}
/** O dado mais perto, a partir do meio dele: 4 por fileira, 2 fileiras, no vão entre os dominós e com a frente na linha deles. `cell`: coluna (-2 a 1) e fileira (0 e 1). */
vec3 fromDie(vec3 p, out vec2 cell) {
  vec3 q = p - vec3(REMOTE_AT.x, uRadar[44], REMOTE_AT.z + DOMINO_HALF.z - uRadar[44]);
  cell = vec2(clamp(floor(q.x / uRadar[45]), -2., 1.), clamp(floor(q.y / (uRadar[44] * 2.) + .5), 0., 1.));
  return q - vec3((cell.x + .5) * uRadar[45], cell.y * uRadar[44] * 2., 0);
}
/** Distância até o ponto mais perto da face de número `face`; `u`, de -1 a 1. */
float pips(vec2 u, float face) {
  float d = mod(face, 2.) > .5 ? length(u) : 9.;
  if (face > 1.5) d = min(d, min(length(u - .52), length(u + .52)));
  if (face > 3.5) d = min(d, min(length(u - vec2(.52, -.52)), length(u + vec2(.52, -.52))));
  if (face > 5.5) d = min(d, length(vec2(abs(u.x) - .52, u.y)));
  return d;
}
/** Um ponto visto pela forminha: y ao longo do eixo dela, a partir do fundo. */
vec3 fromTart(vec3 p) {
  vec3 way = TART_AIM, side = normalize(cross(way, vec3(0, 1, 0))), q = p - TART_AT;
  return vec3(dot(q, side), dot(q, way), dot(q, cross(side, way)));
}
/** A bússola, na parede da direita, vista de frente: z para fora da parede. */
vec3 fromCompass(vec3 p) { return vec3(p.z - uRadar[25], p.y - uRadar[26], W - p.x); }
/** O mesmo, no rastreador mais perto, na parede da esquerda, e a partir do meio dele. */
vec3 fromTracker(vec3 p) {
  float y = p.y > (uRadar[31] + uRadar[32]) * .5 ? uRadar[31] : uRadar[32];
  return vec3(uRadar[33] - p.z, p.y - y, p.x + W - TRACKER_SIZE.y * .5);
}
/** O smartphone, a partir do meio dele. */
vec3 fromHandset(vec3 p) { return p - HANDSET_AT - vec3(0, 0, HANDSET_SIZE.z * .5 + 1.); }
/** O mapa de papel: y ao longo do papel, a partir do pé; z para fora dele, a partir da sanfona. */
vec3 fromChart(vec3 p) {
  vec3 q = p - vec3(uRadar[46], uRadar[50] * sin(uRadar[51]), uRadar[47]);
  q.yz = rot(-uRadar[51]) * q.yz;
  float part = (q.x / uRadar[48] + 1.) * 2.;
  q.z -= uRadar[50] * (1. - 2. * abs(mod(part, 2.) - 1.));
  return q;
}
/** O globo, com o eixo inclinado. */
vec3 fromGlobe(vec3 p) { vec3 q = p - GLOBE_AT; q.xy = rot(.41) * q.xy; return q; }
/** Um fio em curva, de `a` a `b`, puxado por `bow`. */
float cable(vec3 p, vec3 a, vec3 bow, vec3 b, float r) {
  float d = 1e4;
  vec3 from_ = a;
  for (float i = 1.; i < 9.; i++) {
    float t = i / 8.;
    vec3 to_ = mix(mix(a, bow, t), mix(bow, b, t), t);
    d = min(d, cap(p, from_, to_, r));
    from_ = to_;
  }
  return d;
}

/** A torre de xadrez e a forminha em cima dela, com os palitos. */
void antenna(inout vec2 m, vec3 p) {
  float around = length(p - vec3(ANTENNA_AT.x + 8., 62., ANTENNA_AT.z + 10.)) - 78.;
  if (around > 8.) { add(m, around, TOWER); return; }
  vec3 q = p - ANTENNA_AT;
  float R = TOWER_SIZE.x, tall = TOWER_SIZE.y, r = length(q.xz);
  float d = min(turnedPart(q, 0., 6., R, 1.6), turnedPart(q, 5., 10., R * .8, 1.6));
  // O corpo afina para cima
  d = min(d, max(r - mix(R * .68, R * .48, clamp((q.y - 9.) / (tall - 20.), 0., 1.)), abs(q.y - tall * .45) - tall * .32) * .95);
  d = min(d, turnedPart(q, tall - 14., tall - 10.5, R * .74, 1.));
  float crown = max(turnedPart(q, tall - 11., tall, R * .7, .6), -turnedPart(q, tall - 5., tall + 5., R * .46, .2));
  float a = (fract(atan(q.x, q.z) / 6.2832 * 6.) - .5) / 6. * 6.2832;
  crown = max(crown, -max(abs(r * sin(a)) - 1.7, tall - 4.6 - q.y));
  add(m, min(d, crown), TOWER);
  // A bolinha de massa de modelar que segura a forminha
  add(m, smin(ell(q - vec3(0, tall, 0), vec3(7., 5., 7.)), cap(p, ANTENNA_AT + vec3(0, tall, 0), TART_AT - TART_AIM * 1., 4.5), 5.), RUBBER);
  // A forminha: o fundo, a lateral em gomos e a aba
  q = fromTart(p);
  float wide = TART_SIZE.x, deep = TART_SIZE.y, ripple = clamp(q.y / deep, 0., 1.);
  r = length(q.xz) * (1. + .05 * ripple * cos(atan(q.x, q.z) * 20.));
  vec3 k = vec3(r, q.y, 0);
  float tart = min(cap(k, vec3(0), vec3(wide * .62, 0, 0), 1.3), cap(k, vec3(wide * .62, 0, 0), vec3(wide, deep, 0), 1.3));
  add(m, min(tart, cap(k, vec3(wide, deep, 0), vec3(wide + 2.2, deep, 0), 1.2)) * .8, TART);
  // Três palitos, da aba até a cabeça do alfinete
  vec3 focus = vec3(0, deep + wide * .62, 0);
  for (float i = 0.; i < 3.; i++) {
    float turn = i * 2.0944 + .5;
    add(m, cap(q, vec3(sin(turn) * wide * .93, deep - 1., cos(turn) * wide * .93), focus, 1.35), TOOTHPICK);
  }
  add(m, length(q - focus) - 4.6, TART_PIN);
}
void globe(inout vec2 m, vec3 p) {
  float around = length(p - GLOBE_AT + vec3(0, 12., 0)) - 46.;
  if (around > 8.) { add(m, around, GLOBE); return; }
  vec3 q = fromGlobe(p);
  float R = GLOBE_RADIUS;
  add(m, length(q) - R, GLOBE);
  // O arco, de um polo ao outro, e os pinos
  float arc_ = length(vec2(length(q.xy) - R - 4., q.z)) - 1.7;
  add(m, min(max(arc_, -q.x), cap(q, vec3(0, -R - 5., 0), vec3(0, R + 5., 0), 1.8)), STEEL);
  vec3 k = p - vec3(GLOBE_AT.x, 0, GLOBE_AT.z);
  float foot = min(turnedPart(k, 0., 7., GLOBE_BASE, 1.6), turnedPart(k, 6., 10., GLOBE_BASE * .55, 1.5));
  add(m, min(foot, cap(k, vec3(0, 8., 0), vec3(9., GLOBE_AT.y - R - 2.5, 0), 2.6)), PINHEAD);
}
void radar(inout vec2 m, vec3 p) {
  // O tablet, apoiado em dois percevejos, como o telão do laboratório
  vec3 q = p - TABLET_AT, size = TABLET_SIZE;
  add(m, roundedSlab(q - vec3(0, 0, size.z * .5 + 1.), vec3(size.xy, size.z * .5), 8.), TABLET);
  add(m, cylz(vec3(abs(q.x) - size.x * .6, q.y + size.y + 3., q.z - 5.), 5., 3.2, .9), GOLD);

  // O controle remoto, em cima das pedras de dominó
  q = fromRemote(p);
  add(m, box(q, vec3(REMOTE_HALF.x, 5., REMOTE_HALF.y), 3.), REMOTE);
  vec2 key = vec2(clamp(floor((q.x + 8.) / 11.) + .5, -4.5, 4.5) * 11. - 8., clamp(floor(q.z / 11.5 + .5), -1., 1.) * 11.5);
  add(m, cyl(q - vec3(key.x, 5., key.y), 1.5, 4.1, .6), REMOTE);
  q = p - vec3(REMOTE_AT.x, DOMINO_HALF.y, REMOTE_AT.z);
  add(m, box(vec3(abs(q.x) - DOMINO_APART, q.yz), DOMINO_HALF, 1.2), DOMINO);
  vec2 cell;
  q = fromDie(p, cell);
  add(m, box(q, vec3(uRadar[44]), 1.6), DIE);

  antenna(m, p);
  globe(m, p);

  // A bússola: a caixa de latão, o vidro, mais fundo, e a argola
  q = fromCompass(p);
  vec2 wide = COMPASS_SIZE;
  add(m, max(cylz(q - vec3(0, 0, wide.y * .5), wide.y * .5, wide.x, 1.2), -cylz(q - vec3(0, 0, wide.y), 1.6, wide.x - 2.8, .3)), COMPASS);
  add(m, length(vec2(length(q.xy - vec2(0, wide.x + 5.)) - 4.6, q.z - 4.)) - 1.5, COMPASS);

  // Os rastreadores, redondos e estufados
  q = fromTracker(p);
  add(m, smin(cylz(q, TRACKER_SIZE.y * .5, TRACKER_SIZE.x, 2.6), ell(q, vec3(TRACKER_SIZE.x * .8, TRACKER_SIZE.x * .8, TRACKER_SIZE.y * .5 + 1.2)), 2.), TRACKER);

  // O mapa de papel, em sanfona. O fator é porque, nas partes inclinadas, a conta em z passa da distância de verdade
  q = fromChart(p);
  add(m, box(q - vec3(0, uRadar[49] * .5, 0), vec3(uRadar[48], uRadar[49] * .5, 1.4), .3) * .84, CHART);

  // O smartphone, em pé, preso na parede como o tablet
  q = fromHandset(p);
  size = HANDSET_SIZE;
  add(m, roundedSlab(q, vec3(size.xy, size.z * .5), 7.), HANDSET);
  add(m, cylz(vec3(abs(q.x) - size.x * .6, q.y + size.y + 3., q.z), 5., 3.2, .9), GOLD);

  // Os cabos (pedido do dono): brancos, com a pontinha de plástico, como o do telão do laboratório, do teto até o tablet e o smartphone.
  // Continuam vermelhos o da antena e o do tablet até o controle remoto
  float cord = uMode == 1 ? max(uPower[0], 1.45) : uPower[0];
  // No tablet, entra pela lateral direita, onde dá para vê-lo
  vec3 plug = TABLET_AT + vec3(TABLET_SIZE.x, 12., 4.), turn = plug + vec3(18., 22., -1.);
  add(m, box(p - plug - vec3(5., 0, 0), vec3(5.5, 2.8, 2.2), 1.), PLASTIC);
  add(m, cap(p, vec3(turn.x, H - 6., turn.z), turn, cord), PLASTIC);
  add(m, cable(p, turn, vec3(turn.x, plug.y, turn.z), plug + vec3(10., 0, 0), cord), PLASTIC);
  // Dali de baixo sai o do controle, que faz uma barriga e entra na lateral dele
  plug = TABLET_AT + vec3(TABLET_SIZE.x, -TABLET_SIZE.y + 14., 4.);
  add(m, cable(p, plug, vec3(plug.x + 34., 14., (plug.z + REMOTE_AT.z) * .5), REMOTE_AT + vec3(REMOTE_HALF.x - 1., 0, 0), cord), WIRE);
  // No smartphone, entra por baixo, como o de um carregador
  plug = HANDSET_AT + vec3(0, -HANDSET_SIZE.y, 4.);
  turn = vec3(plug.x + HANDSET_SIZE.x + 14., plug.y + 14., BACK + 3.);
  add(m, box(p - plug + vec3(0, 5., 0), vec3(2.8, 5.5, 2.2), 1.), PLASTIC);
  add(m, cap(p, vec3(turn.x, H - 6., turn.z), turn, cord), PLASTIC);
  vec3 low = vec3((turn.x + plug.x) * .5 + 4., plug.y - 20., BACK + 4.);
  add(m, min(cable(p, turn, vec3(turn.x, low.y, low.z), low, cord), cable(p, low, vec3(plug.x, low.y, low.z), plug - vec3(0, 10., 0), cord)), PLASTIC);
  vec3 up = vec3(-W + 9., H - 6., BACK + 3.);
  add(m, cap(p, up, vec3(up.x, 40., up.z), cord), WIRE);
  add(m, cable(p, vec3(up.x, 40., up.z), vec3(up.x, 1.5, up.z + 6.), ANTENNA_AT + vec3(-TOWER_SIZE.x + 2., 3., -4.), cord), WIRE);
}

// ---------- Fábrica de armas ----------
// Os materiais dela têm números próprios, acima dos da sala de localização.
const float FACTORY_AT = 400., MACHINE = 401., PRINTED = 402., BOT = 403., JOINT = 404., BOT_RIM = 405., BOT_STEEL = 406., DRONE = 407., DRONE_EYE = 408., BLADE = 409., NINE_VOLT = 410.,
  VISE = 411., RIFLE = 412., METER = 413., RUBBER_BELT = 414., BEARING = 415., CALIPER = 417., PROJECT = 418., HEX_KEY = 419., BRASS = 420., PLANK = 421., BED_PLATE = 422.,
  MACHINE_BASE = 423., RED_PART = 424., LENS = 425., GLUE = 426., BLACK_PART = 428., GUNMETAL = 429., COIL = 430., FLOSS = 431.;
// uFactory, na ordem de factoryNumbers, em bake-rooms.mjs
#define MACHINE_Z uFactory[0]
#define MACHINE_HALF vec2(uFactory[1], uFactory[2])
#define MACHINE_LOW uFactory[3]
#define MACHINE_TOP uFactory[4]
#define BED_TOP uFactory[5]
#define NOZZLE_Y uFactory[6]
#define ROD_RADIUS uFactory[7]
#define PRINT_SCALE uFactory[8]
/** x, z e giro de cada monte de peças no chão. */
#define SCRAP_PLACE(i) vec3(uFactory[9 + i * 3], uFactory[10 + i * 3], uFactory[11 + i * 3])
#define BENCH_AT vec2(uFactory[18], uFactory[19])
#define BENCH_SIZE vec4(uFactory[20], uFactory[21], uFactory[22], uFactory[23])
#define VISE_Y uFactory[24]
#define METER_AT vec2(uFactory[25], uFactory[26])
#define METER_SIZE vec3(uFactory[27], uFactory[28], uFactory[29])
#define METER_LEAN uFactory[30]
#define METER_DIAL uFactory[31]
#define BELT_AT vec2(uFactory[32], uFactory[33])
#define BELT_SIZE vec4(uFactory[34], uFactory[35], uFactory[36], uFactory[37])
#define CALIPER_AT vec3(uFactory[38], uFactory[39], BACK)
#define CALIPER_HALF uFactory[40]
#define PROJECT_AT vec3(uFactory[41], uFactory[42], BACK)
#define PROJECT_HALF vec2(uFactory[43], uFactory[44])
#define RACK_X uFactory[45]
#define RACK_Y(i) uFactory[46 + i]
#define KEYS_AT vec3(uFactory[49], uFactory[50], BACK + 5.)
#define KEY_GAP uFactory[51]
#define KEY_LONG(i) uFactory[52 + i]

/** Um ponto visto pelo multímetro, que se inclina para trás: y a partir do meio dele, z para a frente. */
vec3 fromMeter(vec3 p) {
  vec3 q = p - vec3(METER_AT.x, 0, METER_AT.y);
  q.yz = rot(-METER_LEAN) * q.yz;
  return q - vec3(0, METER_SIZE.y * .5 + 1., 0);
}

/** Um bastão que afina de uma ponta à outra. */
float taper(vec3 p, vec3 a, vec3 b, float ra, float rb) {
  vec3 way = b - a;
  float t = clamp(dot(p - a, way) / dot(way, way), 0., 1.);
  return length(p - a - way * t) - mix(ra, rb, t);
}
vec3 tilted(vec3 p, float angle) { return vec3(rot(angle) * p.xy, p.z); }
// As armas: as fórmulas são escritas por weapon-glsl.mjs, a partir do catálogo do jogo
//@WEAPONS

/** O REDBOT, para a impressora. O de verdade se mexe, e é do jogo (factoryShapes.ts); as medidas são as mesmas. `q`: a partir do chão, entre os pés. Devolve distância e material. */
vec2 redbot(vec3 q) {
  vec2 m = vec2(1e4, 0.);
  vec3 s = vec3(abs(q.x), q.yz);
  add(m, smin(box(q - vec3(0, 42.5, 0), vec3(6.4, 4.2, 4.2), 2.), cap(q, vec3(0, 43., 0), vec3(0, 52., 0), 5.), 2.), JOINT);
  add(m, cap(q, vec3(0, 67., 0), vec3(0, 75., -.4), 2.6), JOINT);
  float wide = mix(.72, 1., smoothstep(47., 64., q.y));
  add(m, box(vec3(q.x / wide, q.y - 58.5, q.z), vec3(9.8, 11.2, 5.5), 3.6) * .74, BOT);
  // A cabeça: um disco grosso, de frente, com o aro dourado e o visor
  vec3 h = q - vec3(0, 79.2, .5);
  add(m, cylz(h, 3.6, 6.6, 1.5), BOT);
  add(m, max(cylz(h - vec3(0, 0, 3.4), .9, 6.1, .5), -cylz(h - vec3(0, 0, 4.4), 1.2, 5.2, .1)), BOT_RIM);
  add(m, cylz(h - vec3(0, 0, 3.3), .6, 5.3, .2), BLADE);
  // Braços e pernas: as juntas pretas e as capas claras
  vec3 shoulder = vec3(11.4, 66., 0), elbow = vec3(14.9, 51.2, -1.), wrist = vec3(12.5, 43.7, 7.5), hand = vec3(12.1, 42.5, 8.8);
  vec3 hip = vec3(6.2, 41.5, 0), knee = vec3(7.5, 22.6, 3.1), ankle = vec3(8.8, 5., -.5);
  add(m, min(length(s - shoulder) - 3.9, min(length(s - elbow) - 2.9, min(length(s - hip) - 4., min(cap(s, hip, knee, 3.2), cap(s, knee, ankle, 2.3))))), JOINT);
  add(m, min(cap(s, mix(shoulder, elbow, .28), mix(shoulder, elbow, .68), 3.5), min(cap(s, mix(hip, knee, .25), mix(hip, knee, .68), 4.5), cap(s, mix(knee, ankle, .28), mix(knee, ankle, .68), 3.5))), BOT);
  add(m, min(cap(s, elbow, wrist, 2.2), ell(s - vec3(8.8, 1.9, 2.), vec3(3.7, 2.2, 7.4))), BOT_STEEL);
  add(m, ell(s - hand, vec3(2.3, 2.7, 2.3)), JOINT);
  return m;
}

/** Uma hélice solta, deitada. `q`: a partir do meio dela, no chão. */
void propeller(inout vec2 m, vec3 q) {
  add(m, min(ell(vec3(abs(q.x) - 5.7, q.y - 1.4, q.z), vec3(5.9, 1.3, 2.3)), cyl(q - vec3(0, 1.8, 0), 1.8, 1.9, .4)), BLADE);
}
/** Um motor de drone, com o fio de cobre à mostra. */
void droneMotor(inout vec2 m, vec3 q) {
  add(m, cyl(q - vec3(0, 1.5, 0), 1.5, 3.6, .5), BOT_STEEL);
  add(m, cyl(q - vec3(0, 4., 0), 1.6, 3., .4), COIL);
  add(m, min(cyl(q - vec3(0, 6.6, 0), 1.2, 3.6, .5), cyl(q - vec3(0, 8.5, 0), 2., 1.45, .3)), BOT_STEEL);
}
/** A cabeça de um REDBOT desligado. `q`: a partir do meio dela, com o rosto para +z. */
void botHead(inout vec2 m, vec3 q) {
  add(m, cylz(q, 3.6, 6.6, 1.5), BOT);
  add(m, max(cylz(q - vec3(0, 0, 3.4), .9, 6.1, .5), -cylz(q - vec3(0, 0, 4.4), 1.2, 5.2, .1)), BOT_RIM);
  add(m, cylz(q - vec3(0, 0, 3.3), .6, 5.3, .2), BLADE);
  add(m, cyl(q + vec3(0, 7.2, 0), 2., 2.4, .5), JOINT);
}
/** Um braço, deitado ao longo de x: ombro, capa, cotovelo, antebraço e mão. */
void botArm(inout vec2 m, vec3 q) {
  add(m, min(length(q - vec3(-13., 3.9, 0)) - 3.9, min(length(q - vec3(1., 3., 0)) - 2.9, ell(q - vec3(13.5, 2.4, 6.), vec3(2.8, 2.3, 2.4)))), JOINT);
  add(m, cap(q, vec3(-9., 3.6, 0), vec3(-3., 3.5, 0), 3.5), BOT);
  add(m, cap(q, vec3(2., 2.7, .5), vec3(11., 2.4, 5.), 2.2), BOT_STEEL);
}
/** Uma canela com o pé, deitada ao longo de x. */
void botShin(inout vec2 m, vec3 q) {
  add(m, min(length(q - vec3(-10., 3.6, 0)) - 3.5, cap(q, vec3(-10., 3.6, 0), vec3(8., 3., 0), 2.2)), JOINT);
  add(m, taper(q, vec3(-5.5, 4., 0), vec3(2., 3.2, 0), 4., 3.1), BOT);
  add(m, ell(q - vec3(11., 3.6, 2.), vec3(2.2, 3.6, 7.4)), BOT_STEEL);
}
/** O corpo de um drone sem braços, tombado. */
void droneBody(inout vec2 m, vec3 q) {
  q.xy = rot(.5) * (q.xy - vec2(0, 7.));
  add(m, max(ell(q, vec3(10., 4.8, 11.)), -cyl(q - vec3(0, 5., 0), 2.5, 3.4, .3)), DRONE);
  add(m, cyl(q - vec3(0, 2., 0), 1.2, 3.3, .2), COIL);
  vec3 s = vec3(abs(q.x), q.yz);
  add(m, ell(s - vec3(3.6, .3, 10.2), vec3(1.7, 1.7, 1.1)), BLADE);
}
/** Os três montes de peças, cada um diferente. */
void scraps(inout vec2 m, vec3 p) {
  for (int i = 0; i < 3; i++) {
    vec3 place = SCRAP_PLACE(i), q = p - vec3(place.x, 0, place.y);
    float around = box(q - vec3(0, 8., 0), vec3(23., 9., 23.), 0.);
    if (around > 8.) { add(m, around, BOT_STEEL); continue; }
    q.xz = rot(place.z) * q.xz;
    vec3 k = q;
    if (i == 0) {
      botArm(m, q - vec3(-1., 0, -9.));
      droneMotor(m, q - vec3(-11., 0, 7.));
      propeller(m, q - vec3(8., 0, 8.));
    } else if (i == 1) {
      // A cabeça, recostada no corpo do drone
      droneBody(m, q - vec3(8., 0, -7.));
      k = q - vec3(-9., 6.9, 2.);
      k.yz = rot(-.35) * k.yz;
      botHead(m, k);
      k = q - vec3(6., 0, 14.);
      k.xz = rot(.8) * k.xz;
      propeller(m, k);
    } else {
      botShin(m, q - vec3(0, 0, -8.));
      droneMotor(m, q - vec3(12., 0, 9.));
      k = q - vec3(-7., 0, 9.);
      k.xz = rot(-.5) * k.xz;
      propeller(m, k);
    }
  }
}

/** A impressora: barras roscadas, trilho de gaveta, um bloco de montar com o bico de uma pistola de cola quente, e o robô pela metade. */
void printer(inout vec2 m, vec3 p) {
  vec3 q = p - vec3(0, 0, MACHINE_Z);
  vec2 half_ = MACHINE_HALF;
  float around = box(q - vec3(0, MACHINE_TOP * .5, 0), vec3(half_.x + 4., MACHINE_TOP * .5 + 6., half_.y + 4.), 0.);
  if (around > 8.) { add(m, around, MACHINE); return; }
  add(m, box(q - vec3(0, MACHINE_LOW * .5, 0), vec3(half_.x, MACHINE_LOW * .5, half_.y), 2.), MACHINE_BASE);
  // Quatro barras roscadas, com porcas em cima e embaixo, ligadas por perfis de alumínio
  vec3 k = vec3(abs(q.x) - half_.x + 9., q.y, abs(q.z) - half_.y + 9.);
  add(m, cyl(k - vec3(0, MACHINE_TOP * .5, 0), MACHINE_TOP * .5, ROD_RADIUS, .4), MACHINE);
  add(m, max(hexagon(k.xz, 6.2), min(abs(k.y - MACHINE_LOW - 3.), abs(k.y - MACHINE_TOP + 15.)) - 3.), BRASS);
  add(m, max(box(vec3(0, k.y - MACHINE_TOP + 7., k.z), vec3(1., 5., 4.4), .8), k.x - 6.), BED_PLATE);
  add(m, max(box(vec3(k.x, k.y - MACHINE_TOP + 7., 0), vec3(4.4, 5., 1.), .8), k.z - 6.), BED_PLATE);
  // O trilho, e o carro com o bico, encostado no ombro do robô
  float rail = NOZZLE_Y + 31.;
  add(m, max(box(vec3(0, q.y - rail, q.z + 15.), vec3(1., 5.5, 2.6), .6), k.x - 2.), BED_PLATE);
  add(m, box(vec3(k.x, q.y - rail, q.z + 15.), vec3(7., 8.5, 6.5), 1.), RED_PART);
  vec3 h = q - vec3(-9., NOZZLE_Y, 0);
  add(m, box(h - vec3(0, 31., -2.), vec3(16., 11., 13.), 1.2), RED_PART);
  add(m, turnedPart(vec3(abs(h.x) - 8., h.y, h.z + 2.), 41., 45., 4.4, .6), RED_PART);
  add(m, max(length(h.xz) - clamp(h.y * .48 + 1.3, 1.3, 8.), abs(h.y - 8.) - 8.) * .85, BRASS);
  add(m, turnedPart(h, 14., 21., 9.6, 1.6), BLACK_PART);
  // O bastão de cola: é ele o material da impressão
  add(m, turnedPart(h, 41., MACHINE_TOP + 4. - NOZZLE_Y, 4.7, .8), GLUE);
  // A mesa, de espelho, e dois bastões de reserva em pé, no canto
  add(m, box(q - vec3(0, (MACHINE_LOW + BED_TOP) * .5, 0), vec3(74., (BED_TOP - MACHINE_LOW) * .5, 34.), .5), LENS);
  add(m, cap(q, vec3(128., MACHINE_LOW, -24.), vec3(134., 88., -30.), 4.7), GLUE);
  add(m, cap(q, vec3(140., MACHINE_LOW, -18.), vec3(137., 74., -30.), 4.7), GLUE);
  // Duas pistolas que ela já fez, uma de verdade e uma de laser, cada uma no seu suporte
  add(m, box(vec3(abs(q.x) - 51., q.y - BED_TOP - 6., q.z - 14.), vec3(3.4, 6., 3.), 1.), RED_PART);
  add(m, box(vec3(abs(q.x) - 51., q.y - BED_TOP - 1., q.z - 14.), vec3(9., 1., 6.), .6), RED_PART);
  weapon_pistol(m, q - vec3(-55., BED_TOP + 13., 19.));
  weapon_laserPistol(m, q - vec3(47., BED_TOP + 13., 19.));
  // O robô, só até a altura em que a impressão parou, e o contorno que toda impressora faz em volta da peça
  k = (q - vec3(0, BED_TOP, 0)) / PRINT_SCALE;
  float made = (NOZZLE_Y - BED_TOP - .4) / PRINT_SCALE;
  around = box(k - vec3(0, made * .5, 0), vec3(19., made * .5, 12.), 0.);
  if (around * PRINT_SCALE > 8.) add(m, around * PRINT_SCALE, PRINTED);
  else add(m, max(redbot(k).x, k.y - made) * PRINT_SCALE, PRINTED);
}

void workbench(inout vec2 m, vec3 p) {
  vec3 q = p - vec3(BENCH_AT.x, 0, BENCH_AT.y);
  vec4 size = BENCH_SIZE;
  float around = box(q - vec3(0, 40., 0), vec3(size.x + 3., 42., size.y + 8.), 0.);
  if (around > 8.) { add(m, around, PLANK); return; }
  add(m, box(q - vec3(0, size.z + size.w * .5, 0), vec3(size.x, size.w * .5, size.y), .5), PLANK);
  add(m, box(vec3(abs(q.x) - size.x + 13., q.y - size.z * .5, q.z), vec3(11.2, size.z * .5, 7.3), 1.3), NINE_VOLT);
  // O torno de hobby: a base, as duas mordaças e o parafuso
  float top = size.z + size.w;
  vec3 v = q - vec3(0, top, 6.);
  add(m, box(v - vec3(0, 2., -2.), vec3(13., 2., 9.), 1.), VISE);
  add(m, box(v - vec3(0, 7., -4.), vec3(7., 5., 7.), 1.5), VISE);
  add(m, box(vec3(v.x, v.y - 11.5, abs(v.z) - 6.2), vec3(11., 5.5, 2.4), .8), VISE);
  add(m, cap(v, vec3(0, 7., 0), vec3(0, 7., 11.), 1.8), BEARING);
  add(m, cap(v, vec3(-7., 7., 11.), vec3(7., 7., 11.), 1.45), BEARING);
  // O arco, deitado: preso pelo meio, com a corda para cima
  vec3 b = p - vec3(BENCH_AT.x, VISE_Y, BENCH_AT.y + 6.);
  weapon_bow(m, vec3(-b.y, b.xz));
  // Duas flechas prontas
  weapon_arrow(m, q - vec3(16., top + 3.2, 9.));
  b = q - vec3(15., top + 3.2, -4.);
  b.xz = rot(-.08) * b.xz;
  weapon_arrow(m, b);
  // Porcas soltas
  vec3 n = q - vec3(-45., top + 2.4, 2.);
  add(m, max(max(hexagon(n.xz, 5.2), abs(n.y) - 2.4), 2.4 - length(n.xz)), BRASS);
  n = q - vec3(-33., top + 2.4, 7.);
  add(m, max(max(hexagon(rot(.4) * n.xz, 5.2), abs(n.y) - 2.4), 2.4 - length(n.xz)), BRASS);
}

void conveyor(inout vec2 m, vec3 p) {
  vec3 q = p - vec3(BELT_AT.x, 0, BELT_AT.y);
  vec4 size = BELT_SIZE;
  float around = box(q - vec3(0, 32., 0), vec3(size.x + 3., 34., size.y + 6.), 0.);
  if (around > 8.) { add(m, around, RUBBER_BELT); return; }
  float R = size.w, end = size.x - R - 2.5, y = size.z - R - 2.5;
  vec3 k = q - vec3(0, y, 0);
  // A correia, com os dentes para dentro
  float loop_ = length(vec2(max(abs(k.x) - end, 0.), k.y)) - R - 1.2;
  add(m, max(abs(loop_) - 1.3, abs(k.z) - size.y), RUBBER_BELT);
  // Cinco rolamentos
  float gap = end * .5, i = clamp(floor(k.x / gap + .5), -2., 2.);
  vec3 b = k - vec3(i * gap, 0, 0);
  add(m, max(cylz(b, size.y - .6, R - .3, .8), -cylz(b - vec3(0, 0, size.y), 2., 3.4, .2)), BEARING);
  // As laterais, de régua de aço, em cima de quatro parafusos compridos
  add(m, max(box(vec3(k.x, k.y, abs(k.z) - size.y - 2.), vec3(end, 3.2, 1.3), .4), -1e3), BED_PLATE);
  vec3 leg = vec3(abs(q.x) - end * .75, q.y, abs(q.z) - size.y - 2.);
  add(m, cap(leg, vec3(0, 3., 0), vec3(0, y, 0), 2.2), BEARING);
  add(m, max(hexagon(leg.xz, 5.), abs(leg.y - 2.2) - 2.2), BRASS);
  // Uma arma de verdade e uma futurista
  weapon_shotgun(m, q - vec3(-50., size.z + 6.4, 0));
  weapon_plasmaRifle(m, q - vec3(27., size.z + 5.4, 0));
}

/** O que fica nas paredes: o paquímetro, o projeto, os rifles prontos e as chaves Allen. */
void onTheWall(inout vec2 m, vec3 p) {
  if (p.z - BACK > 24.) { add(m, p.z - BACK - 14., CALIPER); return; }
  vec3 q = p - CALIPER_AT;
  float half_ = CALIPER_HALF;
  float body_ = box(q - vec3(0, 0, 3.), vec3(half_, 7., 1.8), .4);
  // As bicas: a fixa, na ponta esquerda, e a do cursor, entreabertas
  for (float i = 0.; i < 2.; i++) {
    vec3 k = q - vec3(-half_ + 8. + i * 34., 0, 3.);
    float side = i < .5 ? 1. : -1.;
    float jaw = max(box(k - vec3(0, -20., 0), vec3(8., 18., 1.8), .4), dot(vec2(k.x * -side, -k.y - 22.), vec2(.82, .57)) - 2.);
    float small = max(box(k - vec3(0, 11., 0), vec3(7., 9., 1.8), .4), dot(vec2(k.x * side, k.y - 10.), vec2(.86, .5)) - 2.);
    body_ = min(body_, min(jaw, small));
  }
  body_ = min(body_, box(q - vec3(-half_ + 62., -1., 4.5), vec3(29., 12., 3.2), 1.));
  add(m, body_, CALIPER);
  add(m, cylz(q - vec3(-half_ + 80., -14., 4.), 3., 4.6, .6), BEARING);
  add(m, cylz(vec3(abs(q.x - 20.) - 58., q.y + 9., q.z - 4.), 5., 2., .5), BRASS);

  q = p - PROJECT_AT;
  add(m, box(q - vec3(0, 0, 1.), vec3(PROJECT_HALF, .8), .2), PROJECT);
  for (int i = 0; i < 3; i++) {
    q = p - vec3(RACK_X, RACK_Y(i), BACK + 5.5);
    if (i == 0) weapon_shotgun(m, q - vec3(-9., 0, 0));
    else if (i == 1) weapon_pegRifle(m, q - vec3(-9., 0, 0));
    else weapon_bow(m, vec3(q.y, q.xz));
    add(m, cylz(vec3(abs(q.x - 2.) - 15., q.y + (i == 2 ? 3.6 : q.x > 2. ? 1. : 5.5), q.z), 6., 1.5, .4), BRASS);
  }
  // As chaves Allen: penduradas pela dobra, da maior para a menor
  for (int i = 0; i < 4; i++) {
    float r = 2.7 - float(i) * .35;
    q = p - KEYS_AT - vec3((float(i) - 1.5) * KEY_GAP, 0, 0);
    add(m, min(cap(q, vec3(0), vec3(0, -KEY_LONG(i), 0), r), cap(q, vec3(0), vec3(10., 0, 0), r)), HEX_KEY);
    add(m, cylz(q - vec3(5., -r - 1.4, -1.), 4., 1.5, .4), BRASS);
  }
}

void factory(inout vec2 m, vec3 p) {
  printer(m, p);
  workbench(m, p);
  conveyor(m, p);
  scraps(m, p);
  onTheWall(m, p);

  // O multímetro, com o botão giratório, e as duas pontas de prova, ligadas à impressora
  vec3 q = fromMeter(p);
  vec3 size = METER_SIZE;
  add(m, roundedSlab(q, vec3(size.x, size.y * .5, size.z), 6.), METER);
  vec3 dial = q - vec3(0, METER_DIAL - size.y * .5, size.z);
  add(m, min(cylz(dial, 2.2, 13., .8), box(vec3(rot(.5) * dial.xy, dial.z - 2.6), vec3(11., 2.8, 2.4), 1.)), BLACK_PART);
  float cord = uMode == 1 ? max(uPower[0], 1.45) : uPower[0];
  for (float i = 0.; i < 2.; i++) {
    vec3 jack = vec3(METER_AT.x + (i - .5) * 14., 17., METER_AT.y + size.z + 1.);
    add(m, cap(p, jack, jack + vec3(0, 0, 3.), 2.4), i < .5 ? RED_PART : BLACK_PART);
    add(m, cable(p, jack + vec3(0, 0, 3.), jack + vec3(24., -24., 12.), vec3(METER_AT.x + 44. + i * 7., 8., MACHINE_Z + MACHINE_HALF.y), cord), i < .5 ? WIRE : BLACK_PART);
  }
  // O fio da impressora: dos fios do teto até a traseira dela, pelo lado direito
  vec3 up = vec3(MACHINE_HALF.x + 12., H - 6., BACK + 3.);
  add(m, cap(p, up, vec3(up.x, 30., up.z), cord), WIRE);
  add(m, cable(p, vec3(up.x, 30., up.z), vec3(up.x, 5., up.z + 4.), vec3(MACHINE_HALF.x - 2., 7., MACHINE_Z - 20.), cord), WIRE);
}

// ---------- Ateliê ----------
// Os materiais dele têm números próprios, acima dos da fábrica. Os trajes vão de SUIT_AT em diante, três para cada um: pano, cabeça e acessório.
const float ATELIER_AT = 500., TINBOX = 501., SPOOL_WOOD = 502., YARN = 503., FELT = 504., TOMATO_PAD = 505., LEAF = 506., PIN_HEAD = 507., PIN_STEEL = 508., SEWER = 509., NEEDLE_PLATE = 510.,
  KNOB = 511., UNIFORM_CLOTH = 512., DRAFT_PAPER = 513., DRAFT_PENCIL = 514., THIMBLE = 515., DRAFT_PAD = 516., ARMOR = 517., CIRCUIT = 518., RED_BUTTON = 519., COIN_CELL = 520., SKETCH = 521., BUTTON = 522., ZIP_TAPE = 523.,
  ZIP_TEETH = 524., BRASS_BIT = 525., CLOTHESPIN = 526., TAPED = 527., SCRAP = 528., STRAND = 529., SUIT_AT = 540.;
// Os lugares e as medidas saem de ATELIER (sim/furniture/), em bake-rooms.mjs: x a partir do meio da sala, z para a frente
//@ATELIER

/** Um carretel em pé. `q`: a partir do meio; `h`: metade da altura; `r`: raio. Madeira nas pontas e linha no meio. */
void threadSpool(inout vec2 m, vec3 q, float h, float r) {
  add(m, cyl(vec3(q.x, abs(q.y) - h + 1.6, q.z), 1.6, r, .6), SPOOL_WOOD);
  add(m, cyl(q, h - 2.6, r * .82, 1.), YARN);
}
/** Um alfinete de cabeça redonda, de `a` (a ponta) até `b`. */
void pin(inout vec2 m, vec3 p, vec3 a, vec3 b) {
  add(m, cap(p, a, b, uMode == 1 ? 1. : .6), PIN_STEEL);
  add(m, length(p - b) - 2.6, PIN_HEAD);
}

/** Um traje no manequim: um suporte de madeira torneada, com uma rolha na cabeça. `i`: a ordem de COSTUMES. `q`: a partir do chão, embaixo do meio dele. */
void costume(inout vec2 m, vec3 q, int i) {
  float cloth_ = SUIT_AT + float(i) * 3., head_ = cloth_ + 1., extra = cloth_ + 2.;
  vec3 s = vec3(abs(q.x), q.yz);
  // O suporte torneado: a base, com um friso, e a haste, com um anel
  add(m, smin(cyl(q - vec3(0, 1.8, 0), 1.8, 15., 1.2), cyl(q - vec3(0, 4.2, 0), 1.2, 9., 1.), 1.5), SPOOL_WOOD);
  add(m, cap(q, vec3(0, 3., i == 3 ? 0. : -2.), vec3(0, 46., i == 3 ? 0. : -2.), i == 3 ? 3. : 1.8), SPOOL_WOOD);
  if (i == 3) {
    // Armadura de couro e escamas, sem ninguém dentro: o casaco, o calção, as mangas curtas e as ombreiras
    add(m, ell(q - vec3(0, 10., 0), vec3(5.4, 3., 5.4)), SPOOL_WOOD);
    add(m, smin(cap(q, vec3(0, 70., 0), vec3(0, 83., 0), 3.6), ell(q - vec3(0, 87., 0), vec3(5.4, 4.6, 5.4)), 2.), SPOOL_WOOD);
    float shorts_ = max(taper(s, vec3(5., 47., 0), vec3(7.4, 27., 0), 5.6, 6.8), 27. - q.y);
    float sleeve = max(taper(s, vec3(11., 70., 0), vec3(16.4, 51., .5), 4.2, 4.6), 52. - q.y);
    add(m, smin(shorts_, sleeve, .5), head_);
    float coat = smin(box(q - vec3(0, 63., 0), vec3(10.4, 12., 6.4), 4.6), box(q - vec3(0, 49., 0), vec3(9.6, 5., 6.2), 4.), 3.);
    add(m, coat, cloth_);
    // Duas camadas em cada ombro
    add(m, max(ell(s - vec3(12.6, 70., 0), vec3(7.2, 5.6, 7.6)), 68.5 - q.y), cloth_);
    add(m, max(ell(s - vec3(14., 65.5, 0), vec3(6.8, 6., 7.2)), 63. - q.y), cloth_);
    add(m, cyl(vec3(q.x, q.y - 48.6, q.z * 1.45), 1.7, 10.6, .6) * .75, extra);
    add(m, cyl(vec3(q.x, q.y - 75., q.z), 1.3, 5.2, .6), extra);
    return;
  }
  // Folga do pano: o de astronauta é gordo, e o de ninja, justo
  float fat = i == 0 ? 1.1 : i == 1 ? -.3 : i == 2 ? .3 : 0.;
  float leg = cap(s, vec3(5.2, 42., 0), vec3(6.6, 13., 0), 4.7 + fat);
  float trunk = smin(box(q - vec3(0, 54., 0), vec3(9.2, 10.5, 5.4), 4.2), box(q - vec3(0, 43., 0), vec3(8.8, 4.5, 5.2), 4.), 3.);
  float arm = taper(s, vec3(10.4, 61.5, 0), vec3(16.4, 43., 1.), 4.1 + fat, 3.3 + fat);
  float suit = smin(smin(leg, trunk - fat * .6, 2.5), arm, 2.2);
  float boot = ell(s - vec3(6.8, 8.2, 3.), vec3(4.7 + fat * .5, 4.4, 7.6));
  add(m, suit, cloth_);
  add(m, min(boot, ell(s - vec3(16.9, 39.6, 1.6), vec3(3.2, 3.9, 3.4))), extra);
  add(m, cap(q, vec3(0, 62., 0), vec3(0, 72., 0), 3.2), head_);
  vec3 h = q - vec3(0, 78.5, 0);
  if (i == 0) {
    add(m, length(h) - 12., head_);
    add(m, ell(h - vec3(0, .6, 3.6), vec3(9.4, 7.6, 9.4)), extra);
    add(m, cyl(q - vec3(0, 67.3, 0), 1.6, 8.8, .8), extra);
    // A mochila de oxigênio
    add(m, box(q - vec3(0, 56., -9.), vec3(10.5, 13., 4.), 2.), cloth_);
    add(m, box(q - vec3(0, 55., 6.6), vec3(5.4, 3.8, 1.8), .8), extra);
  } else if (i == 1) {
    add(m, ell(h, vec3(9.6, 10.4, 9.8)), head_);
    add(m, cyl(q - vec3(0, 46.5, 0), 1.7, 9.7, .6), extra);
    add(m, box(q - vec3(6.5, 41., 6.4), vec3(1.5, 5.5, 1.3), .5), extra);
    // A espada: uma agulha, nas costas
    add(m, cap(q, vec3(-15., 44., -7.), vec3(13., 84., -7.), 1.3), PIN_STEEL);
    add(m, cap(q, vec3(13., 84., -7.), vec3(18., 91., -7.), 2.), extra);
  } else if (i == 2) {
    add(m, ell(h - vec3(0, -.6, 0), vec3(9.2, 9.6, 9.2)), head_);
    // O chapéu alto, com pregas
    float a = atan(q.x, q.z);
    add(m, cyl(q - vec3(0, 86.5, 0), 3.4, 9.3, .8), cloth_);
    add(m, smin(ell(q - vec3(0, 92., 0), vec3(12.2, 5.6, 12.2)), cyl(q - vec3(0, 89., 0), 2., 10., 1.), 2.) + .5 * cos(a * 10.), cloth_);
    add(m, torus(q - vec3(0, 66.6, .6), 4.6, 2.2), extra);
  } else if (i == 4) {
    // O Uniforme: só a gola tem volume. O resto é pintura
    add(m, ell(h - vec3(0, -.4, 0), vec3(9.2, 10., 9.2)), head_);
    add(m, cyl(vec3(q.x, q.y - 66.8, q.z), 2.2, 5.6, 1.), cloth_);
  } else {
    add(m, ell(h, vec3(9.9, 10.8, 10.6)), head_);
    add(m, ell(h - vec3(0, 1., 3.4), vec3(8.2, 5., 8.2)), extra);
    add(m, ell(s - vec3(11.4, 62.5, 0), vec3(5., 4., 5.4)), extra);
  }
}

/** Um ponto do chão visto de cima do retalho ou da linha: `at` traz o lugar e o giro. */
vec3 fromScrap(vec3 p, vec3 at) { return vec3(rot(at.z) * (p.xz - at.xy), p.y).xzy; }
/** Um retalho: um retângulo de pano com um canto cortado, um pouco ondulado. */
float scrap(vec3 p, int i) {
  vec3 q = fromScrap(p, SCRAP_AT[i]), size = SCRAP_SIZE[i];
  float y = 1.3 + 1.1 * (.5 + .5 * sin(q.x * .25 + float(i) * 2.) * cos(q.z * .22));
  float corner = dot(q.xz, normalize(vec2(1., i % 2 == 0 ? 1.2 : -1.))) - (size.x + size.y) * .42;
  return max(box(vec3(q.x, q.y - y, q.z), vec3(size.x, 1.3, size.y), .3), corner) * .85;
}
/** Um pedaço de linha, que serpenteia. */
float looseThread(vec3 p, int i) {
  vec3 q = fromScrap(p, THREAD_AT[i]), size = THREAD_SIZE[i];
  float away = q.z - size.y * sin(q.x * .19 + float(i)) * cos(q.x * .05);
  return max(length(vec2(away * .78, q.y - 1.)) - 1.45, abs(q.x) - size.x) * .85;
}
/** O que caiu no chão enquanto se cortava e costurava. */
void floorScraps(inout vec2 m, vec3 p) {
  if (p.y > 14.) { add(m, p.y - 5., SCRAP); return; }
  for (int i = 0; i < SCRAPS; i++) add(m, scrap(p, i), SCRAP);
  for (int i = 0; i < THREADS; i++) add(m, looseThread(p, i), STRAND);
}

/** A lata de biscoito, o pano que se corta, e o carretel que segura a tesoura, que é do jogo. */
void cuttingTable(inout vec2 m, vec3 p) {
  vec3 q = p - vec3(TIN_PLACE.x, 0, TIN_PLACE.y);
  float around = cyl(q - vec3(0, 42., 0), 44., TIN_ROUND.x + 4., 0.);
  if (around > 8.) { add(m, around, TINBOX); return; }
  add(m, cyl(q - vec3(0, TIN_ROUND.y * .5, 0), TIN_ROUND.y * .5, TIN_ROUND.x - 1.8, 1.6), TINBOX);
  add(m, cyl(q - vec3(0, TIN_ROUND.y - 6., 0), 6., TIN_ROUND.x, 1.4), TINBOX);
  // Atrás do parafuso da tesoura
  vec3 s = p - SCISSORS_PLACE;
  float top = TIN_ROUND.y, low = SCISSORS_PLACE.y - top;
  threadSpool(m, s - vec3(0, (8. - low) * .5, -13.), (low + 8.) * .5, 10.);
  // O pano vermelho, esticado entre as lâminas em cima de uma caixinha de costura: cai para trás e para a esquerda
  vec3 k = s - vec3(-32., -low * .5, -15.);
  add(m, abs(box(k, vec3(18., low * .5, 24.), 2.5)) - 1.3, FELT);
  threadSpool(m, q - vec3(47., top + 11.5, 15.), 11.5, 9.);
}

void pincushion(inout vec2 m, vec3 p) {
  vec3 q = p - TOMATO_PLACE;
  float R = TOMATO_RADIUS;
  float around = length(q - vec3(0, 18., 0)) - R - 18.;
  if (around > 8.) { add(m, around, TOMATO_PAD); return; }
  float a = atan(q.x, q.z), r = length(q.xz);
  // Seis gomos, puxados pela linha
  float gore = abs(cos(a * 3.));
  add(m, (ell(q - vec3(0, 18.5, 0), vec3(R, 18.5, R)) + 1.7 * (1. - smoothstep(0., .45, gore)) * smoothstep(3., 14., r)) * .8, TOMATO_PAD);
  add(m, max(abs(q.y - 36. + r * .22) - 1.4, r - 5. - 7. * pow(abs(cos(a * 2.5)), 2.)) * .7, LEAF);
  pin(m, q, vec3(-9., 30., 8.), vec3(-17., 51., 13.));
  pin(m, q, vec3(7., 30., 10.), vec3(10., 53., 18.));
  pin(m, q, vec3(14., 28., -2.), vec3(26., 46., 1.));
  pin(m, q, vec3(-4., 30., -6.), vec3(-5., 56., -8.));
}

/** A máquina de costura. A agulha, a alavanca e o volante são do jogo. */
void sewingMachine(inout vec2 m, vec3 p) {
  vec3 q = p - vec3(SEWER_PLACE.x, 0, SEWER_PLACE.y);
  vec4 size = SEWER_SIZE; // metades da largura e da fundura, altura e altura da chapa
  float around = box(q - vec3(0, size.z * .5 + 10., 0), vec3(size.x + 3., size.z * .5 + 14., size.y + 5.), 0.);
  if (around > 8.) { add(m, around, SEWER); return; }
  float bed_ = box(q - vec3(0, size.w * .5, 0), vec3(size.x, size.w * .5, size.y), 5.);
  float column = box(q - vec3(size.x - 21., (size.z + size.w) * .5 - 4., -5.), vec3(21., (size.z - size.w) * .5 + 4., 29.), 7.);
  float arm = box(q - vec3(0, size.z - 22., -5.), vec3(size.x, 22., 29.), 9.);
  float head_ = box(q - vec3(NEEDLE_PLACE.x - SEWER_PLACE.x - 4., (size.z + SEWER_HEAD) * .5, 1.), vec3(26., (size.z - SEWER_HEAD) * .5, 36.), 7.);
  add(m, smin(bed_, smin(smin(arm, column, 12.), head_, 5.), 5.), SEWER);
  vec3 n = p - vec3(NEEDLE_PLACE.x, size.w, NEEDLE_PLACE.y);
  add(m, box(n - vec3(0, .4, 0), vec3(17., .9, 11.), .4), NEEDLE_PLATE);
  // O calcador: a haste, atrás da agulha, e os dois dentes em cima do pano
  add(m, cap(n, vec3(0, 8., -7.), vec3(0, 54., -7.), 1.9), NEEDLE_PLATE);
  add(m, box(vec3(abs(n.x) - 3.8, n.y - 4.2, n.z + 1.), vec3(1.9, 1.5, 8.), .7), NEEDLE_PLATE);
  add(m, box(n - vec3(0, 7., -7.), vec3(5.6, 2.4, 2.4), .8), NEEDLE_PLATE);
  // O pano que se costura: passa embaixo do calcador e cai pela frente da máquina
  float front = size.y;
  vec3 k = vec3(q.x - (NEEDLE_PLACE.x - SEWER_PLACE.x) - 9., q.y, q.z);
  float fold = 1.1 * cos(k.x * .32 + k.y * .05);
  float lying = box(k - vec3(0, size.w + 1.9, 10.), vec3(25., 1.3, front - 8.), .8);
  float hanging = box(k - vec3(0, size.w * .5 + 9., front + 2.6 + fold * .7), vec3(25., size.w * .5 - 6., 1.4), .8) * .8;
  add(m, max(smin(lying, hanging, 3.), -box(n - vec3(0, 2., 0), vec3(1., 9., 1.), 0.)), UNIFORM_CLOTH);
  // Os botões dos pontos, na coluna, e o da tensão da linha, na cabeça
  add(m, cylz(q - vec3(size.x - 21., 76., 25.), 3.4, 11., 1.2), KNOB);
  add(m, box(vec3(rot(.6) * (q.xy - vec2(size.x - 21., 76.)), q.z - 29.5), vec3(8.5, 2., 2.2), .8), KNOB);
  add(m, cylz(q - vec3(NEEDLE_PLACE.x - SEWER_PLACE.x + 9., 108., 38.), 3., 6., 1.), KNOB);
  // O carretel, em cima, e a linha que vem dele até a alavanca
  vec3 reel = vec3(34., size.z + 12., -4.);
  threadSpool(m, q - reel, 12., 10.);
  add(m, cap(q, reel, reel + vec3(0, 16., 0), 1.5), NEEDLE_PLATE);
  add(m, cap(q, vec3(-34., size.z - 1., -4.), vec3(-34., size.z + 7., -4.), 1.6), NEEDLE_PLATE);
  add(m, cap(q, reel + vec3(0, 2., 8.), vec3(-34., size.z + 6., -4.), uMode == 1 ? 1. : .5), WIRE);
  add(m, cap(q, vec3(-34., size.z + 6., -4.), vec3(NEEDLE_PLACE.x - SEWER_PLACE.x - 12., size.z - 2., 32.), uMode == 1 ? 1. : .5), WIRE);
  // O fio de luz dela, que vem dos fios do teto
  float cord = uMode == 1 ? max(uPower[0], 1.45) : uPower[0];
  vec3 up = vec3(SEWER_PLACE.x + size.x + 20., H - 6., BACK + 3.);
  add(m, cap(p, up, vec3(up.x, 40., up.z), cord), WIRE);
  add(m, cable(p, vec3(up.x, 40., up.z), vec3(up.x, 8., up.z + 4.), vec3(SEWER_PLACE.x + size.x - 3., 14., SEWER_PLACE.y - 20.), cord), WIRE);
}

/** Um lápis, de `a` (a ponta) até `b`. */
void colorPencil(inout vec2 m, vec3 p, vec3 a, vec3 b) {
  vec3 way = normalize(b - a);
  add(m, taper(p, a + way * 1.2, a + way * 11., .9, 3.2), DRAFT_PENCIL);
  add(m, cap(p, a + way * 11., b, 3.3), DRAFT_PENCIL);
}
/** A mesa de desenho: um bloco de espiral, inclinado, com lápis de cor nos pés e um palito na beirada, que segura os toquinhos e a borracha. */
void draftingTable(inout vec2 m, vec3 p) {
  vec3 q = p - DRAFT_PLACE;
  float around = box(p - vec3(DRAFT_PLACE.x, 52., DRAFT_FEET.x), vec3(DRAFT_SIZE.x + 5., 54., DRAFT_FEET.y + 5.), 0.);
  if (around > 8.) { add(m, around, DRAFT_PENCIL); return; }
  // `s`: subindo pela folha; `h`: para longe dela, na direção de quem desenha
  float c = cos(DRAFT_SIZE.z), d = sin(DRAFT_SIZE.z);
  vec3 k = vec3(q.x, q.y * d - q.z * c, q.y * c + q.z * d);
  add(m, box(k - vec3(0, 0, -.6), vec3(DRAFT_SIZE.xy - 1.5, .6), .2), DRAFT_PAPER);
  add(m, box(k - vec3(0, 0, -3.6), vec3(DRAFT_SIZE.xy, 2.3), .5), DRAFT_PAD);
  // A espiral, em cima
  float i = clamp(floor(k.x / 9. + .5), -6., 6.);
  add(m, torus(vec3(k.y - DRAFT_SIZE.y + 1.5, k.x - i * 9., k.z + 2.2), 4.2, 1.45), PIN_STEEL);
  // A beirada: um palito de picolé, com dois toquinhos de lápis e a borracha
  add(m, box(k - vec3(0, -DRAFT_SIZE.y - 1.2, 2.), vec3(DRAFT_SIZE.x - 2., 1.5, 6.), .8), CLOTHESPIN);
  vec3 ledge = vec3(0, -DRAFT_SIZE.y + 3.3, 4.2);
  add(m, cap(k, ledge + vec3(8., 0, 0), ledge + vec3(26., 0, 0), 2.7), DRAFT_PENCIL);
  add(m, box(k - ledge - vec3(43., 1.5, 0), vec3(8., 4., 2.8), 1.2), DRAFT_PENCIL);
  // Os pés: a ponta de cada lápis no chão
  vec3 s = vec3(abs(p.x - DRAFT_PLACE.x), p.y, p.z - DRAFT_FEET.x);
  float wide = DRAFT_SIZE.x - 9., low = DRAFT_PLACE.y - DRAFT_SIZE.y * d, high = DRAFT_PLACE.y + DRAFT_SIZE.y * d;
  float front = DRAFT_PLACE.z + DRAFT_SIZE.y * c - DRAFT_FEET.x, rear = DRAFT_PLACE.z - DRAFT_SIZE.y * c - DRAFT_FEET.x;
  colorPencil(m, s, vec3(wide, 0, DRAFT_FEET.y - 4.), vec3(wide, low + 5., front - 8.));
  colorPencil(m, s, vec3(wide, 0, -DRAFT_FEET.y + 4.), vec3(wide, high - 10., rear - 7.));
  // O que liga os de trás
  add(m, cap(s, vec3(0, 22., -DRAFT_FEET.y + 6.), vec3(wide, 22., -DRAFT_FEET.y + 6.), 2.4), DRAFT_PENCIL);
}

/** A bigorna: o carretel com o dedal em cima, e a peça de armadura. */
void armory(inout vec2 m, vec3 p) {
  vec3 q = p - vec3(ANVIL_PLACE.x, 0, ANVIL_PLACE.y);
  float R = ANVIL_SIZE.x, tall = ANVIL_SIZE.y, top = ANVIL_SIZE.z;
  float around = cyl(q - vec3(0, 32., 0), 34., R + 6., 0.);
  if (around > 8.) { add(m, around, SPOOL_WOOD); return; }
  add(m, cyl(vec3(q.x, abs(q.y - tall * .5) - tall * .5 + 2.8, q.z), 2.8, R, .8), SPOOL_WOOD);
  // A fita métrica, enrolada, com a ponta solta
  add(m, cyl(q - vec3(0, tall * .5, 0), tall * .5 - 4.6, R * .86, .6), TAPED);
  add(m, box(q - vec3(R * .45, tall * .5 - 4., R * .86), vec3(6., 5.4, 1.5), .5), TAPED);
  float k = (q.y - tall) / (top - tall);
  add(m, cyl(q - vec3(0, (tall + top) * .5 - 2., 0), (top - tall) * .5 - 2., 11. - 2.6 * k, 1.2) * .9, THIMBLE);
  add(m, cyl(q - vec3(0, tall + 1.6, 0), 1.6, 11.8, .8), THIMBLE);
  // O peitoral, curvo, com os recortes dos braços
  vec3 a = q - vec3(0, top - 2.2, 0);
  a.y += dot(a.xz, a.xz) * .014;
  float plate_ = box(a, vec3(14., 1.5, 12.), .8);
  plate_ = max(plate_, 5.5 - length(vec2(abs(a.x) - 14., a.z + 8.)));
  add(m, plate_ * .75, ARMOR);
}

/** A placa de circuito, o pregador que a segura e as pilhas de relógio que a alimentam. */
void circuit(inout vec2 m, vec3 p) {
  vec3 q = p - PAD_PLACE;
  float around = length(p - vec3(PAD_PLACE.x + 10., 30., PAD_PLACE.z)) - 62.;
  if (around > 8.) { add(m, around, CIRCUIT); return; }
  // O pregador, em pé atrás dela
  vec3 k = p - vec3(PAD_PLACE.x, 0, PAD_PLACE.z - 5.);
  add(m, box(vec3(abs(k.x) - 4.2, k.y - 17., k.z), vec3(3.6, 17., 4.2), 1.2), CLOTHESPIN);
  add(m, cap(k, vec3(-9., 20., 0), vec3(9., 20., 0), 2.2), PIN_STEEL);
  add(m, box(k - vec3(0, 2.5, 0), vec3(17., 2.5, 9.), 1.), CLOTHESPIN);
  q.yz = rot(-PAD_SIZE.y) * q.yz;
  add(m, cylz(q, 1.5, PAD_SIZE.x, .6), CIRCUIT);
  add(m, cylz(q - vec3(0, 0, 2.4), 2., 4.4, 1.), RED_BUTTON);
  // Três pilhas de botão, no chão, e o fio até a base do traje
  vec3 c = p - vec3(PAD_PLACE.x + 31., 0, PAD_PLACE.z + 3.);
  add(m, min(cyl(c - vec3(0, 1.6, 0), 1.6, 8.6, .6), cyl(c - vec3(1.4, 4.9, -1.), 1.6, 8.6, .6)), COIN_CELL);
  float cord = uMode == 1 ? 1.45 : 1.1;
  vec3 from = PAD_PLACE + vec3(14., -12., 4.);
  add(m, cable(p, from, vec3(from.x + 10., 0., from.z + 4.), vec3(PAD_PLACE.x + 24., 3., PAD_PLACE.z + 2.), cord), WIRE);
  add(m, cable(p, vec3(PAD_PLACE.x + 39., 3., PAD_PLACE.z + 2.), vec3(PAD_PLACE.x + 46., 0., PAD_PLACE.z), vec3(COSTUME_PLACE(5).x - 10., 4., COSTUME_PLACE(5).y + 8.), cord), WIRE);
}

/** O que fica na parede do fundo: as linhas, o desenho, os botões e o zíper. */
void haberdashery(inout vec2 m, vec3 p) {
  if (p.z - BACK > 30.) { add(m, p.z - BACK - 20., YARN); return; }
  float off = max(abs(p.x - SPOOLS_PLACE.x) - 80., abs(p.y - (SPOOLS_PLACE.y + SPOOLS_PLACE.z) * .5) - 40.);
  if (off < 8.) for (int row = 0; row < 2; row++) {
    float y = row == 0 ? SPOOLS_PLACE.y : SPOOLS_PLACE.z, gap = SPOOLS_SIZE.x;
    vec3 q = p - vec3(SPOOLS_PLACE.x, y, BACK + 11.);
    q.x -= clamp(floor(q.x / gap + .5), -2., 2.) * gap;
    threadSpool(m, q, SPOOLS_SIZE.z * .5, SPOOLS_SIZE.y);
    // A prateleira: um palito de picolé
    add(m, box(p - vec3(SPOOLS_PLACE.x, y - SPOOLS_SIZE.z * .5 - 1.5, BACK + 10.), vec3(gap * 2.5 + 2., 1.5, 10.), 1.), CLOTHESPIN);
  } else add(m, off, YARN);
  vec3 q = p - vec3(SKETCH_PLACE.xy, BACK);
  add(m, box(q - vec3(0, 0, 1.), vec3(SKETCH_PLACE.zw, .8), .2), SKETCH);
  add(m, length(vec3(abs(q.x) - SKETCH_PLACE.z + 5., q.y - SKETCH_PLACE.w + 5., q.z - 3.)) - 2.6, PIN_HEAD);
  q = p - vec3(BUTTONS_PLACE.xy, BACK + 2.2);
  q.x -= (clamp(floor(q.x / BUTTONS_PLACE.z + 2.), 0., 3.) - 1.5) * BUTTONS_PLACE.z;
  add(m, max(cylz(q, 2.2, BUTTONS_PLACE.w, 1.), -cylz(q - vec3(0, 0, 3.2), 1.9, BUTTONS_PLACE.w - 3.2, .6)), BUTTON);
  // O zíper, aberto até a metade
  q = p - vec3(ZIPPER_PLACE.xy, BACK);
  float half_ = ZIPPER_PLACE.z, apart = 12. * smoothstep(0., half_, q.x);
  float side = abs(q.y) - apart;
  add(m, max(box(vec3(q.x, side - 5., q.z - 1.), vec3(half_, 5., 1.), .4), -side) * .85, ZIP_TAPE);
  add(m, box(vec3(q.x, side - 1., q.z - 2.4), vec3(half_ - 2., 1.5, 1.5), .5) * .85, ZIP_TEETH);
  add(m, min(box(q - vec3(0, 0, 4.2), vec3(5., 4.6, 2.4), 1.4), box(q - vec3(-9., -1., 5.), vec3(6.5, 2.4, 1.4), .8)), BRASS_BIT);
}

void atelier(inout vec2 m, vec3 p) {
  floorScraps(m, p);
  cuttingTable(m, p);
  pincushion(m, p);
  sewingMachine(m, p);
  draftingTable(m, p);
  armory(m, p);
  circuit(m, p);
  haberdashery(m, p);
  for (int i = 0; i < 6; i++) {
    vec3 q = p - vec3(COSTUME_PLACE(i).x, 0, COSTUME_PLACE(i).y);
    float around = box(q - vec3(0, 49., 0), vec3(22., 50., 16.), 0.);
    if (around > 8.) add(m, around, BUTTON);
    else costume(m, q, i);
  }
}

// ---------- Academia ----------
// Os materiais dela têm números próprios, acima dos do ateliê. Os lugares e as medidas saem de GYM (sim/furniture/), em gym-glsl.mjs.
const float GYM_AT = 600., RACK_PENCIL = 601., NUT = 602., SIGN = 603., CHOPSTICK = 604., BAND = 605., REEL = 606., GUIDE = 607., MIRROR = 608., POSTER = 609., TUB = 610.,
  TUB_LID = 611., BAG = 612., LOCK = 613., SHACKLE = 614., BOLT = 615., MARBLE = 616., GANTRY_BASE = 617., CORD = 618.;
//@GYM

/** A barra guiada: dois lápis em pé, cada um em uma porca, ligados no alto por um palito de picolé. A barra e os elásticos são do jogo. */
void squatRack(inout vec2 m, vec3 p) {
  vec3 q = p - vec3(RACK_PLACE.x, 0, RACK_PLACE.y);
  float around = box(q - vec3(0, 76., 0), vec3(50., 78., 14.), 0.);
  if (around > 8.) { add(m, around, RACK_PENCIL); return; }
  vec3 k = vec3(abs(q.x) - RACK_SIZE.x, q.yz);
  float r = RACK_SIZE.y, tall = RACK_SIZE.z;
  // O lápis, de ponta para cima: a madeira apontada e o grafite
  add(m, max(hexagon(k.xz, r), abs(k.y - (tall - 14.) * .5) - (tall - 14.) * .5), RACK_PENCIL);
  add(m, taper(k, vec3(0, tall - 14., 0), vec3(0, tall, 0), r, .9), RACK_PENCIL);
  add(m, max(max(hexagon(k.xz, 11.), abs(k.y - 4.5) - 4.5), r - length(k.xz)), NUT);
  add(m, max(max(hexagon(rot(.5) * k.xz, 7.5), abs(k.y - 11.5) - 2.5), r - length(k.xz)), NUT);
  vec3 s = p - SIGN_PLACE;
  add(m, max(roundedSlab(s, vec3(SIGN_SIZE, 1.1), SIGN_SIZE.y - .2), -1e3), SIGN);
  // Os elásticos que o prendem aos lápis
  add(m, box(vec3(abs(s.x) - RACK_SIZE.x, s.y, s.z + 3.), vec3(1.7, SIGN_SIZE.y + .7, 5.6), 1.2), BAND);
}

/** A torre do puxador: hashis, elásticos nas emendas, duas bobinas como roldanas e duas agulhas que guiam os pesos. */
void gantry(inout vec2 m, vec3 p) {
  vec3 q = p - vec3(GANTRY_PLACE.x, 0, GANTRY_PLACE.y);
  float around = box(q - vec3(-30., 80., 0), vec3(64., 82., 16.), 0.);
  if (around > 8.) { add(m, around, CHOPSTICK); return; }
  float top = GANTRY_SIZE.y, wheel = GANTRY_SIZE.z, R = GANTRY_SIZE.w, left = HANDLE_X - GANTRY_PLACE.x;
  vec3 k = vec3(abs(q.x) - GANTRY_SIZE.x, q.y, q.z + 6.);
  add(m, taper(k, vec3(0, 1., 0), vec3(0, top, 0), 3.6, 2.5), CHOPSTICK);
  // O de cima, deitado, passa da torre e leva o barbante até quem puxa; e o que o escora
  vec3 beam = vec3(0, wheel, -6.);
  add(m, taper(q - beam, vec3(GANTRY_SIZE.x + 6., 0, 0), vec3(left - 7., 0, 0), 3.4, 2.5), CHOPSTICK);
  add(m, cap(q, vec3(-GANTRY_SIZE.x, 104., -6.), vec3(left * .72, wheel - 2., -6.), 2.2), CHOPSTICK);
  add(m, box(k - vec3(0, wheel, 0), vec3(4.6, 5., 4.6), 2.2), BAND);
  add(m, box(vec3(q.x + GANTRY_SIZE.x, q.y - 104., q.z + 6.), vec3(4.4, 4., 4.4), 2.), BAND);
  // As duas bobinas, com o barbante de uma à outra
  for (int i = 0; i < 2; i++) {
    vec3 b = q - vec3(i == 0 ? left + R * .6 : -R * .6, wheel, 0);
    add(m, max(min(cylz(vec3(b.xy, abs(b.z) - 2.6), .9, R, .4), cylz(b, 2.6, R * .62, .2)), 1.8 - length(b.xy)), REEL);
    add(m, cylz(b + vec3(0, 0, 1.), 6.5, 1.5, .4), GUIDE);
  }
  add(m, cap(q, vec3(left + R * .6, wheel + R * .62, 0), vec3(-R * .6, wheel + R * .62, 0), uMode == 1 ? 1.45 : .9), CORD);
  // As guias, atrás das borrachas, e a base, um pedaço de régua
  add(m, cap(vec3(abs(q.x) - GANTRY_ROD, q.y, q.z + WEIGHT_SIZE.z + 1.6), vec3(0, 3., 0), vec3(0, wheel - 4., 0), 1.45), GUIDE);
  add(m, box(q - vec3(0, WEIGHT_SIZE.y * .5, -1.), vec3(GANTRY_SIZE.x + 5., WEIGHT_SIZE.y * .5, 12.5), .5), GANTRY_BASE);
}

vec3 fromLock(vec3 p, int i) { return vec3(rot(LOCK_AT[i].w) * (p.xz - LOCK_AT[i].xy), p.y).xzy; }
vec3 fromDumbbell(vec3 p, int i) { return vec3(rot(DUMBBELL_AT[i].w) * (p.xz - DUMBBELL_AT[i].xy), p.y).xzy; }

/** O resto: o espelho, o cartaz, o pote, a rolha pendurada, os cadeados, os parafusos e as bolinhas. */
void gymThings(inout vec2 m, vec3 p) {
  vec3 q = p - vec3(MIRROR_PLACE.xy, BACK);
  add(m, max(cylz(q - vec3(0, 0, 1.2), 1.2, MIRROR_PLACE.z, .4), 6.4 - length(q.xy)), MIRROR);
  // Três tachinhas seguram o CD
  for (int i = 0; i < 3; i++) {
    float a = 1.5708 + float(i) * 2.0944;
    add(m, length((q - vec3(vec2(cos(a), sin(a)) * (MIRROR_PLACE.z + 1.), 2.)) * vec3(1., 1., .8)) - 3., BAND);
  }
  q = p - vec3(POSTER_PLACE.xy, BACK);
  add(m, box(q - vec3(0, 0, .9), vec3(POSTER_PLACE.zw, .8), .2), POSTER);
  add(m, length(q - vec3(0, POSTER_PLACE.w - 4., 2.6)) - 2.6, BAND);

  q = p - vec3(TUB_PLACE.x, 0, TUB_PLACE.y);
  add(m, cyl(q - vec3(0, TUB_PLACE.w * .5 - 3., 0), TUB_PLACE.w * .5 - 3., TUB_PLACE.z, .8), TUB);
  add(m, cyl(q - vec3(0, TUB_PLACE.w - 3., 0), 3.6, TUB_PLACE.z + 1.2, 1.2), TUB_LID);

  q = p - BAG_PLACE;
  add(m, cyl(q, BAG_SIZE.y * .5, BAG_SIZE.x, 1.6), BAG);
  add(m, cap(q, vec3(0, BAG_SIZE.y * .5, 0), vec3(0, H - uWater[2] - BAG_PLACE.y, 0), 1.45), CORD);
  add(m, torus(q - vec3(0, BAG_SIZE.y * .5 + 1.6, 0), 2.6, 1.5), GUIDE);

  for (int i = 0; i < 2; i++) {
    vec3 k = fromLock(p, i);
    float half_ = LOCK_AT[i].z, tall = half_ * .82;
    add(m, box(k - vec3(0, tall, 0), vec3(half_, tall, half_ * .42), 2.), LOCK);
    vec3 s = k - vec3(0, tall * 2. + half_ * .35, 0);
    float ring_ = length(vec2(length(vec2(s.x, max(s.y, 0.))) - half_ * .62, s.z)) - half_ * .17;
    add(m, max(ring_, -s.y - half_ * .6), SHACKLE);
    k = fromDumbbell(p, i) - vec3(0, 7.4, 0);
    half_ = DUMBBELL_AT[i].z;
    add(m, cap(k, vec3(-half_ - 2., 0, 0), vec3(half_ + 2., 0, 0), 2.3), BOLT);
    add(m, max(hexagon(k.yz, 7.4), abs(abs(k.x) - half_ + 3.2) - 3.2), NUT);
    add(m, length(p - vec3(MARBLE_AT[i].x, MARBLE_AT[i].z, MARBLE_AT[i].y)) - MARBLE_AT[i].z, MARBLE);
  }
}

void gym(inout vec2 m, vec3 p) {
  p.x = inModule(p.x);
  squatRack(m, p);
  gantry(m, p);
  gymThings(m, p);
}

// ---------- Estande de tiro ----------
// Os materiais dele têm números próprios, acima dos da academia. Os lugares e as medidas saem de RANGE (sim/furniture/), em range-glsl.mjs.
const float RANGE_AT = 700., SPONGE = 701., MUFF = 702., MUFF_PAD = 703., GOGGLE_STRAP = 704., GOGGLE_CUP = 705., COASTER = 706., MAP_PIN = 707.,
  THIMBLE_CAP = 710., TACK_STEEL = 711., RANGE_MATCHBOX = 712.;
//@RANGE

/** Um ponto visto da esponja ou do balcão da raia `i`: x atravessado, y altura, z para quem atira. */
vec3 fromSponge(vec3 p, int i) { return vec3(rot(SPONGE_TURN) * (p.xz - LANE_AT[i] - SPONGE_FROM), p.y).xzy; }
vec3 fromCounter(vec3 p, int i) { return vec3(rot(COUNTER_TURN) * (p.xz - LANE_AT[i] - COUNTER_FROM), p.y).xzy; }
/** De que raia é o que fica a esta distância (`from`) de quem atira. */
int laneOf(vec3 p, vec2 from) { return length(p.xz - LANE_AT[0] - from) < length(p.xz - LANE_AT[1] - from) ? 0 : 1; }
/** Um alfinete de mapa espetado neste ponto, com a cabeça para `way`. */
void mapPin(inout vec2 m, vec3 p, vec3 at, vec3 way) {
  add(m, cap(p, at, at + way * 9., 1.4), TACK_STEEL);
  add(m, taper(p, at + way * 8., at + way * 15., 3.4, 2.5), MAP_PIN);
  add(m, length(p - at - way * 17.) - 4., MAP_PIN);
}
/** Uma alça em arco, que pende da tachinha: meia elipse de arame, de `r.x` para cada lado e `r.y` para baixo. */
float strap(vec3 q, vec2 r, float thick) {
  q.y += r.y;
  float arch = (length(vec2(q.x, max(q.y, 0.)) / r) - 1.) * r.x;
  return (length(vec3(arch, min(q.y, 0.), q.z)) - thick) * .8;
}
float thimble(vec3 q) {
  float r = THIMBLE_PLACE.z, tall = THIMBLE_PLACE.w;
  float side = (length(q.xz) - mix(r, r * .74, clamp(q.y / tall, 0., 1.))) * .97;
  return min(smin(max(side, abs(q.y - tall * .5) - tall * .5), 1e3, .1), torus(q - vec3(0, 1.3, 0), r, 1.3));
}

void range(inout vec2 m, vec3 p) {
  p.x = inModule(p.x);
  for (int i = 0; i < 2; i++) {
    vec3 q = fromSponge(p, i);
    q.y -= SPONGE_SIZE.y * .5;
    // A espuma e, na frente dela, a fibra, que sobra um pouco em volta
    add(m, box(q + vec3(0, 0, SPONGE_PAD * .5), vec3(SPONGE_SIZE.x - .9, SPONGE_SIZE.y * .5 - .9, SPONGE_SIZE.z - SPONGE_PAD * .5), 1.8), SPONGE);
    add(m, box(q - vec3(0, 0, SPONGE_SIZE.z - SPONGE_PAD * .5), vec3(SPONGE_SIZE.xy * vec2(1., .5), SPONGE_PAD * .5), 1.2), SPONGE);
    // A caixa de fósforos, em pé
    q = fromCounter(p, i) - vec3(0, COUNTER_SIZE.y * .5, 0);
    add(m, box(q, vec3(COUNTER_SIZE.x, COUNTER_SIZE.y * .5, COUNTER_SIZE.z), .6), RANGE_MATCHBOX);
    // A tachinha que prende o fio do alvo ao teto
    vec2 hook = LANE_AT[i] + HOOK_FROM;
    add(m, cyl(p - vec3(hook.x, H - 2., hook.y), 2., 5., .8), MAP_PIN);
  }
  // O abafador e os óculos de reserva
  vec3 q = p - vec3(MUFFS_PLACE, BACK);
  vec3 s = vec3(abs(q.x), q.yz);
  add(m, strap(q - vec3(0, 0, 6.), vec2(11., 12.), 1.45), TACK_STEEL);
  add(m, ell(s - vec3(11.6, -13.5, 6.), vec3(3.2, 4.8, 4.8)), MUFF);
  add(m, cyl((s - vec3(8.4, -13.5, 6.)).yxz, 1.5, 4.2, .9), MUFF_PAD);
  add(m, cap(q, vec3(0, -1.4, 0), vec3(0, -.6, 9.), 1.2), TACK_STEEL);
  add(m, length(q - vec3(0, -.4, 10.)) - 2.6, MAP_PIN);
  q = p - vec3(GOGGLES_PLACE, BACK);
  s = vec3(abs(q.x), q.yz);
  add(m, strap(q - vec3(0, 0, 4.), vec2(7.2, 14.), 1.45), GOGGLE_STRAP);
  add(m, cylz(s - vec3(4., -15.5, 5.), 3.4, 3.5, .7), GOGGLE_CUP);
  add(m, cap(q, vec3(-1.5, -14.6, 6.), vec3(1.5, -14.6, 6.), 1.4), GOGGLE_CUP);
  add(m, cap(q, vec3(0, -1.4, 0), vec3(0, -.6, 9.), 1.2), TACK_STEEL);
  add(m, length(q - vec3(0, -.4, 10.)) - 2.6, MAP_PIN);

  q = p - vec3(COASTER_PLACE.xy, BACK);
  add(m, cylz(q - vec3(0, 0, 1.4), 1.4, COASTER_PLACE.z, .4), COASTER);
  mapPin(m, q, vec3(3., 2., 2.), normalize(vec3(-.3, .2, 1.)));
  mapPin(m, q, vec3(-13., -9., 2.), normalize(vec3(-.4, .1, 1.)));
  mapPin(m, q, vec3(12., -19., 2.), normalize(vec3(.1, .3, 1.)));

  // Dois dedais embaixo e um em cima
  q = p - vec3(THIMBLE_PLACE.x, 0, THIMBLE_PLACE.y);
  float gap = THIMBLE_PLACE.z + 1.6;
  add(m, thimble(vec3(abs(q.x) - gap, q.yz)), THIMBLE_CAP);
  add(m, thimble(q - vec3(0, THIMBLE_PLACE.w, 0)), THIMBLE_CAP);
}

// ---------- Sala de cardio ----------
// Os materiais dela têm números próprios, acima dos do estande. Os lugares e as medidas saem de CARDIO (sim/furniture/), em cardio-glsl.mjs.
const float CARDIO_AT = 800., TREAD = 801., BALM = 802., BALM_CAP = 803., ICE_STICK = 804., RED_PENCIL = 805., BLUE_PENCIL = 806., CUT_WOOD = 807.,
  END_RUBBER = 808., PEDOMETER = 809., PICK = 810., DRIVE_BAND = 811., RED_CLIP = 812., CARDIO_POSTER = 813., MEDAL_COIN = 814., RIBBON = 815., SKIP_ROPE = 816.,
  ROPE_HANDLE = 817., MICROFIBER = 818., PING_PONG = 819., BANDAGE = 820., CARDIO_STEEL = 821., CARDIO_PIN = 822., LEAD = 823.;
//@CARDIO

/** A esteira. Os riscos da tira, que correm, são do jogo. */
void treadmill(inout vec2 m, vec3 p) {
  vec3 q = p - vec3(TREAD_PLACE.x, 0, TREAD_PLACE.y);
  float around = box(q - vec3(0, 46., 0), vec3(74., 50., 34.), 0.);
  if (around > 8.) { add(m, around, TREAD); return; }
  float half_ = TREAD_SIZE.x, r = TREAD_SIZE.y;
  vec3 k = vec3(abs(q.x) - half_, q.y - r, abs(q.z));
  // A tira, em volta dos dois rolos
  add(m, max(length(vec2(max(k.x, 0.), k.y)) - r, k.z - TREAD_SIZE.z), TREAD);
  // Os protetores labiais, com a tampa para o vidro e o fundo para a parede
  add(m, cylz(vec3(k.xy, q.z), TREAD_SIZE.w - 1., r - .8, .8), BALM);
  add(m, cylz(vec3(k.xy, k.z - TREAD_SIZE.w + 3.2), 3.2, r, .8), BALM_CAP);
  add(m, roundedSlab(vec3(q.x, k.y, k.z - TREAD_STICK.z), vec3(TREAD_STICK.xy, 1.4), TREAD_STICK.y - .1), ICE_STICK);
  // O painel: dois lápis em pé, calçados com borrachas, e um atravessado
  float at = PEDO_PLACE.x - TREAD_PLACE.x;
  vec3 s = vec3(q.x - at, q.y, k.z - PEDO_POST.x);
  add(m, cap(s, vec3(0, 4., 0), vec3(0, PEDO_POST.y + 2., 0), 3.), RED_PENCIL);
  add(m, taper(s, vec3(0, PEDO_POST.y + 2., 0), vec3(0, PEDO_POST.y + 11., 0), 3., 1.4), CUT_WOOD);
  add(m, length(s - vec3(0, PEDO_POST.y + 10.6, 0)) - 1.5, LEAD);
  add(m, cyl(s - vec3(0, 3.5, 0), 3.5, 5.6, 1.2), END_RUBBER);
  add(m, cap(vec3(q.x - at + 3.4, q.y - PEDO_POST.y, q.z), vec3(0, 0, -PEDO_POST.x - 5.), vec3(0, 0, PEDO_POST.x + 5.), 2.6), BLUE_PENCIL);
  s = p - PEDO_PLACE;
  s.xz = rot(PEDO_TURN) * s.xz;
  add(m, box(s, PEDO_SIZE, 3.), PEDOMETER);
}

/** Um toco de lápis, com a ponta em `b`. */
void pencilStub(inout vec2 m, vec3 p, vec3 a, vec3 b, float r, float id) {
  vec3 way = normalize(b - a), neck = b - way * 9.;
  add(m, cap(p, a, neck, r), id);
  add(m, taper(p, neck, b, r, 1.3), CUT_WOOD);
  add(m, length(p - b) - 1.5, LEAD);
}

/** A bicicleta ergométrica. O spinner, a coroa e os pedais, que giram, são do jogo. */
void exerciseBike(inout vec2 m, vec3 p) {
  vec3 q = p - vec3(BIKE_PLACE.x, 0, BIKE_PLACE.y);
  float around = box(q - vec3(18., 44., 0), vec3(52., 48., 30.), 0.);
  if (around > 8.) { add(m, around, PICK); return; }
  float axle = BIKE_AXLE.x, fat = BIKE_FEET.w;
  // No chão: dois lápis atravessados e um ao comprido, que os liga
  pencilStub(m, q, vec3(BIKE_FEET.x, fat, -BIKE_FEET.z), vec3(BIKE_FEET.x, fat, BIKE_FEET.z), fat, BLUE_PENCIL);
  pencilStub(m, q, vec3(BIKE_FEET.y, fat, -BIKE_FEET.z), vec3(BIKE_FEET.y, fat, BIKE_FEET.z), fat, BLUE_PENCIL);
  add(m, cap(q, vec3(BIKE_FEET.x, fat, 0), vec3(BIKE_FEET.y, fat, 0), 2.8), RED_PENCIL);
  // O do selim, o que vai do eixo até a frente, e os dois que seguram a roda
  add(m, cap(q, vec3(-2., fat, 0), vec3(BIKE_SADDLE.x - 1., BIKE_SADDLE.y - 4., 0), 3.), RED_PENCIL);
  add(m, cap(q, vec3(-6., axle - 2., 0), vec3(BIKE_HEAD, 0), 3.), RED_PENCIL);
  vec3 s = vec3(q.xy, abs(q.z));
  add(m, cap(s, vec3(BIKE_HEAD, 8.), vec3(BIKE_WHEEL.x + (BIKE_WHEEL.x - BIKE_HEAD.x) * .7, fat, 8.), 2.3), BLUE_PENCIL);
  add(m, cap(s, vec3(BIKE_HEAD, 0), vec3(BIKE_HEAD, 8.), 2.4), BLUE_PENCIL);
  add(m, cap(s, vec3(BIKE_WHEEL, 3.5), vec3(BIKE_WHEEL, 11.), 1.5), CARDIO_STEEL);
  // Os elásticos que amarram as emendas
  add(m, box(q - vec3(-7.5, axle, 0), vec3(4., 4.4, 4.), 2.), DRIVE_BAND);
  add(m, box(q - vec3(BIKE_HEAD, 0), vec3(4., 4.4, 4.), 2.), DRIVE_BAND);
  // O elástico que leva a força do botão até a roda
  vec2 along = normalize(BIKE_WHEEL - vec2(0, axle)), side = vec2(-along.y, along.x) * (BIKE_AXLE.y + .6);
  for (int i = -1; i < 2; i += 2) add(m, cap(q, vec3(vec2(0, axle) + side * float(i), 4.6), vec3(BIKE_WHEEL + side * float(i), 4.6), uMode == 1 ? 1.45 : 1.1), DRIVE_BAND);
  // A palheta: larga atrás, fina na frente, em cima de uma borracha
  s = q - vec3(BIKE_SADDLE, 0) + vec3(0, 1.4, 0);
  float pick = length(s.xz - vec2(1., 0) * clamp(s.x, -7., 11.)) - mix(9.5, 3., smoothstep(-7., 11., s.x));
  add(m, length(max(vec2(pick * .9, abs(s.y) - .5), 0.)) - .9, PICK);
  add(m, box(s + vec3(0, 3.6, 0), vec3(5., 2.6, 3.6), 1.), END_RUBBER);
  // O guidão, um clipe encapado, e uma pilha de botão como mostrador
  s = vec3(q.xy, abs(q.z));
  vec3 top = vec3(BIKE_HEAD + vec2(-4., 15.), 0);
  add(m, cap(q, vec3(BIKE_HEAD, 0), top, 2.4), RED_PENCIL);
  add(m, cap(s, top, vec3(top.xy, BIKE_GRIP.z), 1.6), RED_CLIP);
  add(m, cap(s, vec3(top.xy, BIKE_GRIP.z), vec3(BIKE_GRIP.xy - vec2(5., 1.), BIKE_GRIP.z), 1.6), RED_CLIP);
  s = q - top - vec3(0, 9., 0);
  s.xz = rot(PEDO_TURN) * s.xz;
  add(m, cylz(s, 1.5, 7.4, .5), CARDIO_STEEL);
}

/** O que há na parede e no chão. */
void cardioThings(inout vec2 m, vec3 p) {
  vec3 q = p - vec3(CPOSTER_PLACE.xy, BACK);
  add(m, box(q - vec3(0, 0, .9), vec3(CPOSTER_PLACE.zw, .8), .2), CARDIO_POSTER);
  add(m, length(vec3(abs(q.x) - CPOSTER_PLACE.z + 3.5, q.y - CPOSTER_PLACE.w + 3.5, q.z - 2.2)) - 2.3, CARDIO_PIN);

  // A medalha: a fita desce da tachinha em duas pontas, que se juntam na moeda
  q = p - vec3(MEDAL_PLACE.xy, BACK);
  float up = MEDAL_PLACE.w - MEDAL_PLACE.y, r = MEDAL_PLACE.z;
  vec3 s = vec3(abs(q.x), q.yz);
  vec2 a = vec2(1., r), b = vec2(6.5, up);
  vec2 way = normalize(b - a);
  vec2 k = vec2(dot(s.xy - a, way), dot(s.xy - a, vec2(way.y, -way.x)));
  add(m, max(max(abs(k.y) - 3.4, abs(s.z - 1.6) - 1.4), max(-k.x - 2., s.y - up)), RIBBON);
  add(m, cylz(q - vec3(0, 0, 2.2), 1.4, r, .5), MEDAL_COIN);
  add(m, cap(q, vec3(-9.5, up, 2.5), vec3(9.5, up, 2.5), 1.6), CARDIO_STEEL);
  add(m, length(s - vec3(0, up, 4.)) - 3., CARDIO_PIN);

  q = p - vec3(ROPE_PLACE.xy, BACK);
  s = vec3(abs(q.x), q.yz);
  // A corda dá a volta na tachinha, e os dois punhos pendem na frente
  add(m, strap(q - vec3(0, 0, 3.6), ROPE_PLACE.zw, uMode == 1 ? 1.45 : 1.1), SKIP_ROPE);
  add(m, cap(s, vec3(0, 0, 3.6), vec3(ROPE_PLACE.z, -ROPE_PLACE.w, 3.6), uMode == 1 ? 1.45 : 1.1), SKIP_ROPE);
  add(m, cap(s, vec3(ROPE_PLACE.z, -ROPE_PLACE.w, 4.), vec3(ROPE_PLACE.z + 2.5, -ROPE_PLACE.w - 20., 4.), 2.8), ROPE_HANDLE);
  add(m, length(q - vec3(0, 0, 4.6)) - 3.2, CARDIO_PIN);

  // O paninho, dobrado em um palito de dente
  q = p - vec3(TOWEL_PLACE.xy, BACK);
  float wavy = .9 * sin(q.x * .42) * smoothstep(TOWEL_PLACE.w, -TOWEL_PLACE.w, q.y);
  add(m, box(q - vec3(0, 0, 3.4 + wavy), vec3(TOWEL_PLACE.zw, 1.5), 1.2) * .8, MICROFIBER);
  s = vec3(abs(q.x), q.yz);
  add(m, cap(s, vec3(0, TOWEL_PLACE.w, 3.4), vec3(TOWEL_PLACE.z + 6., TOWEL_PLACE.w, 3.4), 1.5), ICE_STICK);
  add(m, length(s - vec3(TOWEL_PLACE.z + 4., TOWEL_PLACE.w, 4.6)) - 2.6, CARDIO_PIN);

  add(m, length(p - BALL_PLACE) - BALL_PLACE.y, PING_PONG);

  add(m, cyl(p - vec3(ROLL_PLACE.x, ROLL_HALF, ROLL_PLACE.z), ROLL_HALF, ROLL_PLACE.y, 1.2), BANDAGE);
}

void cardio(inout vec2 m, vec3 p) {
  p.x = inModule(p.x);
  treadmill(m, p);
  exerciseBike(m, p);
  cardioThings(m, p);
}

// ---------- Sala de circuito ----------
// Os materiais dela têm números próprios, acima dos da sala de cardio. Os lugares e as medidas saem de CIRCUIT (sim/furniture/), em circuit-glsl.mjs.
// A corda e o pneu que se joga são do jogo (circuitShapes.ts).
const float CIRCUIT_AT = 900., EYE_BOLT = 901., MAGIC_CUBE = 902., LACE = 903., LACE_TIP = 904., SPARE_TIRE = 905., STICKY_NOTE = 906., KITCHEN_TIMER = 907.,
  HOOK_PIN = 908., HOOK_HEAD = 909.;
//@CIRCUIT

vec3 fromCube(vec3 p) { vec3 q = p - CUBE_PLACE; q.xz = rot(CUBE_SIZE.y) * q.xz; return q; }
/** O pneu de reserva, com o eixo virado para o vidro, inclinado para trás. */
vec3 fromSpare(vec3 p) { vec3 q = p - vec3(SPARE_PLACE.x, 0, SPARE_PLACE.y); q.yz = rot(-SPARE_SIZE.w) * q.yz; return q - vec3(0, SPARE_SIZE.x, 0); }

void circuitRoom(inout vec2 m, vec3 p) {
  p.x = inModule(p.x);
  // O pitão: a argola fica de lado para a sala, para a corda passar por dentro
  vec3 q = p - EYE_PLACE;
  add(m, torus(q.yxz, EYE_RADIUS - 1.6, 1.6), EYE_BOLT);
  add(m, cyl(vec3(q.x, p.y - .9, q.z), .9, 6.4, .5), EYE_BOLT);
  add(m, cap(p, vec3(EYE_PLACE.x, 0, EYE_PLACE.z), vec3(EYE_PLACE.x, 2.6, EYE_PLACE.z), 2.1), EYE_BOLT);

  add(m, box(fromCube(p), vec3(CUBE_SIZE.x), 1.4), MAGIC_CUBE);

  q = fromSpare(p);
  float r = length(q.xy), a = atan(q.y, q.x);
  if (abs(q.z) < 40. && r < 50.) {
    // Os gomos da banda de rodagem, desencontrados de um lado e do outro
    float lug = smoothstep(-.25, .25, cos(a * 18. + (q.z > 0. ? 3.1416 : 0.)));
    vec2 d = vec2(r - SPARE_SIZE.x + 1.9 * (1. - lug), abs(q.z) - SPARE_SIZE.y) + 3.;
    float tire_ = length(max(d, 0.)) + min(max(d.x, d.y), 0.) - 3.;
    add(m, max(tire_, SPARE_SIZE.z - r) * .8, SPARE_TIRE);
  } else add(m, max(abs(q.z) - 30., r - 40.), SPARE_TIRE);

  // O recado, com a ponta de baixo descolada da parede
  q = p - vec3(NOTE_PLACE.xy, BACK);
  float curl = 5. * pow(clamp(.5 - q.y / NOTE_PLACE.z * .5, 0., 1.), 3.);
  add(m, box(q - vec3(0, 0, .9 + curl), vec3(NOTE_PLACE.zz, .8), .2) * .85, STICKY_NOTE);
  add(m, box(p - vec3(TIMER_PLACE, BACK + TIMER_SIZE.z), TIMER_SIZE, 2.), KITCHEN_TIMER);

  // As cordas de escalar: o alfinete, o laço em volta dele, o nó, a descida, um tico torta, e a ponteira
  q = p - CLIMB_PLACE;
  float side = q.x < 0. ? -1. : 1.;
  q.x = abs(q.x) - CLIMB_SIZE.x;
  float top = CLIMB_SIZE.w - CLIMB_PLACE.y;
  vec3 pin = q - vec3(0, top, 0);
  add(m, cap(pin, vec3(0, -1., -5.), vec3(0, .6, 5.), 1.45), HOOK_PIN);
  add(m, length(pin - vec3(0, .8, 6.5)) - 2.9, HOOK_HEAD);
  add(m, torus((pin + vec3(0, 2.4, 0)).xzy, 4.1, CLIMB_SIZE.y * .9), LACE);
  float low = top - 7.6;
  add(m, ell(q - vec3(0, low, .4), vec3(3.3, 2.7, 3.1)) * .8, LACE);
  q.x -= side * 1.6 * sin(clamp(q.y / low, 0., 1.) * 6.2832);
  add(m, cap(q, vec3(0), vec3(0, low, 0), CLIMB_SIZE.y) * .9, LACE);
  add(m, cyl(q - vec3(0, CLIMB_SIZE.z * .5, 0), CLIMB_SIZE.z * .5, CLIMB_SIZE.y + .5, .4) * .9, LACE_TIP);
}

vec2 map(vec3 p) {
  vec2 m = vec2(1e4, 0.);
  if (uPiece == SHAFT) { shaft(m, p); return m; }
  if (uPiece == PIPE_FRONT) {
    add(m, max(max(pipe(p), -p.z), -doorway(p)), STRIPE + 200.);
    // O cano fica no fundo do vão: o vidro passa na frente dele
    add(m, box(p - vec3(0, -SLAB * .5, PIPE + 2.), vec3(900., SLAB * .5 - BOARD, 1.), .1), GLASS);
    add(m, max(max(seal(p), -p.z), -doorway(p)), BLACK);
    // Borda do corte das portas
    add(m, max(length(vec2(doorway(p), length(p.xz) - PIPE)) - 1.5, -p.z) * .8, STRIPE + 200.);
    return m;
  }
  if (uPiece == PEBBLES) {
    vec2 c = floor(p.xy / 11.);
    vec2 f = p.xy - (c + .5) * 11. - (vec2(hash(c), hash(c + 9.)) - .5) * 3.5;
    add(m, ell(vec3(f, p.z), vec3(6.6, 5.8, 7.)) * .7, GRAVEL);
    add(m, p.z + 3., SLABM);
    return m;
  }
  if (uMode != 1) shell(m, p);
  if (room == 0) bedroom(m, p);
  // O quarto chama a dele
  if (!ALL_GLASS && room != 0) airAndPower(m, p);
  if (!ALL_GLASS) exhaust(m, p);
  if (room == 5) kitchen(m, p);
  if (room == 4) { waterworks(m, p); spareParts(m, p); toilet(m, p); }
  if (room == 2) generator(m, p);
  if (room == 7) storage(m, p);
  if (room == 8) clinic(m, p);
  if (room == 9) lab(m, p);
  if (room == 10) radar(m, p);
  if (room == 11) factory(m, p);
  if (room == 12) atelier(m, p);
  if (room == 13) gym(m, p);
  if (room == 14) range(m, p);
  if (room == 15) cardio(m, p);
  if (room == 16) circuitRoom(m, p);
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

vec3 wood(vec2 p, vec3 base) {
  float g = fbm(vec2(p.x * .035, p.y * .7) + fbm(p * .03) * 2.);
  return base * (.72 + .5 * g) * (.94 + .12 * noise(vec2(p.x * .3, p.y * 6.)));
}
vec3 fabric(float seed) {
  float i = mod(floor(seed), 4.);
  return i < 1. ? vec3(.62, .13, .12) : i < 2. ? vec3(.1, .34, .36) : i < 3. ? vec3(.7, .42, .1) : vec3(.3, .16, .42);
}

// ---------- Marcas das caixas ----------
// Desenhos planos, em centímetros a partir do meio: negativo = dentro.
/** Pêssego: redondo, com a pontinha embaixo, o sulco de um lado, o talo e uma folha. */
float peach(vec2 u) {
  u.y += .2; // o talo e a folha sobem mais do que a ponta desce
  float body = smin(length(vec2(abs(u.x) - .24, (u.y + .12) * 1.04)) - 1.2, length(u + vec2(0, 1.36)) - .1, .8);
  // O sulco: um arco que desce do alto e afina até sumir
  float groove = abs(length(u - vec2(1.75, .05)) - 1.72) - .065 * clamp((u.y + .95) / .7, 0., 1.);
  body = max(body, -max(groove, -.9 - u.y));
  float stem = max(abs(u.x - .02 - .12 * (u.y - 1.1)) - .075, abs(u.y - 1.3) - .32);
  vec2 q = u - vec2(.1, 1.3), v = vec2(.913 * q.x + .408 * q.y - .72, .913 * q.y - .408 * q.x);
  float leaf = max(length(v - vec2(0, .5)), length(v + vec2(0, .5))) - .87;
  return min(min(max(body, .09 - leaf), leaf), stem);
}

float line(vec2 u, vec2 a, vec2 b) { return cap(vec3(u, 0), vec3(a, 0), vec3(b, 0), 0.); }
/** Arco de raio `r`, com o meio apontado para o ângulo `mid` e `half_` para cada lado. */
float arc(vec2 u, vec2 c, float r, float mid, float half_) {
  u -= c;
  float a = abs(mod(atan(u.y, u.x) - mid + 3.14159, 6.28318) - 3.14159);
  if (a < half_) return abs(length(u) - r);
  float e1 = mid + half_, e2 = mid - half_;
  return min(length(u - r * vec2(cos(e1), sin(e1))), length(u - r * vec2(cos(e2), sin(e2))));
}
/** Uma letra de "SungSam". Maiúscula com altura 1; o traço ainda não tem grossura. */
float letter(int i, vec2 u) {
  const float PI = 3.14159;
  if (i == 0 || i == 4) {
    return min(arc(u, vec2(.29, .74), .25, PI * .8, PI * .7), arc(u, vec2(.29, .25), .25, -PI * .2, PI * .7));
  }
  if (i == 1) return min(min(line(u, vec2(.05, .62), vec2(.05, .25)), arc(u, vec2(.25, .25), .2, -PI * .5, PI * .5)), line(u, vec2(.45, .62), vec2(.45, .03)));
  if (i == 2) return min(min(line(u, vec2(.05, .62), vec2(.05, .03)), arc(u, vec2(.25, .42), .2, PI * .5, PI * .5)), line(u, vec2(.45, .42), vec2(.45, .03)));
  if (i == 3) return min(min(abs(length(u - vec2(.25, .36)) - .23), line(u, vec2(.48, .62), vec2(.48, -.06))), arc(u, vec2(.27, -.06), .21, -PI * .45, PI * .45));
  if (i == 5) return min(abs(length(u - vec2(.25, .29)) - .23), line(u, vec2(.48, .6), vec2(.48, .03)));
  float m = min(line(u, vec2(.05, .62), vec2(.05, .03)), line(u, vec2(.4, .42), vec2(.4, .03)));
  m = min(m, line(u, vec2(.75, .42), vec2(.75, .03)));
  return min(m, min(arc(u, vec2(.225, .44), .175, PI * .5, PI * .5), arc(u, vec2(.575, .44), .175, PI * .5, PI * .5)));
}
/** O nome inteiro, centralizado. */
float sungSam(vec2 u) {
  const float AT[7] = float[7](0., .73, 1.38, 2.03, 2.73, 3.44, 4.14);
  u += vec2(2.47, .42);
  float d = 1e3;
  for (int i = 0; i < 7; i++) d = min(d, letter(i, u - vec2(AT[i], 0)));
  return d - .078;
}

/**
 * Cor da caixa. As de número par são pretas, com um pêssego prateado; as outras, brancas, com o
 * nome SungSam em uma elipse azul-escura. `u`: a partir do meio da marca, que tem uns 3 de altura.
 */
vec3 boxColor(int bed, vec2 u, inout float gloss, inout float mirror) {
  gloss = .3;
  if (bed % 2 == 0) {
    float ink = smoothstep(.04, -.04, peach(u));
    gloss = mix(.3, 1., ink);
    mirror = .2 * ink;
    // Metal escovado: mais claro no alto
    return mix(vec3(.03, .031, .036), vec3(.72, .74, .78) * (1.1 + .24 * u.y), ink);
  }
  vec2 v = rot(.13) * u;
  float oval = (length(v / vec2(4.1, 1.42)) - 1.) * 1.42;
  vec3 c = mix(vec3(.74, .75, .77), vec3(.012, .035, .19), smoothstep(.04, -.04, oval));
  return mix(c, vec3(.95), smoothstep(.035, -.035, sungSam(u / 1.2)));
}

/**
 * Desgaste das caixas, que são reaproveitadas, mas limpas: quinas gastas até o papelão e riscos.
 * `p`: a partir do meio da caixa. `seed`: um número por caixa, para não saírem iguais.
 */
vec3 worn(vec3 c, vec3 p, vec3 n, float seed, bool dark) {
  vec3 b = uBox.zyx * .5, d = b - abs(p);
  // Na superfície, a menor distância é zero: a do meio diz quanto falta até a quina.
  float edge = max(min(d.x, d.y), min(max(d.x, d.y), d.z));
  vec2 u = abs(n.z) > .7 ? p.xy : abs(n.y) > .7 ? p.xz : p.zy;
  u += seed * 41.;
  // Riscos: um por quadrado de 13 unidades, em metade deles
  vec2 cell = floor(u / 13.), f = u - (cell + .5) * 13.;
  if (hash(cell + 3.) < .5) {
    f = rot(.5 + 1.1 * hash(cell + 7.)) * (f - (vec2(hash(cell), hash(cell + 5.)) - .5) * 4.);
    float mark = smoothstep(.6, .25, abs(f.y + .2 * sin(f.x * .7))) * smoothstep(4.5, 2., abs(f.x));
    c = mix(c, dark ? vec3(.3, .28, .27) : vec3(.3, .27, .25), mark * .7);
  }
  float bare = smoothstep(2.5, 1., edge + 3.4 * (noise(u * .32) - .35));
  return mix(c, vec3(.42, .29, .16), bare * .85);
}

// ---------- Papel de parede: folhas de caderno ----------
/** Ponta `i` de uma estrela de cinco pontas de raio 1. Cada uma sai um pouco do lugar: é feita à mão. */
vec2 starTip(int i, float seed) {
  float a = float(i) * 1.25664 + .16 * (hash(vec2(seed, i)) - .5);
  return vec2(sin(a), cos(a)) * (.86 + .28 * hash(vec2(i, seed + 4.)));
}
/** Distância até o traço de uma estrela rabiscada por alguém do nosso tamanho. */
float penStar(vec2 p, float r, float seed) {
  // A mão treme um pouco
  p += (vec2(noise(p * .22 + seed * 9.), noise(p * .22 + seed * 9. + 40.)) - .5) * 1.7;
  vec2 u = p / r;
  float d = 1e3;
  bool single = hash(vec2(seed, 8.)) < .6;
  for (int i = 0; i < 5; i++) {
    vec2 a = starTip(i, seed);
    if (single) {
      // Sem tirar a caneta do papel: cada ponta liga à segunda seguinte, e o traço passa do ponto
      vec2 b = starTip((i + 2) % 5, seed);
      d = min(d, line(u, a - (b - a) * .03, b + (b - a) * .05));
    } else {
      // Só o contorno
      vec2 b = starTip((i + 1) % 5, seed), dent = (a + b) * .27;
      d = min(d, min(line(u, a, dent), line(u, dent, b)));
    }
  }
  return d * r;
}
/**
 * Folhas de caderno universitário (20 cm de largura) coladas lado a lado: pautas a cada 8 mm, margem
 * vermelha e furos. Vão do teto ao chão, sem rodapé. `u`: posição na parede.
 */
vec3 notebook(vec2 u) {
  float wide = 19.4 * uCm, at = floor(u.x / wide);
  vec2 s = vec2(u.x - (at + .5) * wide, u.y - 120.);
  s = rot((hash(vec2(at, 3.)) - .5) * .03) * s;
  s.y += (hash(vec2(at, 6.)) - .5) * 5.;
  float left = s.x + wide * .5;
  vec3 c = vec3(.47, .455, .4) * (.93 + .1 * hash(vec2(at, 1.))) * (.95 + .1 * fbm(u * .05));
  float rule = abs(mod(s.y, .8 * uCm) - .4 * uCm);
  if (s.y < 46.) c = mix(c, vec3(.17, .27, .47), .55 * smoothstep(.75, .2, rule));
  c = mix(c, vec3(.55, .1, .12), .7 * smoothstep(.85, .3, abs(left - 3. * uCm)));
  // Furos do espiral, por onde se vê o papelão atrás
  float hole = length(vec2(left - .8 * uCm, mod(s.y, 1.6 * uCm) - .8 * uCm));
  c = mix(c, vec3(.1, .08, .07), smoothstep(2.6, 2., hole));
  // Cada folha passa por cima da vizinha
  c *= mix(.62, 1., smoothstep(0., 5., wide - left)) * mix(1.12, 1., smoothstep(.4, 1.4, left));
  // Fita adesiva no alto da emenda
  vec2 tape = rot(.12) * (vec2(min(left, abs(left - wide)) * (left < wide * .5 ? 1. : -1.), u.y - 170.));
  if (abs(tape.x) < 10. && abs(tape.y) < 5.5) c = mix(c, vec3(.46, .33, .14), .7);

  vec2 grid = vec2(58., 45.), cell = floor(u / grid);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 k = cell + vec2(x, y);
    float seed = hash(k + 2.) * 50.;
    if (hash(k + 11.) < .2) continue;
    vec2 q = u - (k + .5 + (vec2(hash(k), hash(k + 5.)) - .5) * .5) * grid;
    float r = mix(1., 2.1, hash(k + 7.)) * uCm;
    if (length(q) > r * 1.6) continue;
    q = rot((hash(k + 9.) - .5) * 1.1) * q;
    // Passou a caneta duas vezes, sem acertar bem em cima
    float d = min(penStar(q, r, seed), penStar(q + vec2(.9, -.6), r * 1.03, seed + .01));
    c = mix(c, vec3(.025, .05, .3), .9 * smoothstep(1.05, .35, d));
  }
  return c;
}

// ---------- Canudos de ar ----------
/** Plástico branco-rosado com listras vermelhas finas ao longo do canudo. */
vec3 strawColor(vec3 p, out float gloss) {
  vec4 at = straws(p);
  gloss = .55;
  // A boca aberta: por dentro, mais escuro no fundo
  if (at.z < .7 && at.w < .84) { gloss = 0.; return mix(vec3(.05, .012, .016), vec3(.3, .1, .12), smoothstep(.35, .84, at.w)); }
  float stripe = abs(fract(at.y / 6.28318 * 5. + .25) - .5);
  vec3 c = mix(vec3(.62, .035, .09), vec3(.93, .74, .74), smoothstep(.1, .17, stripe));
  // Os furos (airHolesOf, em sim/furniture/), virados para a frente e um pouco para baixo. É só pintado.
  vec3 k = vec3(p.x - uAt[BED], p.y - H + uAir[2], p.z - BACK - uAir[2]);
  k.yz = rot(.4) * k.yz;
  if (k.z > 0. && k.z < uAir[0] + 2.) {
    float hole = length(k.xy) - uAir[1];
    // A beirada do corte pega luz; dentro, a parte de cima fica na sombra
    c = mix(c, vec3(1., .86, .86), smoothstep(.9, .4, hole));
    c = mix(c, mix(vec3(.2, .06, .075), vec3(.03, .008, .01), smoothstep(-uAir[1], uAir[1], k.y)), smoothstep(.25, -.25, hole));
    if (hole < 0.) gloss = 0.;
  }
  return c;
}

/**
 * Piso: uma tábua de pinus inteira, no tamanho real. Com 30 cm de largura, uma peça só cobre os 28 cm de
 * fundo da sala, e o comprimento passa do de qualquer sala: por isso não há emenda nenhuma.
 */
vec3 board(vec2 u) {
  u.x += W * 3.7; // cada tamanho de sala mostra um pedaço diferente
  // Nós de uns 2 cm: os veios desviam deles
  float knot = 1e3, push = 0.;
  float cell = floor(u.x / 210.);
  for (float i = -1.; i <= 1.; i++) {
    float k = cell + i;
    vec2 at = vec2((k + .25 + .5 * hash(vec2(k, 4.))) * 210., mix(-120., 60., hash(vec2(k, 9.))));
    vec2 q = (u - at) * vec2(.62, 1.);
    float d = length(q);
    knot = min(knot, d - mix(.7, 1.2, hash(vec2(k, 2.))) * uCm);
    push += sign(q.y) * 13. * exp(-d * d / 700.);
  }
  // A tábua é um corte reto no tronco: os anéis viram linhas compridas, que se fecham em arcos
  float across = u.y + 30. - push + 9. * (noise(u * vec2(.012, .03)) - .5);
  float height = 55. + 45. * sin(u.x * .0045) + 26. * noise(vec2(u.x * .011, 3.));
  float ring = fract(length(vec2(across, height)) / (.95 * uCm));
  float dark = smoothstep(.25, .85, ring) * smoothstep(1., .9, ring);
  vec3 c = mix(vec3(.43, .275, .155), vec3(.27, .145, .075), dark * .75);
  c *= .86 + .2 * fbm(u * vec2(.012, .05)) + .1 * noise(u * vec2(.06, 1.1));
  c = mix(c, vec3(.13, .065, .035), smoothstep(3., -2., knot) * .85);
  return c * .85;
}

/** Pinus visto na grossura da tábua, com os veios ao longo de u.x. */
vec3 grain(vec2 u) {
  float line = fbm(vec2(u.x * .012, u.y * .9 + 1.5 * noise(u * vec2(.02, .1))));
  vec3 c = mix(vec3(.47, .3, .17), vec3(.3, .165, .085), smoothstep(.35, .75, line));
  return c * (.92 + .16 * noise(u * vec2(.08, 2.6)));
}
/** A grossura das tábuas do piso e do teto, vista pelo vidro do aquário: pinus, com os veios deitados. */
vec3 boardEdge(vec3 p, float front) {
  bool ceiling = -p.y > SLAB * .5;
  // 0 no alto da tábua, 1 embaixo
  float t = (-p.y - (ceiling ? SLAB - BOARD : 0.)) / BOARD;
  vec2 u = vec2(p.x + W * 3.7, p.y + (ceiling ? 60. : 0.));
  vec3 c = grain(u);
  // Quina de cima mais clara, e a de baixo na sombra
  c *= mix(1.12, .82, t) + .3 * smoothstep(.16, .04, t) - .25 * smoothstep(.86, 1., t);
  return p.z < front - 1.2 ? c * .4 : c;
}

/** Parede da sala vazia: papelão cru, sem nada escrito, com as ondas de dentro marcando de leve. */
vec3 cardboard(vec2 u) {
  vec3 c = vec3(.47, .36, .25) * (.86 + .2 * fbm(u * .04)) * (.95 + .1 * noise(u * vec2(1.4, .12)));
  // Uma onda a cada 7 mm
  c *= .965 + .035 * cos(u.x * 6.28318 / (.7 * uCm));
  // Emenda entre uma chapa e outra, de 30 cm
  float seam = abs(mod(u.x + 90., 30. * uCm) - 15. * uCm);
  return c * mix(.6, 1., smoothstep(.4, 1.6, seam));
}

/** Cor, brilho, reflexo e luz própria de cada material. */
/**
 * Piso da sala de energia: a mesma tábua, pintada com tinta emborrachada preta, sem espessura. No caminho entre as
 * portas, o mesmo dos tapetes do quarto, os passos gastaram a tinta: primeiro ela fica cinza, e depois a madeira aparece.
 * `worn`: 1 no piso; 0 no teto, onde ninguém pisa.
 */
vec3 rubber(vec2 u, float worn, out float gloss) {
  // Tinta fosca, com grãos de borracha
  vec3 c = vec3(.03, .031, .035) * (.8 + .4 * fbm(u * .06)) + .012 * step(.8, noise(u * .55));
  // Distância até o meio do caminho, com a beirada irregular
  float off = abs(u.y - 44.) + (fbm(u * vec2(.018, .05) + 5.) - .5) * 34.;
  float path = smoothstep(40., 16., off) * worn;
  // Riscos de sola, compridos no sentido de quem anda
  float scuff = noise(u * vec2(.035, .5) + 20.) * .6 + noise(u * vec2(.09, .9) + 40.) * .4;
  c = mix(c, vec3(.2, .19, .18) * (.45 + 1.1 * scuff), path * .9);
  float bare = smoothstep(.44, .56, fbm(u * vec2(.02, .06) + 60.) * .65 + scuff * .35) * smoothstep(.4, .9, path);
  gloss = mix(.16, .06, path);
  return mix(c, board(u) * .95, bare * .9);
}
/** Parede da sala de energia: placas-mãe em tamanho real (paint-motherboard.js). `u`: ao longo da parede e altura. */
vec3 motherboard(vec2 u) {
  // Com `textureLod`: o risco na divisa das repetições viria do cálculo automático do tamanho
  vec3 c = textureLod(uMotherboard, vec2(u.x / uMotherboards, u.y / H), .8).rgb;
  return pow(c, vec3(2.2));
}
/**
 * Parede da sala de água: azulejos de banheiro de 15 cm, brancos, com rejunte de 3 mm. Um Red mal alcança o segundo.
 * O primeiro começa no chão, e por isso o de cima aparece cortado.
 */
vec3 tiles(vec2 u) {
  float wide = 15. * uCm;
  vec2 cell = floor(u / wide), f = abs(fract(u / wide) - .5) * wide;
  float edge = wide * .5 - max(f.x, f.y);
  vec3 c = vec3(.4, .5, .53) * (.95 + .08 * hash(cell + 3.)) * (.96 + .07 * fbm(u * .03));
  // A quina do azulejo é arredondada: pega luz; e escorridos de água, bem de leve
  c *= 1. + .16 * smoothstep(4.5, 2.6, edge);
  c *= 1. - .1 * smoothstep(.62, .8, noise(vec2(u.x * .16, u.y * .008))) * smoothstep(20., 150., u.y);
  return mix(vec3(.24, .27, .27) * (.85 + .3 * noise(u * .4)), c, smoothstep(1.1, 1.9, edge));
}
/**
 * Piso da sala de água: azulejo azul de 15 cm, alinhado com o da parede e sem espessura, porque é só pintado na tábua.
 * No mesmo caminho das outras salas, os passos tiraram o brilho e encardiram o rejunte. `worn`: como em rubber.
 */
vec3 blueTiles(vec2 u, float worn, out float gloss) {
  float wide = 15. * uCm;
  // O primeiro começa na parede do fundo; o da frente é cortado pela borda do piso
  vec2 at = vec2(u.x, u.y - BACK), cell = floor(at / wide), f = abs(fract(at / wide) - .5) * wide;
  float edge = wide * .5 - max(f.x, f.y);
  float off = abs(u.y - 44.) + (fbm(u * vec2(.018, .05) + 9.) - .5) * 34.;
  float path = smoothstep(40., 16., off) * worn;
  float scuff = noise(u * vec2(.035, .5) + 70.) * .6 + noise(u * vec2(.09, .9) + 90.) * .4;
  // Esmalte com manchas leves, e cada peça em um tom um pouco diferente
  vec3 c = vec3(.03, .15, .36) * (.88 + .24 * hash(cell + 5.)) * (.86 + .28 * fbm(u * .045));
  c *= 1. + .3 * smoothstep(4.5, 2.6, edge);
  c = mix(c, vec3(.13, .22, .33) * (.65 + .7 * scuff), path * .45);
  gloss = mix(.7, .2, path);
  vec3 grout = mix(vec3(.34, .39, .41), vec3(.2, .2, .18), path) * (.85 + .3 * noise(u * .4));
  float line_ = smoothstep(1.9, 1.1, edge);
  gloss *= 1. - line_;
  return mix(c, grout, line_);
}
/**
 * Parede da cozinha: azulejos de metrô de gente grande, de 24 x 6,5 cm, brancos e brilhantes, um em cima do outro, com
 * rejunte escuro. Deitado, um deles é mais comprido que dois Reds. O primeiro começa no chão, e o de cima sai cortado.
 */
vec3 metro(vec2 u) {
  vec2 size = vec2(24., 6.5) * uCm, at = u / size + vec2(.5, 0.), cell = floor(at);
  vec2 f = (fract(at) - .5) * size, away = size * .5 - abs(f);
  float edge = min(away.x, away.y);
  // Cada peça sai do forno em um tom um pouco diferente, e o esmalte ondula
  vec3 c = vec3(.6, .6, .585) * (.93 + .1 * hash(cell + 3.)) * (.95 + .1 * fbm(u * vec2(.012, .04) + cell * 7.));
  // A beirada arredondada: a de cima pega a luz, e a de baixo fica na sombra
  float rim = smoothstep(5.5, 1.6, edge);
  c *= 1. + rim * (away.y < away.x ? (f.y > 0. ? .22 : -.24) : -.06);
  vec3 grout = vec3(.1, .1, .105) * (.8 + .4 * noise(u * .4));
  return mix(grout, c, smoothstep(.9, 1.7, edge));
}
/**
 * Piso da cozinha: caquinhos, os cacos de cerâmica vermelha, creme e preta dos quintais antigos. É só pintado na tábua,
 * sem espessura, como o azulejo da sala de água, e gasto no mesmo caminho.
 */
vec3 shards(vec2 u, out float gloss) {
  float size = 4.6 * uCm;
  vec2 cell = floor(u / size);
  // Os dois cacos mais próximos: a linha entre eles é o rejunte
  float near = 1e3, next = 1e3;
  vec2 own = vec2(0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 k = cell + vec2(x, y);
    float d = length(u / size - k - .5 - (vec2(hash(k + 31.), hash(k + 57.)) - .5) * .85);
    if (d < near) { next = near; near = d; own = k; } else next = min(next, d);
  }
  float edge = (next - near) * size * .5, seed = hash(own + 12.);
  vec3 c = seed < .64 ? vec3(.36, .06, .035) : seed < .86 ? vec3(.6, .43, .22) : vec3(.045, .04, .042);
  c *= .84 + .3 * hash(own + 3.) + .14 * (fbm(u * .06) - .5);
  float off = abs(u.y - 44.) + (fbm(u * vec2(.018, .05) + 14.) - .5) * 34.;
  float path = smoothstep(40., 16., off);
  float scuff = noise(u * vec2(.035, .5) + 110.) * .6 + noise(u * vec2(.09, .9) + 130.) * .4;
  c = mix(c, mix(c, vec3(.24, .18, .15), .5) * (.65 + .7 * scuff), path * .7);
  float grout = smoothstep(1.7, .9, edge);
  gloss = mix(.45, .12, path) * (1. - grout);
  return mix(c, mix(vec3(.33, .3, .27), vec3(.17, .15, .13), path) * (.85 + .3 * noise(u * .4)), grout);
}
/**
 * Parede do depósito: painel perfurado de oficina, pintado, com furos de 5 mm. É o de pendurar ferramentas em uma garagem.
 * `u`: a partir do meio da sala e do piso.
 */
vec3 pegboard(vec2 u) {
  vec3 c = vec3(.085, .17, .2) * (.9 + .16 * fbm(u * .05)) * (.97 + .06 * noise(u * 1.4));
  vec2 k = mod(u - vec2(0, PEG * .5) + PEG * .5, PEG) - PEG * .5;
  float hole = length(k) - .25 * uCm;
  // A beirada de baixo do furo pega luz; a de cima faz sombra
  c *= 1. + smoothstep(1.1, .3, abs(hole)) * (k.y < 0. ? .55 : -.25);
  return mix(c, vec3(.012, .016, .02), smoothstep(.3, -.3, hole));
}
/** A linha de um eletrocardiograma, em milímetros. `x`: ao longo do papel, também em milímetros. Um batimento a cada 21. */
float heartbeat(float x) {
  float at = mod(x, 21.);
  #define WAVE(middle, wide, high) high * exp(-pow((at - middle) / wide, 2.))
  return WAVE(4., 1.1, 1.3) + WAVE(7.3, .32, -1.2) + WAVE(8., .42, 11.) + WAVE(8.8, .4, -2.8) + WAVE(14., 1.9, 2.6);
}
/**
 * Parede do ambiente clínico: tiras de papel de eletrocardiograma no tamanho real, de 8 cm de altura, coladas uma em cima
 * da outra, com um quadrado a cada 5 mm. O exame é de gente grande: um batimento é do tamanho da cabeça de um Red.
 */
vec3 cardiogram(vec2 u) {
  float tall = 8. * uCm, row = floor(u.y / tall), y = u.y - row * tall, mm = uCm * .1;
  float x = u.x + hash(vec2(row, 5.)) * 90. + 900.;
  vec3 c = vec3(.62, .5, .47) * (.94 + .08 * hash(vec2(row, 2.))) * (.96 + .07 * fbm(u * .04));
  // Os quadrados de 5 mm e, bem mais claros, os de 1 mm
  vec2 big = abs(mod(vec2(x, y) + 2.5 * mm, 5. * mm) - 2.5 * mm), small = abs(mod(vec2(x, y) + .5 * mm, mm) - .5 * mm);
  vec3 ruled = vec3(.62, .22, .2);
  c = mix(c, ruled, .1 * smoothstep(.22, .08, min(small.x, small.y)));
  c = mix(c, ruled, .36 * smoothstep(.42, .1, min(big.x, big.y)));
  // O traço da agulha: a distância até a curva leva em conta a inclinação dela
  float t = x / mm, high = heartbeat(t), slope = heartbeat(t + .1) - heartbeat(t - .1);
  float off = abs((y - tall * .42) / mm - high) / sqrt(1. + pow(slope * 5., 2.)) * mm;
  c = mix(c, vec3(.03, .035, .07), .85 * smoothstep(1.05, .4, off));
  // A beirada de cada tira, por cima da de baixo
  return c * mix(.72, 1., smoothstep(0., 1.6, y)) * mix(1.1, 1., smoothstep(.3, 1.2, tall - y));
}
/**
 * Piso do ambiente clínico: manta vinílica de hospital, verde-água com salpicos, colada na tábua, com uma faixa mais escura
 * junto da parede do fundo. No caminho das portas, os passos tiraram o brilho. `worn`: como em rubber.
 */
vec3 vinyl(vec2 u, float worn, out float gloss) {
  vec3 c = vec3(.2, .4, .37) * (.93 + .12 * fbm(u * .03));
  float speck = noise(u * .9 + 30.), dark = noise(u * .8 + 90.);
  c = mix(c, vec3(.5, .62, .58), .5 * smoothstep(.74, .84, speck));
  c = mix(c, vec3(.07, .18, .18), .5 * smoothstep(.76, .86, dark));
  c = mix(c, vec3(.05, .19, .2), .8 * smoothstep(BACK + 9., BACK + 8., u.y));
  float off = abs(u.y - 44.) + (fbm(u * vec2(.018, .05) + 21.) - .5) * 34.;
  float path = smoothstep(40., 16., off) * worn;
  float scuff = noise(u * vec2(.035, .5) + 150.) * .6 + noise(u * vec2(.09, .9) + 170.) * .4;
  c = mix(c, vec3(.3, .37, .34) * (.6 + .7 * scuff), path * .5);
  gloss = mix(.5, .14, path);
  return c;
}
/**
 * Parede do laboratório: células de painel solar, de 15,6 x 7,8 cm, no tamanho real. Azul-escuras, com os fios de prata que
 * juntam a eletricidade: finos deitados e cinco fitas em pé.
 */
vec3 solar(vec2 u) {
  vec2 size = vec2(15.6, 7.8) * uCm, cell = floor((u + vec2(900., 0)) / size), k = u + vec2(900., 0) - cell * size;
  vec3 c = vec3(.03, .075, .2) * (.85 + .3 * hash(cell)) * (.9 + .2 * fbm(u * .03 + cell * 7.));
  // O brilho muda de leve de um lado ao outro de cada célula
  c *= mix(.85, 1.25, fract(k.x / size.x * .5 + k.y / size.y * .5));
  c = mix(c, vec3(.2, .28, .4), .1 * smoothstep(.55, .15, abs(mod(k.y, 4.3) - 2.15)));
  float bar = abs(mod(k.x, size.x / 5.) - size.x / 10.);
  c = mix(c, vec3(.28, .33, .42), .7 * smoothstep(1., .5, bar));
  // Os cantos cortados e o vão entre uma célula e outra
  vec2 edge = min(k, size - k);
  float gap = min(min(edge.x, edge.y), (edge.x + edge.y - 7.) * .7);
  return mix(vec3(.3, .34, .4), c, smoothstep(.7, 1.3, gap));
}
/**
 * Piso do laboratório: base de corte cinza, dessas de artesanato e de bancada de eletrônica, com um quadrado a cada centímetro e um
 * traço mais forte a cada cinco. Tem riscos de estilete, e está gasta no caminho das portas. `worn`: como em rubber.
 */
vec3 cuttingMat(vec2 u, float worn, out float gloss) {
  vec3 c = vec3(.15, .19, .21) * (.93 + .12 * fbm(u * .04));
  vec2 at = u + vec2(20. * uCm, 0), small = abs(fract(at / uCm + .5) - .5) * uCm, big = abs(fract(at / (5. * uCm) + .5) - .5) * 5. * uCm;
  vec3 ruled = vec3(.56, .64, .66);
  c = mix(c, ruled, .16 * smoothstep(.7, .2, min(small.x, small.y)));
  c = mix(c, ruled, .5 * smoothstep(1., .4, min(big.x, big.y)));
  float cut_ = abs(fract((u.x * .8 + u.y * .33) / 97. + .13 * fbm(u * .01)) - .5) * 97.;
  c = mix(c, vec3(.07, .09, .1), .5 * worn * smoothstep(.7, .2, cut_) * step(.45, noise(u * .02 + 40.)));
  float off = abs(u.y - 44.) + (fbm(u * vec2(.018, .05) + 21.) - .5) * 34.;
  float path = smoothstep(40., 16., off) * worn;
  c = mix(c, vec3(.2, .22, .22) * (.65 + .6 * noise(u * vec2(.05, .6) + 150.)), path * .5);
  gloss = mix(.35, .1, path);
  return c;
}
/**
 * Piso, paredes e teto da sala de localização (pedido do dono: todos com o desenho do piso): mouse pads gigantes, desses que cobrem a mesa
 * (80 x 30 cm), estampados com um radar. Os anéis são ondas que saem de um ponto do piso, e por isso se encontram em todas as quinas. `p`: o
 * ponto na sala; `n`: para onde o pano olha; `u`: o ponto, no plano do pano. `worn`: como em rubber; só o piso tem a costura vermelha e o caminho gasto.
 */
vec3 mousePad(vec3 p, vec3 n, vec2 u, float worn, out float gloss) {
  // A trama do tecido
  vec3 c = vec3(.042, .05, .056) * (.9 + .25 * noise(u * vec2(1.5, .8))) * (.9 + .2 * fbm(u * .03));
  vec3 k = p - vec3(0, 0, -28.);
  float r = length(k), flat_ = length(k.xz), a = atan(k.z, k.x);
  // Onde a onda chega quase de raspão, o anel sairia grosso: a largura é medida no plano do pano
  float graze = max(length(k - n * dot(k, n)) / max(r, 1.), .05);
  float ring = smoothstep(1.5, .7, abs(mod(r + 27., 54.) - 27.) / graze) * step(20., r);
  float spoke = smoothstep(1.3, .6, abs(fract(a / 6.2832 * 12. + .5) - .5) / 12. * 6.2832 * flat_) * step(20., flat_);
  float beam = smoothstep(.75, 0., mod(a + 2.2, 6.2832)) * smoothstep(0., .012, mod(a + 2.2, 6.2832));
  c = mix(c, vec3(.05, .42, .2), max(.62 * ring, .3 * spoke));
  c += vec3(.01, .1, .045) * beam * smoothstep(330., 60., r);
  if (worn > 0.) c = mix(c, vec3(.6, .02, .025), .9 * smoothstep(2.6, 1.8, min(min(u.y - BACK, 92. - u.y), W - abs(u.x))) * step(.3, fract((u.x + u.y) * .2)));
  float off = abs(u.y - 44.) + (fbm(u * vec2(.018, .05) + 21.) - .5) * 34.;
  float path = smoothstep(40., 16., off) * worn;
  c = mix(c, vec3(.1, .105, .105) * (.65 + .6 * noise(u * vec2(.05, .6) + 150.)), path * .5);
  gloss = .12;
  return c;
}
/**
 * Chapa xadrez de alumínio (pedido do dono, a partir de uma foto): em cada casa de 3,5 cm, cinco gomos curvos em relevo, deitados em uma e em
 * pé na seguinte. Só pintada: a luz de um lado do gomo e a sombra do outro é que dão o relevo. `worn`: 1 no piso, com o caminho riscado.
 */
vec3 treadPlate(vec2 u, float worn, out float gloss) {
  const float CELL = 30.;
  vec2 c = floor(u / CELL), f = fract(u / CELL) - .5;
  bool upright = mod(c.x + c.y, 2.) > .5;
  if (upright) f = vec2(f.y, -f.x);
  // A casa tem cinco gomos, um a cada 0,18 dela, arqueados
  f.y += .32 * f.x * f.x - .035;
  float row = clamp(floor(f.y / .18 + .5), -2., 2.), across = (f.y - row * .18) / .062, along = f.x / .43;
  float body_ = 1. - along * along;
  float d = abs(across) - sqrt(max(body_, 0.));
  float inside = body_ > 0. ? smoothstep(.3, -.25, d) : 0.;
  // A luz vem do alto e da esquerda
  float lit = clamp(across * (upright ? -.9 : 1.), -1.2, 1.2);
  vec3 c_ = vec3(.47, .485, .5) * (.9 + .12 * noise(u * vec2(.9, .07)) + .12 * fbm(u * .012));
  float under = body_ > 0. ? smoothstep(1.3, .2, abs(d)) * step(0., -lit) : 0.;
  c_ *= 1. - .42 * under * (1. - inside);
  c_ = mix(c_, vec3(.56, .575, .59) * (1. + .5 * lit), inside);
  gloss = .45;
  if (worn > 0.) {
    float off = abs(u.y - 44.) + (fbm(u * vec2(.018, .05) + 31.) - .5) * 34.;
    float path = smoothstep(42., 14., off) * worn;
    c_ *= 1. - path * (.16 + .22 * smoothstep(.55, .75, noise(u * vec2(.06, .9) + 70.))) * (1. - .7 * inside);
  }
  return c_;
}
/**
 * Paredes do ateliê: brim de calça jeans. A trama corre na diagonal; de tempos em tempos, uma costura dupla de linha laranja, com um rebite de cobre
 * no encontro. Junto do piso, a parede do fundo tem uma fita métrica, no tamanho real: um traço por meio centímetro. Tudo só pintado.
 */
vec3 denim(vec2 u, bool taped, out float gloss) {
  gloss = .06;
  float twill = .5 + .5 * sin((u.x + u.y) * 2.1 + 1.4 * noise(u * .5));
  vec3 c = mix(vec3(.028, .06, .15), vec3(.07, .125, .25), twill * .55 + .45 * fbm(u * vec2(.7, .16)));
  c *= .84 + .34 * fbm(u * .018 + 9.);
  // As costuras em pé, a cada 23 cm, e uma deitada
  float upright = abs(mod(u.x + 99., 198.) - 99.), lying = abs(u.y - 76.);
  float fold = min(upright, lying);
  c *= 1. - .38 * smoothstep(7.4, 5.6, abs(fold - .5)) * smoothstep(4., 6., fold);
  c *= 1. + .35 * smoothstep(5., 1., fold) * noise(u * .35);
  float along = upright < lying ? u.y : u.x;
  float stitch = smoothstep(.95, .5, abs(fold - 3.)) * step(.3, fract(along / 4.6));
  c = mix(c, vec3(.72, .29, .04), stitch);
  float rivet = length(vec2(upright, lying));
  c = mix(c, vec3(.56, .27, .1) * (1.25 - .16 * rivet), smoothstep(4.6, 3.9, rivet));
  c = mix(c, vec3(.16, .07, .03), smoothstep(.7, .2, abs(rivet - 2.1)));
  if (taped && u.y < 13.) {
    gloss = .4;
    vec3 tape = vec3(.8, .56, .05);
    float cm = u.x / uCm, half_ = abs(fract(cm * 2. + .5) - .5) * uCm * .5, whole = abs(fract(cm + .5) - .5) * uCm, ten = abs(fract(cm / 10. + .5) - .5) * uCm * 10.;
    float ink = max(smoothstep(.55, .25, half_) * step(10., u.y), max(smoothstep(.6, .3, whole) * step(7.6, u.y), smoothstep(1.1, .6, ten) * step(1.6, u.y)));
    c = mix(tape, ten < 2. ? vec3(.5, .014, .02) : vec3(.03), ink) * mix(.55, 1., smoothstep(0., 1.2, min(u.y, 13. - u.y)));
  }
  return c;
}
/** Piso e teto do ateliê: um feltro cinza-claro, de mesa de costura, com marcas de giz e, no caminho das portas, gasto. `worn`: como em rubber. */
vec3 sewingFelt(vec2 u, float worn, out float gloss) {
  vec3 c = vec3(.4, .375, .34) * (.82 + .2 * noise(u * 1.1) + .16 * fbm(u * vec2(.35, .5)));
  // Fiapos
  c *= 1. - .22 * smoothstep(.1, .02, abs(noise(u * vec2(.3, .9) + 30.) - .5));
  // O contorno de um molde, a giz, em traços
  float curve = abs(u.y + 92. + 26. * sin(u.x * .021) + 8. * sin(u.x * .067));
  c = mix(c, vec3(.72, .74, .78), .42 * worn * smoothstep(1.3, .5, curve) * step(.42, fract(u.x / 17.)) * noise(u * .8));
  float off = abs(u.y - 44.) + (fbm(u * vec2(.018, .05) + 21.) - .5) * 34.;
  float path = smoothstep(40., 16., off) * worn;
  c = mix(c, vec3(.27, .25, .225) * (.75 + .4 * noise(u * vec2(.06, .7) + 50.)), path * .55);
  gloss = .04;
  return c;
}
/** Paredes da academia: folhas de lixa d'água, de 23 cm, cinza-escuras, com uma faixa de fita isolante vermelha e branca que dá a volta na sala. */
vec3 sandpaper(vec2 u, out float gloss) {
  gloss = .1;
  float sheet_ = 23. * uCm, x = u.x + sheet_ * .5;
  float i = floor(x / sheet_);
  vec3 c = vec3(.2, .215, .235) * (.86 + .1 * hash(vec2(i, 3.))) * (.84 + .28 * fbm(u * .03 + i * 7.));
  // Os grãos
  c *= .74 + .52 * hash(floor(u * 1.7));
  c *= mix(.5, 1., smoothstep(.3, 1.3, min(mod(x, sheet_), sheet_ - mod(x, sheet_))));
  float red = abs(u.y - 44.) - 5.6, white_ = abs(u.y - 54.4) - 2.2;
  if (min(red, white_) < 0.) {
    gloss = .5;
    c = (red < 0. ? vec3(.56, .014, .022) : vec3(.74, .73, .7)) * (.9 + .14 * noise(u * vec2(.05, .9)));
  }
  return c;
}
/** De que lado da peça vizinha sai o encaixe, no encontro `i`. */
float knob(vec2 i, float seed) { return hash(i + seed) > .5 ? 1. : -1.; }
/**
 * Piso e teto da academia: um quebra-cabeça de verdade, montado, com peças de 3 cm. É o mesmo encaixe dos tatames de borracha das academias. `worn`:
 * como em rubber.
 */
vec3 jigsaw(vec2 u, float worn, out float gloss) {
  float size = 3. * uCm;
  vec2 g = u / size, cell = floor(g), f = fract(g);
  // A linha do corte: as quatro beiradas da peça, menos onde o encaixe entra ou sai
  float cut_ = 1e3, owner = 0.;
  vec2 mine = cell;
  for (int axis = 0; axis < 2; axis++) {
    vec2 a = axis == 0 ? f : f.yx;
    for (float side = 0.; side < 2.; side++) {
      vec2 joint = cell + (axis == 0 ? vec2(side, 0) : vec2(0, side));
      float way = knob(joint, axis == 0 ? 11. : 57.);
      vec2 k = vec2(a.x - side, a.y - .5);
      float round_ = length(k - vec2(way * .15, 0)) - .145;
      // O encaixe da vizinha que entra nesta
      if (round_ < 0. && (k.x > 0. ? 1. : -1.) == way) {
        vec2 step_ = axis == 0 ? vec2(side < .5 ? -1. : 1., 0) : vec2(0, side < .5 ? -1. : 1.);
        mine = cell + step_;
      }
      float edge_ = abs(k.y) > .075 ? abs(k.x) : 1e3;
      float neck = k.x * way > .02 ? abs(round_) : 1e3;
      cut_ = min(cut_, min(edge_, neck));
    }
  }
  float tone = hash(mine + 3.);
  vec3 c = tone > .9 ? vec3(.42, .018, .026) : vec3(.085, .09, .1) * (.8 + .5 * tone);
  c *= .88 + .2 * noise(u * .9);
  c *= mix(.35, 1., smoothstep(.008, .04, cut_));
  float off = abs(u.y - 44.) + (fbm(u * vec2(.018, .05) + 21.) - .5) * 34.;
  float path = smoothstep(40., 16., off) * worn;
  c = mix(c, vec3(.17, .165, .16) * (.65 + .6 * noise(u * vec2(.05, .6) + 150.)), path * .5);
  gloss = mix(.3, .1, path);
  return c;
}
/**
 * Paredes e teto do estande: bandejas de ovos, de 30 cm, que muita gente põe na parede para abafar o som. Só pintadas: as pontas e os
 * ninhos são luz e sombra, como se ela viesse de cima.
 */
vec3 eggTray(vec2 u, out float gloss) {
  gloss = .04;
  float size = 5. * uCm;
  vec2 g = u / size, f = fract(g) - .5;
  // Uma ponta em cada canto e um ninho redondo no meio
  float r = length(f), nest = smoothstep(.47, .2, r), peak = smoothstep(.34, .0, length(abs(f) - .5));
  vec3 c = vec3(.33, .345, .385) * (.84 + .24 * fbm(u * .09)) * (.93 + .14 * noise(u * 1.6));
  float slope_ = nest * smoothstep(.0, .3, r) * (-f.y / max(r, .01));
  vec2 k = abs(f) - .5;
  float rise = peak * smoothstep(0., .1, length(k)) * (sign(f.y) * k.y / max(length(k), .01)) * -1.;
  c *= 1. - .42 * nest + .42 * slope_ + .34 * peak - .42 * rise;
  // A emenda entre uma bandeja e outra
  vec2 seam = abs(mod(u + 15. * uCm, 30. * uCm) - 15. * uCm);
  return c * mix(.5, 1., smoothstep(.3, 1.6, min(15. * uCm - seam.x, 15. * uCm - seam.y)));
}
/** Piso do estande: uma folha de cortiça, de quadro de avisos, com furinhos de tachinha. `worn`: como em rubber. */
vec3 corkSheet(vec2 u, float worn, out float gloss) {
  gloss = .08;
  vec3 c = vec3(.5, .31, .155) * (.8 + .34 * fbm(u * .12));
  float grain_ = noise(u * .75), dark = noise(u * vec2(.5, .62) + 40.);
  c *= .84 + .3 * grain_;
  c = mix(c, vec3(.16, .08, .04), .75 * smoothstep(.72, .84, dark));
  c = mix(c, vec3(.7, .5, .29), .5 * smoothstep(.74, .86, noise(u * .42 + 90.)));
  vec2 cell = floor(u / 26.), at = (vec2(hash(cell + 2.), hash(cell + 8.)) * .7 + .15) * 26.;
  c *= mix(.25, 1., smoothstep(.5, 1.1, length(u - cell * 26. - at) + step(hash(cell + 5.), .45) * 9.));
  float path = smoothstep(42., 16., abs(u.y - 44.) + (fbm(u * vec2(.018, .05) + 21.) - .5) * 34.) * worn;
  return mix(c, vec3(.3, .22, .15) * (.7 + .5 * noise(u * vec2(.06, .6))), path * .5);
}
/** Onde começa o colmo `i`: cada um tem uma grossura, de uns 4 a 6 cm. */
float caneEdge(float i) { return (i * 5. + (hash(vec2(i, 3.)) - .5) * 1.1) * uCm; }
/**
 * Paredes da sala de cardio: colmos de bambu em pé, encostados, no tamanho real (pedido do dono): uns 5 cm de grossura, meio Red, e um nó a cada 25 a
 * 30 cm. Como a sala tem 22 cm de altura, cada um mostra um nó ou nenhum. Só pintados.
 */
vec3 bamboo(vec2 u, out float gloss) {
  float i = floor(u.x / (5. * uCm));
  i += u.x < caneEdge(i) ? -1. : u.x >= caneEdge(i + 1.) ? 1. : 0.;
  float from = caneEdge(i), wide = caneEdge(i + 1.) - from;
  float seed = hash(vec2(i, 11.)), other = hash(vec2(i, 29.));
  /** -1 e 1 nas beiradas do colmo, 0 no meio. */
  float f = (u.x - from) / wide * 2. - 1.;
  gloss = .3;

  // Bambu seco, do palha ao mel, com um ou outro ainda esverdeado
  vec3 c = mix(vec3(.6, .42, .15), vec3(.46, .27, .08), seed);
  c = mix(c, vec3(.36, .38, .12), .6 * smoothstep(.72, .95, other));
  // As fibras, compridas e em pé, e as manchas de quem secou ao sol
  c *= .86 + .16 * noise(vec2(u.x * .55 + seed * 70., u.y * .014)) + .1 * noise(vec2(u.x * 1.6 + seed * 40., u.y * .03));
  c *= .84 + .3 * fbm(u * vec2(.05, .016) + seed * 50.);
  c = mix(c, vec3(.27, .15, .05), .4 * smoothstep(.62, .82, fbm(u * vec2(.11, .05) + seed * 31.)));

  // O nó: um anel saliente, com um sulco escuro embaixo e a cera clara em volta. Curva um pouco, porque o colmo é roliço
  float apart = (25. + 5. * other) * uCm;
  float y = mod(u.y + seed * apart + f * f * 2.5, apart) - apart * .5;
  c = mix(c, vec3(.68, .57, .34), .5 * smoothstep(13., 3., abs(y + 7.)));
  c *= 1. + .22 * smoothstep(3.4, 0., abs(y - 2.6));
  c *= 1. - .62 * smoothstep(1.9, .5, abs(y + .9));
  c *= 1. - .3 * smoothstep(1.5, .4, abs(y - 6.2));

  // Roliço: o brilho à esquerda do meio, e a sombra funda onde um encosta no outro
  float round_ = sqrt(max(0., 1. - f * f));
  c *= mix(.1, 1., round_ * round_) * (1. - .2 * smoothstep(-.3, 1., f));
  c += vec3(.13, .11, .06) * smoothstep(.3, 0., abs(f + .3));
  return c;
}
/** Piso e teto da sala de cardio: um tapete de ioga azul-petróleo, com a textura em zigue-zague que não deixa escorregar. `worn`: como em rubber. */
vec3 yogaMat(vec2 u, float worn, out float gloss) {
  float zig = abs(fract(u.x / 9.) - .5) * 6.;
  float line_ = abs(fract((u.y + zig) / 4.4) - .5) * 2.;
  vec3 c = vec3(.026, .2, .25) * (.86 + .22 * fbm(u * .05)) * mix(.68, 1.1, smoothstep(.2, .7, line_)) * (.93 + .14 * noise(u * 2.));
  float path = smoothstep(42., 16., abs(u.y - 44.) + (fbm(u * vec2(.018, .05) + 21.) - .5) * 34.) * worn;
  gloss = mix(.14, .06, path);
  return mix(c, vec3(.13, .25, .27) * (.75 + .45 * noise(u * vec2(.05, .6) + 150.)), path * .45);
}
/**
 * Paredes e teto da sala de circuito: papel de parede de tijolos à vista, a partir de uma foto do dono, no tamanho real (pedido dele): 19 x 9 cm, com
 * 1,5 cm de massa. Um tijolo tem quase a altura de um Red. Só pintados, e fechados, para os Reds, de vermelho vivo, continuarem em destaque.
 */
vec3 bricks(vec2 u, out float gloss) {
  gloss = .05;
  float joint = 1.5 * uCm;
  vec2 size = vec2(19., 9.) * uCm + joint;
  float row = floor(u.y / size.y);
  // Fiada sim, fiada não, desencontrada pela metade, com uma folguinha de quem assentou à mão
  vec2 cell = vec2(u.x / size.x + mod(row, 2.) * .5 + (hash(vec2(row, 5.)) - .5) * .1, u.y / size.y);
  vec2 i = floor(cell), f = (fract(cell) - .5) * size;
  float seed = hash(i + 11.), other = hash(i + 47.);
  // Quinas arredondadas e comidas
  vec2 d = abs(f) - (size - joint) * .5 + 2.5;
  float edge_ = length(max(d, 0.)) + min(max(d.x, d.y), 0.) - 2.5 + 2.6 * (fbm(u * .11) - .5) + 1.1 * (noise(u * .6) - .5);
  float clay = 1. - smoothstep(-.5, .5, edge_);

  // Do laranja ao vermelho queimado, com manchas do forno
  vec3 c = mix(vec3(.47, .135, .036), vec3(.38, .088, .026), seed) * (.9 + .18 * other);
  c *= .78 + .44 * fbm(u * .035 + seed * 30.);
  // As estrias em pé, da fôrma por onde o barro passou: largas e finas
  c *= .86 + .17 * noise(vec2(u.x * .32 + seed * 50., u.y * .012)) + .11 * noise(vec2(u.x * 1.3 + seed * 90., u.y * .03));
  // Grãos e furinhos do barro
  c *= .93 + .14 * noise(u * 1.1);
  c *= 1. - .5 * smoothstep(.8, .9, noise(u * .42 + 60.));
  // Cal escorrida, aqui e ali
  c = mix(c, vec3(.5, .36, .27), .45 * smoothstep(.56, .8, fbm(u * vec2(.06, .03) + 90.)));
  // A beirada: clara em cima, onde a luz bate, e escura embaixo
  float rim = smoothstep(-5., -.5, edge_);
  c *= 1. + rim * (f.y > 0. ? .16 : -.24) * smoothstep(.3, .46, abs(f.y) / size.y);

  // A massa: áspera, mais funda que o tijolo, que faz sombra nela
  vec3 mortar = vec3(.34, .32, .285) * (.66 + .5 * fbm(u * .16)) * (.82 + .3 * noise(u * .9));
  mortar *= mix(.42, 1., smoothstep(0., f.y < 0. ? 4.5 : 2., edge_));
  return mix(mortar, c, clay);
}
vec3 brickWall(vec2 u) { float gloss; return bricks(u, gloss); }
/** Piso da sala de circuito: tapete de borracha de carro, preto, com frisos de 8 mm em quadros alternados, gasto no caminho entre as portas. */
vec3 carMat(vec2 u, out float gloss) {
  float panel = 6. * uCm;
  vec2 i = floor(u / panel), f = fract(u / panel);
  float across = mod(i.x + i.y, 2.) < .5 ? u.x : u.y;
  float rib = abs(fract(across / (.8 * uCm)) - .5) * 2.;
  vec3 c = vec3(.036, .038, .043) * (.85 + .3 * fbm(u * .05)) * mix(.5, 1.45, smoothstep(.25, .6, rib));
  vec2 rim = min(f, 1. - f) * panel;
  c = mix(vec3(.058, .06, .066), c, smoothstep(1.6, 2.6, min(rim.x, rim.y)));
  c *= mix(.45, 1., smoothstep(0., .8, min(rim.x, rim.y)));
  c *= .9 + .2 * hash(floor(u * 1.4));
  float path = smoothstep(42., 16., abs(u.y - 44.) + (fbm(u * vec2(.018, .05) + 21.) - .5) * 34.);
  gloss = mix(.2, .06, path);
  return mix(c, vec3(.17, .16, .15) * (.55 + .7 * noise(u * vec2(.05, .6) + 150.)), path * .55);
}
vec3 bambooWall(vec2 u) { float gloss; return bamboo(u, gloss); }
vec3 eggWall(vec2 u) { float gloss; return eggTray(u, gloss); }
vec3 gritWall(vec2 u) { float gloss; return sandpaper(u, gloss); }
vec3 denimWall(vec2 u) { float gloss; return denim(u, true, gloss); }
vec3 plateWall(vec2 u) { float gloss; return treadPlate(u, 0., gloss); }
vec3 radarWall(vec3 p, vec2 u) { float gloss; return mousePad(p, vec3(0, 0, 1.), u, 0., gloss); }
/** O que cobre a parede do fundo de cada ambiente. */
vec3 backWall(vec2 u) { return room == 0 ? notebook(u) : room == 2 ? motherboard(u) : room == 4 ? tiles(u) : room == 5 ? metro(u) : room == 7 ? pegboard(u) : room == 8 ? cardiogram(u) : room == 9 ? solar(u) : room == 10 ? radarWall(vec3(u, BACK), u) : room == 11 ? plateWall(u) : room == 12 ? denimWall(u) : room == 13 ? gritWall(u) : room == 14 ? eggWall(u) : room == 15 ? bambooWall(u) : room == 16 ? brickWall(u) : cardboard(u); }
/**
 * Teto, só pintado (pedido do dono): nas salas de energia e de água, no ambiente clínico, no laboratório, na sala de localização, na fábrica de armas, no ateliê, na academia e na sala de cardio, igual ao piso, sem o caminho gasto; na cozinha
 * e na sala de circuito, igual às paredes, com as fileiras a partir da quina do fundo. `u`: x e z.
 */
bool paintedCeiling() { return room == 2 || room == 4 || room == 5 || room == 8 || room == 9 || room == 10 || room == 11 || room == 12 || room == 13 || room == 14 || room == 15 || room == 16; }
vec3 ceilingColor(vec2 u, out float gloss) {
  if (room == 2) return rubber(u, 0., gloss);
  if (room == 4) return blueTiles(u, 0., gloss);
  if (room == 8) return vinyl(u, 0., gloss);
  if (room == 9) return cuttingMat(u, 0., gloss);
  if (room == 10) return mousePad(vec3(u.x, H, u.y), vec3(0, 1., 0), u, 0., gloss);
  if (room == 11) return treadPlate(u, 0., gloss);
  if (room == 12) return sewingFelt(u, 0., gloss);
  if (room == 13) return jigsaw(u, 0., gloss);
  if (room == 16) return bricks(vec2(u.x, u.y - BACK), gloss);
  if (room == 14) return eggTray(u, gloss);
  if (room == 15) return yogaMat(u, 0., gloss);
  gloss = .75;
  return metro(vec2(u.x, u.y - BACK));
}
/** Pedrinhas soltas, uma por casa. `size`: tamanho delas; `tone`: cor média. */
vec3 pebbles(vec2 u, float size, vec3 tone) {
  vec2 cell = floor(u / size);
  float near = 9., seed = 0.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 k = cell + vec2(x, y);
    float d = length(u / size - k - .5 - (vec2(hash(k), hash(k + 7.)) - .5) * .7);
    if (d < near) { near = d; seed = hash(k + 3.); }
  }
  return tone * mix(.55, 1.45, seed) * mix(1.15, .3, smoothstep(.2, .75, near));
}
/** Plástico transparente visto de frente: some no meio e clareia na beirada, com um risco de luz. `v`: de -1 a 1. */
vec3 throughPlastic(vec3 inside, float v) {
  vec3 c = mix(inside, vec3(.5, .6, .63), smoothstep(.86, .99, abs(v)) * .55);
  return c + vec3(.2, .23, .24) * smoothstep(.07, .02, abs(v + .62));
}
/** As camadas do filtro, na ordem de verdade: em cima as pedrinhas, embaixo o algodão. */
vec3 filterColor(vec3 q, float r) {
  // Ao longo da curva, para as pedras não esticarem nas beiradas
  float v = clamp(q.x / r, -1., 1.), wave = 2.2 * (noise(vec2(q.x * .12, 4.)) - .5);
  vec2 u = vec2(asin(v) * r, q.y);
  float y = q.y + wave;
  vec3 c = y < COTTON_TOP ? vec3(.7, .7, .68) * (.75 + .35 * fbm(u * .25))
    : y < COAL_TOP ? pebbles(u, 3.4, vec3(.05, .05, .055))
    : y < SAND_TOP ? vec3(.62, .43, .22) * (.75 + .5 * noise(u * 1.3))
    : y < GRAVEL_TOP ? pebbles(u, 8.5, vec3(.42, .36, .3))
    // Em cima, a água ainda turva
    : q.y < FILTER_WATER ? mix(vec3(.36, .27, .1), vec3(.42, .38, .2), smoothstep(GRAVEL_TOP, FILTER_WATER, y))
    : tiles(vec2(q.x, q.y)) * .85;
  if (q.y > FILTER_WATER - 1.2 && q.y < FILTER_WATER + .8) c = vec3(.6, .66, .6);
  return throughPlastic(c, v);
}
/** Plástico transparente cheio de água: o fundo aparece, um pouco azulado, entre as quinas claras. */
vec3 penColor(vec3 p, vec3 n, out float gloss) {
  gloss = .9;
  // Na sala de água, um tubo sobe da garrafa: em pé, a conta é a do tubo do teto, virada
  // E outro desce até o banheiro
  bool riser = room == 4 && p.y < H - uWater[2] - uWater[1] - .5;
  float fromToilet = atToilet(p.x) - uToilet[6], up = abs(fromToilet) < 7. ? fromToilet : inModule(p.x) - uStation[23];
  bool main = !riser && p.z < BACK + uWater[3] + uWater[0] + 1.5 && p.y < H - uWater[2] + uWater[0] + 1.5;
  float unused;
  vec3 behind = main || riser ? backWall(p.xy) : paintedCeiling() ? ceilingColor(p.xz, unused) * .8 : board(p.xz) * .8;
  // Do meio do tubo até a beirada, de -1 a 1, como visto da frente
  float v = main ? (p.y - H + uWater[2]) / uWater[0] : riser ? up / uWater[0] : fromSprinkler(p.x) / uWater[0];
  float core = smoothstep(.72, .6, abs(v));
  vec3 c = mix(behind * .75 + .1, behind * vec3(.2, .62, .9) + vec3(.01, .15, .3), core);
  // A parede do tubo onde a água começa, e o risco de luz comprido das faces
  c *= 1. - .35 * smoothstep(.12, .0, abs(abs(v) - .68));
  c += vec3(.5, .56, .6) * smoothstep(.09, .02, abs(v - (main ? .4 : -.4)));
  // Bolhas de ar presas, de tamanhos diferentes
  float along = main ? p.x : riser ? p.y : p.z;
  float cell = floor(along / 23.), seed = hash(vec2(cell, main ? 3. : 8.));
  float bubble = length(vec2(along - (cell + .2 + seed * .6) * 23., (v - .25) * uWater[0])) - .5 - seed * .6;
  return mix(c, vec3(.8, .9, .95), smoothstep(.3, -.1, bubble) * step(.35, seed) * .8);
}
/** Tubo de reposição: o mesmo plástico, sem água dentro. */
vec3 dryPen(vec3 p, out float gloss) {
  gloss = .9;
  float v = 0.;
  vec2 behind = p.zy;
  for (int i = 0; i < 19; i++) if (uParts[i].w > 4.5) {
    vec3 q = fromPart(p, uParts[i]);
    if (length(q.xz) > uWater[0] * 1.3) continue;
    v = q.x / uWater[0];
    if (uParts[i].w > 5.5) behind = p.xy;
  }
  vec3 c = backWall(behind) * vec3(.3, .5, .62) + vec3(.02, .07, .12);
  c *= 1. - .5 * smoothstep(.14, .0, abs(abs(v) - .7));
  return c + vec3(.4, .45, .5) * smoothstep(.16, .03, abs(v + .3));
}
/**
 * Sala de vidro, sem mais nada. Atrás dela aparece a parede da casa, já pintada aqui: transparência de verdade
 * custaria caro em um computador antigo. A cor quase não depende de lâmpada (`glow`), porque não há nenhuma.
 */
vec3 clearGlass(vec3 p, vec3 n, out float gloss, out vec3 glow) {
  gloss = .5;
  vec3 c;
  // Distância até a quina mais próxima, onde duas placas se encontram
  float corner;
  if (abs(n.z) > .5) {
    // A parede da casa (#7d9d92, em House3D.ts), esverdeada pelo vidro e mais clara em cima
    c = vec3(.19, .36, .32) * mix(.82, 1.12, p.y / H);
    float along = mod(p.x + p.y * .7 + W, 396.);
    c += .075 * smoothstep(120., 126., along) * smoothstep(196., 180., along) + .05 * smoothstep(214., 217., along) * smoothstep(232., 229., along);
    corner = min(W - abs(p.x), min(p.y, H - p.y));
  } else if (abs(n.y) > .5) {
    c = n.y > 0. ? vec3(.2, .37, .36) : vec3(.13, .27, .27);
    corner = min(p.z - BACK, W - abs(p.x));
  } else {
    c = vec3(.15, .31, .305);
    corner = min(p.z - BACK, min(p.y, H - p.y));
  }
  if (abs(n.z) < .5) c *= mix(.72, 1.1, smoothstep(BACK, FRONT + uAisle, p.z));
  // A quina é polida: um fio claro, com uma sombra ao lado
  c *= 1. - .3 * smoothstep(9., 2.5, corner);
  c = mix(c, vec3(.5, .8, .78), smoothstep(2.6, 1.2, corner) * .75);
  glow = c * .72;
  return c * .3;
}
/** Cores das roupas do armário. */
vec3 clothTint(float i) {
  return i < 1. ? vec3(.62, .07, .07) : i < 2. ? vec3(.86, .6, .1) : i < 3. ? vec3(.07, .4, .4) : i < 4. ? vec3(.78, .75, .68)
    : i < 5. ? vec3(.1, .2, .5) : i < 6. ? vec3(.72, .28, .38) : vec3(.2, .42, .16);
}
vec3 garmentColor(vec3 g, float i) {
  float weave = .94 + .08 * noise(g.xy * 2.2);
  if (i == 0.) {
    // Camisa xadrez, com os botões
    vec2 k = abs(fract(vec2(g.x, g.y) / 5.2) - .5);
    vec3 c = mix(vec3(.6, .06, .05), vec3(.1, .02, .03), .42 * step(.27, k.x) + .42 * step(.27, k.y));
    if (abs(g.x) < 1.3) c = vec3(.5, .05, .045);
    if (length(vec2(g.x, (fract(g.y / 5.) - .5) * 5.)) < .7) c = vec3(.85, .82, .75);
    return c * weave;
  }
  if (i == 1.) {
    // Vestido de bolinhas
    vec2 u = vec2(g.x + 2.5 * mod(floor(g.y / 4.4), 2.), g.y), k = fract(u / vec2(5., 4.4)) - .5;
    return mix(vec3(.88, .62, .1), vec3(.92, .9, .84), smoothstep(1.15, .85, length(k * vec2(5., 4.4)))) * weave;
  }
  // Camiseta listrada
  if (i == 2.) return mix(vec3(.84, .84, .8), vec3(.06, .16, .42), step(.5, fract(g.y / 5.))) * weave;
  if (i == 3.) {
    // Jeans, com a costura do lado
    vec3 c = vec3(.09, .2, .42) * (.8 + .35 * noise(g.xy * vec2(1.8, .3)));
    if (g.y < 2.6) c *= .75;
    return abs(abs(g.x) - 7.) < .3 ? vec3(.7, .42, .12) : c;
  }
  // Moletom verde, com o bolso e o punho
  vec3 c = vec3(.08, .42, .36);
  if (abs(g.x) < 6. && g.y > 15. && g.y < 23.) c *= .78;
  if (g.y > 25.) c *= .7;
  return c * weave;
}
/** Caixa achatada: impressa por fora, papelão claro por dentro e na grossura. */
vec3 cartonColor(vec3 q, vec3 n, out float gloss) {
  gloss = .25;
  float side = abs(q.x) - uCloset.x, top = q.y - uCloset.y;
  vec2 u = vec2(-1.);
  if (side > -.5 && abs(n.x) > .6) u = vec2((q.x < 0. ? .0 : 3.) + (q.x < 0. ? q.z / uCloset.z : 1. - q.z / uCloset.z), q.y / uCloset.y);
  if (top > -.5 && n.y > .6) u = vec2(1. + 1. - q.z / uCloset.z, q.x / (2. * uCloset.x) + .5);
  // A pintura já traz a luz fria do quarto: aqui ela é desfeita
  if (u.x >= 0.) return pow(textureLod(uBoxes, vec2(clamp(fract(u.x), .02, .98) + floor(u.x), clamp(u.y, .01, .99)) * vec2(.25, 1.), 1.).rgb / vec3(.7, .73, .88), vec3(2.2));
  gloss = .05;
  vec3 c = vec3(.5, .46, .4) * (.86 + .22 * fbm(q.xy * .12 + q.z * .1));
  // Na grossura aparecem as duas camadas da caixa achatada
  if (n.z > .7 && q.z > uCloset.z - 1.5) c = vec3(.42, .34, .26) * (.8 + .3 * noise(q.xy * .8));
  return c;
}
/**
 * Caixas de fósforo da bancada: todas de 5 x 3,5 x 1,5 cm, também nos degraus. Rótulo em cima, nome
 * na frente (na camada do meio, atrás dos canos, a lixa) e a gaveta nas pontas. `b`: a partir do meio do balcão, no chão.
 */
vec3 matchbox(vec3 b, vec3 n) {
  float high = uKitchen[15];
  bool step_ = b.y > high + .4;
  vec3 size = MATCHBOX_SIZE;
  vec3 from = vec3(-.5 * size.x, step_ ? high : 0., -size.z);
  // Um passo para dentro, senão a face de cima cairia na camada seguinte
  vec3 at = (b - n * 1.5 - from) / size, cell = floor(at);
  vec3 f = clamp((b - from) / size - cell, 0., 1.);
  // Na folha, a partir do alto: o rótulo, a lixa e a gaveta (MATCHBOX_SHEET, em bake-rooms.mjs)
  vec2 u; float top, tall;
  if (n.y > .5) { u = vec2(f.x, f.z); top = 0.; tall = 336.; }
  else if (abs(n.z) > .5) { u = vec2(f.x, 1. - f.y); top = 336.; tall = 144.; }
  else { u = vec2(f.z, 1. - f.y); top = 480.; tall = 144.; }
  u = clamp(u, .015, .985);
  vec3 c = pow(texture(uMatchbox, vec2(u.x, 1. - (top + u.y * tall) / 624.)).rgb, vec3(2.2));
  // O vão escuro entre uma caixa e outra, e o papel desbotado do uso
  vec2 edge = min(u, 1. - u) * (n.y > .5 ? size.xz : abs(n.z) > .5 ? size.xy : size.zy);
  return c * mix(.3, 1., smoothstep(.1, .9, min(edge.x, edge.y))) * (.82 + .3 * fbm(b.xz * .09 + b.y * .13));
}
/** Cores dos móveis do depósito. `p`: x a partir do meio do módulo. */
vec3 storageColor(float id, vec3 p, vec3 n, inout float gloss, inout float mirror) {
  if (id == DRAWER) {
    gloss = .2;
    vec3 q = p - DRAWERS_AT, size = DRAWERS_SIZE, one = vec3(size.x * 2. / 3., size.y / ROWS, size.z);
    // Dentro do vão da gaveta que os Reds abrem
    if (n.z > .5 && q.z < size.z - 2.) return vec3(.1, .07, .04);
    // A gaveta aberta, para fora da caixa: papelão claro
    if (q.z > size.z + .5) return vec3(.6, .46, .29) * (n.z > .5 ? 1. : .8) * (.88 + .2 * fbm(p.xy * .15 + p.z * .1));
    // Um passo para dentro, senão a face de cima cairia na camada seguinte
    vec3 at = (q - n * 1.5 + vec3(size.x, 0, 0)) / one, f = clamp((q + vec3(size.x, 0, 0)) / one - floor(at), 0., 1.);
    // As partes da folha são as de matchbox. Aqui a ponta olha para o vidro, e o comprimento vai para o fundo
    vec2 u; float top, tall; vec2 face;
    if (n.y > .5) { u = vec2(f.z, f.x); top = 0.; tall = 336.; face = one.zx; }
    else if (abs(n.z) > .5) { u = vec2(f.x, 1. - f.y); top = 480.; tall = 144.; face = one.xy; }
    else { u = vec2(f.z, 1. - f.y); top = 336.; tall = 144.; face = one.zy; }
    u = clamp(u, .015, .985);
    vec3 c = pow(texture(uMatchbox, vec2(u.x, 1. - (top + u.y * tall) / 624.)).rgb, vec3(2.2));
    vec2 edge = min(u, 1. - u) * face;
    // Cada caixa desbotou de um jeito
    return c * mix(.3, 1., smoothstep(.1, .9, min(edge.x, edge.y))) * (.8 + .22 * hash(floor(at.xy) + 3.) + .12 * fbm(p.xy * .12));
  }
  if (id == TIN) {
    vec3 q = p - TINS_AT, size = TIN_SIZE;
    float side = q.x < 0. ? -1. : 1.;
    q.x -= side * (size.x + uStorage[9] * .5);
    vec3 l = tinLid(q, 0.);
    // Pintada só por fora da tampa; o resto é folha de flandres
    if ((side < 0. || uShut > .5) && l.z > uStorage[8] * .5 - 1. && abs(l.x) < size.x && abs(l.y) < size.y * .5) {
      gloss = .7; mirror = .04;
      vec3 c = pow(texture(uTin, vec2((l.x / size.x * .5 + .5 + step(0., side)) * .5, l.y / size.y + .5)).rgb, vec3(2.2));
      // As quinas gastas até o metal
      float edge = min(size.x - abs(l.x), size.y * .5 - abs(l.y));
      return mix(c, vec3(.42, .41, .39), .8 * smoothstep(2.2, .6, edge + 2.6 * (noise(l.xy * .3) - .35)));
    }
    gloss = .85; mirror = .12;
    return vec3(.42, .42, .41) * (.86 + .24 * noise(vec2(p.x * .2, p.y * .9)));
  }
  if (id == PILLS) {
    gloss = .8;
    vec3 q = p - PILLS_AT, size = PILLS_SIZE;
    float row = clamp(floor(q.y / size.y), 0., 2.), one = size.x * 2. / 7., col = clamp(floor((q.x + size.x) / one), 0., 6.);
    vec3 tone = row < 1. ? vec3(.03, .2, .55) : row < 2. ? vec3(.04, .4, .16) : vec3(.75, .24, .03);
    vec2 f = vec2(q.x + size.x - (col + .5) * one, q.y - (row + .5) * size.y);
    // A tampinha aberta, da cor da fileira em que ela está presa: a ponta sobe até a altura da de cima
    if (q.z > size.z + 1.8) {
      row = clamp(floor((q.y - (q.z - size.z) * tan(.35)) / size.y), 0., 2.);
      tone = row < 1. ? vec3(.03, .2, .55) : row < 2. ? vec3(.04, .4, .16) : vec3(.75, .24, .03);
      return tone * 1.25;
    }
    if (n.z > .5 && q.z < size.z - 3.) return tone * .45;
    if (n.z > .5) {
      // O corte em volta de cada tampinha, e a letra do dia em relevo branco
      vec2 off = abs(f) - vec2(one * .5 - 1.1, size.y * .5 - 2.2);
      tone *= 1. - .6 * smoothstep(.7, .2, abs(max(off.x, off.y)));
      vec2 u = f / 13. + .5;
      if (u == clamp(u, 0., 1.)) tone = mix(tone, vec3(.85), textureLod(uDays, vec2((col + u.x) / 7., u.y), .5).a);
    }
    return tone * (.92 + .12 * noise(q.xy * .2));
  }
  // Blocos de montar: o tampo é uma placa clara, e cada camada dos pés tem a sua cor
  gloss = .85;
  vec3 q = p - DESK_AT;
  vec2 sheet = rot(uStorage[20]) * (p.xz - PAPER_AT), off = abs(sheet) - PAPER_HALF;
  if (p.y > PAPER_TOP - .6 && max(off.x, off.y) < .3) {
    // Um pedaço de folha de caderno, com as pautas e umas linhas já escritas
    gloss = .05;
    vec3 tone = vec3(.86, .85, .8);
    float row = abs(fract(sheet.y / 2.6) - .5) * 2.6;
    tone = mix(tone, vec3(.45, .6, .8), smoothstep(.22, .08, abs(row - 1.2)) * .6);
    float ink = step(.32, noise(vec2(sheet.x * 1.7, floor(sheet.y / 2.6) * 9.))) * step(abs(sheet.x), PAPER_HALF.x - 1.6);
    return mix(tone, vec3(.05, .08, .3), smoothstep(.45, .2, abs(row - .3)) * ink * .8);
  }
  if (q.y > 4. * BLOCK) return room == 8 ? vec3(.8, .8, .78) : vec3(.62, .6, .55);
  float layer = clamp(floor(q.y / BLOCK), 0., 3.);
  vec3 tone = layer < 1. ? vec3(.02, .13, .5) : layer < 2. ? vec3(.8, .5, .02) : layer < 3. ? vec3(.62, .03, .02) : vec3(.03, .36, .1);
  // No ambiente clínico, brancos, com poucos vermelhos (pedido do dono). De frente, cada bloco tem 4 pinos de largura
  float shift = mod(layer, 2.) * 2. * STUD, block = floor((q.x + shift) / (4. * STUD));
  if (room == 8) {
    bool red = layer < 1. ? block > .5 : layer < 2. ? q.x < 0. : layer > 2.5 && block == 0.;
    // A frente fica à sombra: sem clarear, o branco pareceria cinza
    tone = (red ? vec3(.68, .02, .025) : vec3(.86, .86, .84)) * (n.z > .5 ? 1.7 : 1.1);
  }
  // O risco entre as camadas e, de lado, entre um bloco e outro, desencontrados
  float seam = min(q.y - layer * BLOCK, (layer + 1.) * BLOCK - q.y);
  if (abs(n.x) > .5) seam = min(seam, abs(q.z - (mod(layer, 2.) < 1. ? 1. : -1.) * STUD));
  if (room == 8 && abs(n.z) > .5) seam = min(seam, min(q.x + shift - block * 4. * STUD, (block + 1.) * 4. * STUD - q.x - shift));
  return tone * mix(.35, 1., smoothstep(.1, .7, seam));
}
/** Uma parte da folha de paint-clinic.js. `at`: canto de cima e tamanho, em pixels; `u`: de 0 a 1, a partir do canto de baixo. */
vec3 clinicPrint(vec4 at, vec2 u) {
  u = clamp(u, .01, .99);
  vec2 sheet = vec2(textureSize(uClinicPrints, 0));
  return pow(textureLod(uClinicPrints, vec2(at.x + u.x * at.z, sheet.y - at.y - (1. - u.y) * at.w) / sheet, .6).rgb, vec3(2.2));
}
vec3 clinicColor(float id, vec3 p, vec3 n, inout float gloss, inout float mirror, inout vec3 glow) {
  gloss = .1;
  // Trama de algodão, com os fios à mostra
  if (id == GAUZE) return vec3(.78, .79, .77) * (.86 + .1 * sin(p.x * 2.6) * sin(p.z * 2.6)) * (abs(n.y) < .5 ? .82 + .16 * sin(p.y * 4.) : 1.);
  if (id == TAPE) return vec3(.76, .73, .66) * (.92 + .1 * noise(vec2(p.x + p.z, p.y) * 1.5)) * (.96 + .05 * sin(p.y * 5.));
  if (id == GURNEY) { gloss = .2; return vec3(.66, .43, .22) * (.84 + .26 * noise(p.xz * vec2(.09, 1.2) + p.y * 1.1)); }
  if (id == JAR) {
    int i = abs(p.x - JAR_OF(0).x) < abs(p.x - JAR_OF(1).x) ? 0 : 1;
    vec4 one = JAR_OF(i);
    vec3 q = p - vec3(one.x, 0, one.y);
    float around = atan(q.x, q.z), high = q.y / one.w;
    // Os rótulos, um pouco virados para fora: quem trabalha fica entre os dois
    vec2 u = i == 0 ? vec2((around + .12) / 2.4 + .5, (high - .15) / .62) : vec2((around - .2) / 2.4 + .5, (high - .1) / .52);
    if (u == clamp(u, 0., 1.)) { gloss = .3; return clinicPrint(vec4(i == 0 ? 320 : 640, 0, 300, 300), u); }
    gloss = .6;
    float lid = i == 0 ? .8 : .845;
    vec3 white = vec3(.82, .82, .81);
    if (high > lid - .03 || i == 0) {
      // As ranhuras da tampa
      if (high > lid + .01 && abs(n.y) < .5) white *= .82 + .2 * cos(around * 36.);
      return white * (1. - .4 * smoothstep(.9, .2, abs(q.y - one.w * lid)));
    }
    // Vidro âmbar: escuro onde há remédio, mais claro no alto e nas beiradas, por onde a luz passa
    gloss = 1.; mirror = .07;
    float edge_ = 1. - abs(n.z);
    vec3 amber = mix(vec3(.075, .016, .004), vec3(.3, .075, .012), smoothstep(.62, .7, high) * .7 + .4 * edge_ * edge_);
    return amber + vec3(.5, .3, .18) * smoothstep(.1, .02, abs(around + .75)) * step(.08, high) * step(high, .7);
  }
  if (id == BLISTER) {
    gloss = .75;
    for (int i = 0; i < 3; i++) {
      vec3 k = fromBlister(p, i);
      vec2 u = k.xy / blisterHalf(i) * .5 + .5;
      if (abs(u.x - .5) > .54 || abs(u.y - .5) > .54) continue;
      return clinicPrint(i == 0 ? vec4(180, 360, 480, 208) : i == 1 ? vec4(0, 360, 160, 420) : vec4(680, 360, 240, 211.2), u) * 1.15;
    }
    return vec3(.4);
  }
  if (id == SKELETON) {
    vec3 q = fromSkeleton(p), skull = q - SKULL, ribs = q - RIBS;
    gloss = .35;
    // Resina cor de marfim
    vec3 c = vec3(.76, .68, .5) * (.92 + .12 * noise(q.xy * 1.7 + q.z)), dark = vec3(.045, .032, .025);
    if (skull.y > -7. && length(skull.xz) < 7.) {
      vec2 e = vec2(abs(skull.x) - 2.3, skull.y + .7);
      if (skull.z > 1.) {
        c = mix(c, dark, smoothstep(1.12, .9, length(e / vec2(1.6, 1.8))));
        c = mix(c, dark, step(abs(skull.x), .25 * (-1.9 - skull.y) + .1) * step(-4.1, skull.y) * step(skull.y, -2.3));
        // Os dentes
        if (abs(skull.y + 5.) < .75 && abs(skull.x) < 2.3) c = mix(vec3(.86, .84, .76), dark, max(step(abs(skull.y + 5.), .14), step(.8, fract(skull.x * 1.1 + .4))));
      }
      return c;
    }
    if (length(ribs / vec3(4.1, 5.4, 3.1)) < 1.1 && abs(ribs.y) < 5.) {
      // As costelas descem para os lados, e o esterno as une na frente
      float rib = fract((ribs.y + abs(ribs.x) * .32) * .58);
      float gap = smoothstep(.5, .6, rib) * smoothstep(1., .9, rib);
      if (ribs.z > 0.) gap *= smoothstep(.55, .85, abs(ribs.x));
      return mix(c, dark, gap * .93);
    }
    return c;
  }
  if (id == SMARTWATCH) {
    vec3 q = p - SMARTWATCH_AT, size = SMARTWATCH_SIZE;
    // A pulseira de tecido
    if (q.z < 3.4 && abs(q.x) < size.x * .74 && abs(q.y) > size.y - 1.) return vec3(.035, .04, .05) * (.8 + .5 * noise(q.xy * vec2(1.2, 2.4)));
    vec2 u = q.xy / (size.xy - 2.6), corner = max(abs(q.xy) - size.xy + 9., 0.);
    gloss = .9;
    if (n.z > .6 && q.z > size.z - 1. && length(corner) < 7.) {
      // A tela é acesa: brilha por conta própria
      glow = clinicPrint(vec4(0, 0, 300, 350), u * .47 + .5) * .75;
      return vec3(.01);
    }
    mirror = .08;
    return vec3(.5, .49, .47);
  }
  if (id == DRIP) {
    vec3 q = p - DRIP_AT;
    gloss = .85;
    float bags = length(vec2(abs(q.x) - DRIP_ARM, q.z - 2.));
    if (q.y < 11.5 && length(q.xz) < 9.6) return vec3(.02, .16, .55) * (abs(n.y) < .5 ? .8 + .3 * cos(atan(q.x, q.z) * 26.) : 1.);
    if (bags < 5. && q.y > DRIP_TOP - 46.) {
      float level = q.y - DRIP_TOP + 26.;
      vec3 c = level > 0. ? vec3(.66, .74, .76) : q.x < 0. ? vec3(.5, .66, .7) : vec3(.56, .01, .025);
      return c + vec3(.28) * smoothstep(.8, .2, abs(abs(q.x) - DRIP_ARM + 1.6));
    }
    return vec3(.68, .76, .78);
  }
  if (id == TORCH) {
    vec3 q = fromTorch(p);
    float r = length(q.xz);
    if (q.y < 4.4 && r < TORCH_RADIUS - 1.6) {
      glow = mix(vec3(2.6, 2.6, 2.4), vec3(.75, .8, .85), smoothstep(2., TORCH_RADIUS - 2., r));
      return vec3(.1);
    }
    gloss = .85; mirror = .1;
    vec3 c = vec3(.36, .37, .39);
    // O recartilhado do cabo: riscos cruzados
    if (q.y > 36. && r < TORCH_RADIUS * .74) {
      float a = atan(q.x, q.z) * TORCH_RADIUS * .7;
      c *= .74 + .3 * step(.5, fract((a + q.y) * .32)) * step(.5, fract((a - q.y) * .32)) + .14 * noise(q.xy);
    }
    return c;
  }
  if (id == CAPSULE) {
    gloss = .85;
    vec3 a = fromCapsule(p, 0), b = fromCapsule(p, 1);
    return (length(a) < length(b) ? a.x : b.x) < 0. ? vec3(.7, .03, .03) : vec3(.84, .83, .78);
  }
  return vec3(.5);
}
/** Uma parte da folha de paint-lab.js, como em clinicPrint. */
vec3 labPrint(vec4 at, vec2 u) {
  u = clamp(u, .01, .99);
  vec2 sheet = vec2(textureSize(uLabPrints, 0));
  return pow(textureLod(uLabPrints, vec2(at.x + u.x * at.z, sheet.y - at.y - (1. - u.y) * at.w) / sheet, .6).rgb, vec3(2.2));
}
/** Os raios dentro de um disco aceso: dez, tremidos, a partir de um ponto de luz no meio. `u`: -1 a 1. `seed`: cada disco tem os seus. */
vec3 plasma(vec2 u, float seed) {
  float r = length(u), a = atan(u.x, u.y) + seed;
  float wobble = (noise(vec2(r * 7. + seed * 9., a * 1.6)) - .5) * .5;
  float ray = abs(fract((a + wobble) / 6.2832 * 10.) - .5) / 10. * 6.2832 * max(r, .12);
  float line_ = smoothstep(.055, .0, ray) * smoothstep(1., .55, r);
  float web = smoothstep(.06, .0, abs(noise(u * 9. + seed * 5.) - .5)) * smoothstep(1., .4, r) * .35;
  return vec3(.3, .008, .01) * (1.2 - r * .7) + vec3(1.9, .12, .09) * (line_ + web) + vec3(2.6, 1.5, 1.3) * smoothstep(.24, .06, r) + vec3(1.2, .07, .05) * smoothstep(.6, .1, r);
}
vec3 labColor(float id, vec3 p, vec3 n, inout float gloss, inout float mirror, inout vec3 glow) {
  if (id == RAY) {
    vec3 q = fromRay(p);
    float r = length(q.xz), R = RAY_RADIUS;
    gloss = .85; mirror = .14;
    // Desligado: a lente é só um vidro escuro
    if (q.y < 5. && r < R - 3.9) return vec3(.05, .006, .008);
    // Os frisos vermelhos, em volta dos discos e da tampa de trás
    vec3 red = vec3(.75, .015, .02);
    if (abs(q.y - 5.6) < .9 || abs(q.y - 25.) < .8 || abs(q.y - 57.) < 1.1) return red;
    if (q.y > 7.5 && q.y < 19.5) return vec3(.36, .37, .39) * (.55 + .45 * sin(q.y * 2.4));
    if (q.y > 19. && q.y < 53. && r < R * .6) return vec3(.045, .046, .05);
    if (q.y > 42. && q.y < 53.) return red;
    // Atrás, um anel vermelho em volta do miolo
    if (q.y > 58. && abs(r - R * .6) < 1.) return red;
    return vec3(.42, .43, .45);
  }
  if (id == DISC) {
    vec3 q = fromDisc(p);
    if (length(q.xy) < DISC_RADIUS - 3.4 && n.z > .5) {
      gloss = 0.;
      glow = plasma(q.xy / (DISC_RADIUS - 3.4), floor(p.x * .02) * 1.7 + floor(p.y * .0125) * .9);
      return vec3(.01, .001, .001);
    }
    gloss = .7; mirror = .08;
    return vec3(.27, .275, .29);
  }
  if (id == PHONE) {
    vec3 q = p - PHONE_AT, size = PHONE_SIZE;
    gloss = .9;
    vec2 u = q.xy / (size.xy - 2.4);
    if (n.z > .6 && q.z > size.z && max(abs(u.x), abs(u.y)) < 1. && length(max(abs(q.xy) - size.xy + 8., 0.)) < 5.6) {
      // A tela é acesa, com a câmera em um furo, na ponta
      if (length(q.xy - vec2(size.x - 7., 0)) < 1.8) return vec3(.004);
      glow = labPrint(vec4(0, 0, 1000, 480), u * .5 + .5) * 1.5;
      // Sem reflexo: a luz da sala lavaria a tela
      gloss = 0.;
      return vec3(.004);
    }
    return n.z > .6 ? vec3(.008) : vec3(.34, .36, .4);
  }
  if (id == CONSOLE) {
    vec3 q = fromPanel(p);
    gloss = .35;
    float face_ = dot(n, vec3(0, cos(uLab[10]), sin(uLab[10])));
    vec2 u = vec2(q.x, -q.z) / PANEL_HALF * .5 + .5;
    return face_ > .6 && u == clamp(u, 0., 1.) ? labPrint(vec4(0, 500, PANEL_HALF * 16.), u) : vec3(.5, .54, .58);
  }
  if (id == TRIPOD) {
    vec3 q = fromTripod(p);
    if (abs(q.y - COLLAR) < 2.9 && length(q.xz) > 4.5) {
      gloss = .7; mirror = .08;
      return n.z > .3 && abs(n.y) < .5 ? labPrint(vec4(0, 880, 480, 140), vec2(q.x / 12., (q.y - COLLAR) / 5.4) + .5) : vec3(.105, .117, .135);
    }
    // O miolo do parafuso, de aço
    if (tripodKnob(q) < .5 && n.x < -.6 && length(q.yz - vec2(COLLAR + 8.6, 0)) < 1.7) { gloss = .8; return vec3(.6, .62, .64); }
    gloss = .25;
    // Vermelho (pedido do dono)
    vec3 red = vec3(.62, .018, .024);
    if (q.y > COLLAR || length(q.xz) < 3.3) return red * .8;
    // Borracha texturizada nas pernas, e a ponta escura e lisa
    return q.y < 4.5 ? vec3(.025, .026, .03) : red * (.8 + .35 * hash(floor(p.xy * 1.6) + floor(p.z * 1.6)));
  }
  if (id == COIN) {
    vec3 q = p - QUANTUM_AT;
    gloss = .9; mirror = .2;
    float r = length(q.xz), floor_ = floor((QUANTUM_TOP - q.y) / QUANTUM_GAP + .5);
    vec3 gold = vec3(.8, .5, .13);
    // O dedal, com as covinhas em fileiras
    if (q.y < QUANTUM_TOP - 4. * QUANTUM_GAP - 1.8) {
      vec2 u = vec2(atan(q.x, q.z) * 7.6, q.y) / 2.4;
      u.x += mod(floor(u.y), 2.) * .5;
      return gold * (abs(n.y) < .5 ? mix(.45, 1., smoothstep(.2, .34, length(fract(u) - .5))) : 1.);
    }
    // A de 1 real tem o miolo prateado, e a de 50 centavos é toda prateada; a serrilha fica na beirada
    vec3 c = floor_ == 3. || (floor_ == 1. && r < uLab[16] * .68) ? vec3(.6, .6, .58) : gold;
    return abs(n.y) < .5 ? c * (.8 + .25 * cos(atan(q.x, q.z) * 60.)) : c * (1. - .4 * smoothstep(1.4, .4, abs(r - uLab[15 + int(clamp(floor_, 1., 4.))] + 2.)));
  }
  gloss = .5;
  return vec3(.78, .79, .8);
}
/** Uma pintura da folha de paint-radar.js. `i`: qual, na ordem de RADAR_PRINTS, em bake-rooms.mjs. */
vec3 radarPrint(int i, vec2 u) {
  u = clamp(u, .006, .994);
  return pow(textureLod(uRadarSheet, uRadarPrints[i].xy + u * uRadarPrints[i].zw, .6).rgb, vec3(2.2));
}
vec3 radarColor(float id, vec3 p, vec3 n, inout float gloss, inout float mirror, inout vec3 glow) {
  if (id == TABLET) {
    vec3 q = p - TABLET_AT, size = TABLET_SIZE;
    gloss = .8;
    vec2 u = q.xy / (size.xy - 5.);
    if (n.z > .6 && q.z > size.z && max(abs(u.x), abs(u.y)) < 1.) {
      // A tela é acesa, e sem reflexo, como a do telão do laboratório
      gloss = 0.;
      glow = radarPrint(0, u * .5 + .5) * 1.45;
      return vec3(.004);
    }
    return n.z > .6 ? vec3(.01) : vec3(.3, .31, .33);
  }
  if (id == HANDSET) {
    vec3 q = fromHandset(p), size = HANDSET_SIZE;
    gloss = .85;
    vec2 u = q.xy / (size.xy - 2.2);
    if (n.z > .6 && q.z > 0. && max(abs(u.x), abs(u.y)) < 1. && length(max(abs(q.xy) - size.xy + 8., 0.)) < 5.8) {
      // A tela é acesa, sem reflexo, com a câmera em um furo no alto
      gloss = 0.;
      if (length(q.xy - vec2(0, size.y - 7.)) < 1.8) return vec3(.004);
      // O pedaço do mapa que aparece: a altura inteira, em volta de PHONE_VIEW
      float wide = H * (size.x - 2.2) / (size.y - 2.2);
      vec2 at = vec2((PHONE_VIEW + u.x * wide * .5) / (2. * W), u.y * .5) + .5;
      glow = pow(textureLod(uStreetMap, at, .4).rgb, vec3(2.2)) * .85;
      return vec3(.004);
    }
    return n.z > .6 ? vec3(.008) : vec3(.4, .41, .43);
  }
  if (id == REMOTE) {
    vec3 q = fromRemote(p);
    gloss = .35;
    float up = dot(n, vec3(0, cos(uRadar[10]), sin(uRadar[10])));
    return up > .5 ? radarPrint(1, vec2(q.x, -q.z) / REMOTE_HALF * .5 + .5) : vec3(.012, .013, .016);
  }
  if (id == COMPASS) {
    vec3 q = fromCompass(p);
    gloss = .85;
    if (n.x < -.5 && length(q.xy) < COMPASS_SIZE.x - 2.9) return radarPrint(2, q.xy / (2. * (COMPASS_SIZE.x - 2.8)) + .5);
    mirror = .15;
    return vec3(.7, .44, .13);
  }
  if (id == TRACKER) {
    vec3 q = fromTracker(p);
    gloss = .7;
    if (q.z > 1. && length(q.xy) < TRACKER_SIZE.x - 1.) return radarPrint(3, q.xy / (2. * TRACKER_SIZE.x) + .5);
    return vec3(.55, .57, .59);
  }
  if (id == GLOBE) {
    vec3 q = normalize(fromGlobe(p));
    gloss = .7;
    // As Américas viradas para o vidro
    return radarPrint(4, vec2(fract(atan(q.x, q.z) / 6.2832 + .5 - .14), asin(clamp(q.y, -1., 1.)) / 3.14159 + .5));
  }
  if (id == DOMINO) {
    float side = p.x < REMOTE_AT.x ? -1. : 1.;
    vec2 u = vec2(p.x - REMOTE_AT.x - side * DOMINO_APART, p.y - DOMINO_HALF.y) / DOMINO_HALF.xy * .5 + .5;
    gloss = .5;
    return n.z > .5 ? radarPrint(side < 0. ? 5 : 6, u) : vec3(.76, .7, .58);
  }
  if (id == DIE) {
    vec2 cell;
    vec3 q = fromDie(p, cell) / uRadar[44];
    gloss = .7;
    bool red = mod(cell.x + cell.y + 4., 2.) < .5;
    // As faces opostas somam 7, como em um dado de verdade: `front`, `top` e a que sobra
    float front = mod(cell.x * 2. + cell.y * 3. + 7., 6.) + 1., top = mod(front, 6.) + 1.;
    if (front + top == 7.) top = mod(top, 6.) + 1.;
    float side = 6. - min(front, 7. - front) - min(top, 7. - top);
    vec3 a = abs(n);
    float d = a.z > a.x && a.z > a.y ? pips(q.xy, front) : a.y > a.x ? pips(q.xz, top) : pips(q.zy, side);
    return mix(red ? vec3(.66, .014, .02) : vec3(.86, .52, .02), red ? vec3(.86) : vec3(.016), smoothstep(.21, .16, d));
  }
  if (id == CHART) {
    vec3 q = fromChart(p);
    gloss = .06;
    return q.z > 0. ? radarPrint(7, clamp(vec2(q.x / uRadar[48] * .5 + .5, q.y / uRadar[49]), .002, .998)) : vec3(.5, .34, .16);
  }
  if (id == TART) {
    // Alumínio pintado de vermelho, com riscos de uso (pedido do dono; antes, sem pintura e com o alfinete vermelho)
    gloss = .8; mirror = .05;
    return vec3(.66, .02, .024) * (.86 + .2 * noise(p.xy * vec2(.5, 1.3)));
  }
  if (id == TART_PIN) { gloss = .85; return vec3(.78, .77, .74); }
  if (id == PINHEAD) { gloss = .85; return vec3(.68, .016, .02); }
  if (id == TOWER) { gloss = .7; mirror = .04; return vec3(.03, .028, .028); }
  if (id == STEEL) { gloss = .9; mirror = .25; return vec3(.56, .57, .58); }
  gloss = .3;
  return vec3(.03, .032, .036);
}
vec3 factoryColor(float id, vec3 p, vec3 n, inout float gloss, inout float mirror, inout vec3 glow) {
  gloss = .5;
  if (id == MACHINE) {
    // A rosca da barra
    gloss = .9; mirror = .15;
    return vec3(.5, .51, .53) * (.62 + .38 * cos((p.y + atan(p.z - MACHINE_Z, p.x) * .3) * 2.6));
  }
  if (id == MACHINE_BASE) {
    vec2 u = vec2(p.x / 84., (p.y - MACHINE_LOW * .5) / 5.2) * .5 + .5;
    gloss = .6;
    if (n.z > .6 && max(abs(u.x - .5), abs(u.y - .5)) < .5) return radarPrint(9, u);
    return vec3(.045, .048, .054);
  }
  if (id == PRINTED) {
    // As camadas da impressão, e a de cima ainda quente
    float fresh = smoothstep(NOZZLE_Y - 5., NOZZLE_Y - .5, p.y);
    gloss = .55;
    glow = vec3(.5, .09, .03) * fresh * fresh;
    return vec3(.68, .02, .024) * (n.y > .7 ? .9 + .2 * cos((p.x + p.z) * 2.2) : .78 + .28 * cos(p.y * 3.1));
  }
  if (id == BOT) { gloss = .75; return vec3(.74, .76, .78); }
  if (id == JOINT || id == BLACK_PART) { gloss = .5; return vec3(.022, .023, .027); }
  if (id == BOT_RIM) { gloss = .9; mirror = .15; return vec3(.66, .44, .2); }
  if (id == BOT_STEEL) { gloss = .85; mirror = .12; return vec3(.36, .38, .41); }
  if (id == BLADE) { gloss = .9; return vec3(.014, .015, .017); }
  if (id == DRONE) { gloss = .75; return vec3(.84, .2, .015); }
  if (id == GUNMETAL) { gloss = .8; mirror = .05; return vec3(.075, .08, .092); }
  if (id == COIL) { gloss = .9; mirror = .1; return vec3(.68, .27, .1) * (.8 + .2 * cos(p.y * 5.)); }
  if (id == FLOSS) return vec3(.82, .84, .84);
  if (id == DRONE_EYE) { glow = vec3(.3, .9, 1.1); return vec3(.02); }
  if (id == NINE_VOLT) {
    gloss = .7;
    float x = abs(p.x - BENCH_AT.x) - BENCH_SIZE.x + 13.;
    if (p.x < BENCH_AT.x) x = -x;
    vec2 u = vec2(x / 11.2, p.y / BENCH_SIZE.z * 2. - 1.) * .5 + .5;
    return n.z > .5 ? radarPrint(10, u) : p.y > BENCH_SIZE.z * .73 ? vec3(.48, .2, .05) : vec3(.012);
  }
  if (id == VISE) { gloss = .65; return vec3(.03, .13, .4) * (.85 + .25 * noise(p.xy * .4 + p.z)); }
  if (id == RIFLE) { gloss = .25; return wood(p.xy * vec2(1., 2.4) + floor(p.y / 28.) * 37., vec3(.66, .44, .24)); }
  if (id == PLANK) { gloss = .3; return wood(abs(n.y) > .6 ? p.xz : p.xy, vec3(.62, .43, .22)); }
  if (id == METER) {
    vec3 q = fromMeter(p);
    gloss = .6;
    vec2 u = vec2(q.x / METER_SIZE.x, q.y / METER_SIZE.y * 2.) * .5 + .5;
    if (n.z > .6 && q.z > 0.) {
      vec3 c = radarPrint(8, u);
      // A tela tem luz própria
      if (u.y > .67 && u.y < .93 && abs(u.x - .5) < .38) { gloss = .1; glow = c * .5; }
      return c;
    }
    return vec3(.5, .012, .018);
  }
  if (id == RUBBER_BELT) {
    gloss = .2;
    // Os dentes, na beirada virada para o vidro
    return vec3(.03, .031, .034) * (n.z > .5 ? .7 + .9 * smoothstep(-.2, .4, cos(p.x * 1.6)) : 1.);
  }
  if (id == CALIPER) {
    vec3 q = p - CALIPER_AT;
    gloss = .85;
    vec2 k = q.xy - vec2(-CALIPER_HALF + 62., -1.);
    if (max(abs(k.x) - 29., abs(k.y) - 12.) < 0. && q.z > 5.) {
      // O cursor, com a tela de cristal líquido
      return max(abs(k.x) - 19., abs(k.y - 2.) - 5.5) < 0. ? vec3(.36, .45, .3) * (.9 + .1 * step(.5, fract(k.x * .18))) * (abs(k.y - 2.) < 3.6 && fract(k.x * .125) < .55 && abs(k.x) < 15. ? .12 : 1.) : vec3(.05, .052, .058);
    }
    vec2 u = vec2((q.x + CALIPER_HALF - 34.) / (16. * uCm), (q.y + 7.) / 14.);
    if (n.z > .6 && u.x > 0. && u.x < 1. && u.y > 0. && u.y < 1.) return radarPrint(12, u);
    mirror = .08;
    return vec3(.56, .58, .6);
  }
  if (id == PROJECT) { gloss = .05; return radarPrint(11, (p - PROJECT_AT).xy / PROJECT_HALF * .5 + .5); }
  if (id == HEX_KEY) { gloss = .8; return vec3(.045, .046, .05); }
  if (id == BEARING) { gloss = .9; mirror = .2; return vec3(.5, .51, .53); }
  if (id == BED_PLATE) { gloss = .8; mirror = .08; return vec3(.5, .52, .54); }
  if (id == BRASS) { gloss = .85; mirror = .12; return vec3(.66, .42, .12); }
  if (id == RED_PART) { gloss = .7; return vec3(.62, .016, .02); }
  if (id == GLUE) { gloss = .85; return vec3(.72, .07, .06); }
  if (id == LENS) { gloss = .95; mirror = .3; return vec3(.5, .6, .64); }
  return vec3(.5);
}
/** Tecido de traje: a trama miúda, com um pouco de sombra nas dobras. */
vec3 weave(vec3 c, vec3 q) { return c * (.86 + .2 * noise(q.xy * vec2(1.3, .5) + q.z) + .06 * cos(q.y * 3.) * cos(q.x * 3.)); }
/** Os trajes. `part`: 0 = pano, 1 = cabeça, 2 = acessório. `q`: como em costume. */
vec3 suitColor(int i, int part, vec3 q, vec3 n, inout float gloss, inout float mirror) {
  const vec3 RED = vec3(.56, .014, .02);
  float seam = smoothstep(1., .5, abs(q.x)) * step(0., n.z);
  bool boot = q.y < 15. && abs(q.x) < 14.;
  bool hand_ = abs(q.x) > 13. && q.y < 45.;
  gloss = .2;
  if (i == 0) {
    if (part == 1) { gloss = .8; return vec3(.78, .79, .8); }
    if (part == 2) {
      if (q.y > 69.) { gloss = 1.; mirror = .3; return vec3(.72, .4, .07); }
      if (boot || hand_) return vec3(.3, .32, .35);
      if (q.y > 64.) { gloss = .8; return vec3(.5, .52, .55); }
      // O painel do peito, com três luzes
      vec2 k = vec2(q.x, q.y - 55.);
      float i_ = floor(k.x / 3. + .5);
      return n.z > .5 && abs(k.y) < 1.2 && abs(k.x - i_ * 3.) < 1. && abs(i_) < 1.5 ? (i_ < 0. ? RED : i_ < .5 ? vec3(.8, .5, .04) : vec3(.04, .5, .12)) : vec3(.12, .13, .15);
    }
    // Faixas vermelhas nos braços e nas coxas, e o pano em gomos
    float limb = abs(q.x) > 10. ? abs(q.y - 54.) : q.y < 40. ? abs(q.y - 32.) : 9.;
    vec3 c = limb < 1.5 ? RED : vec3(.76, .76, .74);
    return weave(c, q) * (.86 + .14 * smoothstep(0., .25, abs(fract(q.y / 5.2) - .5)));
  }
  if (i == 1) {
    if (part == 1) {
      // A fresta dos olhos e a faixa na testa
      vec2 k = vec2(q.x, q.y - 79.);
      if (n.z > .1 && abs(k.y) < 1.9 && abs(k.x) < 7.4) return vec3(.62, .4, .24) * (length(vec2(abs(k.x) - 3.1, k.y)) < 1.5 ? .08 : 1.);
      return weave(abs(k.y - 4.4) < 1.5 ? RED : vec3(.02, .021, .027), q);
    }
    if (part == 2) return boot || hand_ ? vec3(.035, .036, .043) : weave(RED, q);
    // O pano cruzado no peito
    float crossed = abs(q.y - 57. + q.x * 1.1);
    return weave(vec3(.02, .021, .027), q) + (n.z > .3 && crossed < .8 && q.y > 48. && abs(q.x) < 8. ? .06 : 0.);
  }
  if (i == 2) {
    if (part == 1) { gloss = .05; return vec3(.6, .4, .22) * (.75 + .5 * fbm(q.xy * .9 + q.z)); }
    if (part == 2) return q.y > 50. ? weave(RED, q) : hand_ ? vec3(.8, .8, .78) : vec3(.03);
    if (q.y > 75.) return weave(vec3(.86, .86, .85), q);
    // A calça xadrez e o dólmã, com duas fileiras de botões
    if (q.y < 42.) return weave(mod(floor(q.x / 1.7) + floor(q.y / 1.7), 2.) > .5 ? vec3(.74) : vec3(.06, .065, .08), q);
    vec2 k = vec2(abs(q.x) - 3.4, abs(fract((q.y - 48.) / 5. + .5) - .5) * 5.);
    if (n.z > .4 && length(k) < 1. && q.y < 62.) return vec3(.03);
    float lapel = smoothstep(.8, .3, abs(q.x - 5.6 + (q.y - 55.) * .1)) * step(.4, n.z);
    return weave(vec3(.84, .84, .82), q) * (1. - .25 * lapel);
  }
  if (i == 3) {
    vec3 leather = vec3(.2, .1, .042) * (.7 + .5 * fbm(q.xy * .5 + q.z * .3));
    // O couro, com a costura no meio e a da barra
    if (part == 1) return leather * (1. - .5 * smoothstep(.7, .2, abs(abs(q.x) - 7.) * step(q.y, 46.) + 9. * step(46., q.y))) + .1 * step(.45, fract(q.x * .7)) * smoothstep(.5, .2, abs(q.y - (q.y < 48. ? 29.5 : 54.)));
    if (part == 2) return n.z > .3 && abs(q.x) < 2.4 && q.y < 60. ? vec3(.62, .42, .13) : leather * .55;
    // As escamas: uma fileira por cima da outra, desencontradas, como as de um peixe
    float tall = 3.9, wide = 4.4, row = floor(q.y / tall);
    float across = (abs(n.x) > .75 ? q.z : q.x) + mod(row, 2.) * wide * .5;
    vec2 k = vec2((fract(across / wide) - .5) * wide, fract(q.y / tall) * tall);
    // Cada uma é redonda embaixo: o que passa da curva é a de baixo, na sombra
    float rim = length(vec2(k.x, max(2.2 - k.y, 0.))) - 2.15;
    gloss = .9; mirror = .1;
    vec3 metal = mix(vec3(.5, .51, .47), vec3(.56, .46, .28), step(.72, hash(vec2(floor(across / wide), row)))) * (.75 + .35 * k.y / tall);
    return rim > 0. ? leather * .35 : metal * (length(vec2(k.x, k.y - 2.9)) < .5 ? .3 : 1.);
  }
  if (i == 4) {
    const vec3 WHITE = vec3(.8, .79, .76);
    if (part == 1 || (part == 2 && hand_)) { gloss = .05; return vec3(.6, .4, .22) * (.75 + .5 * fbm(q.xy * .9 + q.z)); }
    if (part == 2) {
      // O tênis branco: a sola e o cadarço
      if (q.y < 6.) return vec3(.62, .61, .58);
      return WHITE * (q.z > 2. && q.z < 8. && abs(abs(q.x) - 6.8) < 2. && fract(q.z * .55) < .3 ? .55 : 1.);
    }
    // Uma listra branca do lado de fora de cada manga e de cada perna, um pouco para a frente, senão só se veria de lado
    float sleeve = mix(16.4, 10.4, clamp((q.y - 43.) / 18.5, 0., 1.)), out_ = abs(q.x);
    bool arm = out_ > sleeve - 3.2 && q.y > 42. && out_ > 9.;
    float middle = arm ? sleeve : mix(6.6, 5.2, clamp((q.y - 13.) / 29., 0., 1.));
    float turn_ = atan(q.z, out_ - middle);
    // Pelo lado do corpo até a axila, e por cima do ombro até a gola
    if (!arm && q.y >= 44. && q.y < 61. && out_ > 6.9 && q.z > -1. && q.z < 6.) return weave(WHITE, q);
    if (q.y > 61. && out_ > 5.4 && abs(q.z - 2.) < 1.9 && n.y > .2) return weave(WHITE, q);
    if ((arm || q.y < 45.) && out_ > middle && abs(turn_ - .5) < (arm ? .42 : .34)) return weave(WHITE, q);
    return weave(RED, q) * (1. - .45 * smoothstep(.45, .2, abs(q.x)) * step(.2, n.z) * step(42., q.y)) * (1. - .35 * smoothstep(.6, .2, abs(q.y - 64.8)));
  }
  gloss = .6;
  if (part == 1) { gloss = .85; return vec3(.03, .032, .038); }
  if (part == 2) {
    gloss = .95;
    if (q.y > 69.) { mirror = .2; return vec3(.01, .02, .028); }
    return vec3(.11, .12, .14);
  }
  // Fibra de carbono, com os encaixes das placas
  vec3 c = vec3(.045, .048, .056) * (mod(floor(q.x / 1.3) + floor(q.y / 1.3), 2.) > .5 ? 1.5 : .8);
  float joint = min(min(abs(q.y - 27.), abs(q.y - 50.)), min(abs(q.y - 42.), 9.));
  return mix(c, vec3(.01), smoothstep(.9, .4, joint)) * (1. - .4 * seam);
}
/** Que linha tem este carretel. */
vec3 yarnTint(float i) {
  i = mod(i, 10.);
  return i < 1. ? vec3(.6, .015, .02) : i < 2. ? vec3(.8, .3, .02) : i < 3. ? vec3(.8, .6, .05) : i < 4. ? vec3(.08, .36, .1) : i < 5. ? vec3(.02, .38, .42)
    : i < 6. ? vec3(.03, .12, .5) : i < 7. ? vec3(.28, .05, .4) : i < 8. ? vec3(.76, .2, .36) : i < 9. ? vec3(.8, .78, .72) : vec3(.04);
}
vec3 atelierColor(float id, vec3 p, vec3 n, inout float gloss, inout float mirror) {
  gloss = .3;
  if (id >= SUIT_AT) {
    int at = int(id - SUIT_AT + .5), i = at / 3;
    return suitColor(i, at - i * 3, p - vec3(COSTUME_PLACE(i).x, 0, COSTUME_PLACE(i).y), n, gloss, mirror);
  }
  if (id == TINBOX) {
    vec3 q = p - vec3(TIN_PLACE.x, 0, TIN_PLACE.y);
    gloss = .75; mirror = .03;
    // Virado um pouco para o meio da sala, de onde se olha
    vec2 u = vec2((atan(q.x, q.z) - .35) / 2.3 + .5, q.y / 30.);
    if (abs(n.y) < .5 && u.x > 0. && u.x < 1. && u.y > .02 && u.y < .98) return radarPrint(13, u);
    vec3 blue = vec3(.012, .045, .24);
    // A tampa: um friso dourado, e por cima um aro
    if (abs(n.y) < .5) return q.y > TIN_ROUND.y - 12. && abs(q.y - TIN_ROUND.y + 6.) < 1.3 ? vec3(.68, .46, .12) : blue;
    return abs(length(q.xz) - TIN_ROUND.x + 9.) < 1.4 ? vec3(.68, .46, .12) : blue;
  }
  if (id == SPOOL_WOOD) { gloss = .25; return wood(p.xy * vec2(1.4, 1.) + 60., vec3(.72, .52, .3)); }
  if (id == YARN) {
    float i = 0., at = p.x * p.z;
    if (p.z < BACK + 26. && abs(p.x - SPOOLS_PLACE.x) < 90.) {
      i = clamp(floor((p.x - SPOOLS_PLACE.x) / SPOOLS_SIZE.x + .5), -2., 2.) + 2.;
      if (abs(p.y - SPOOLS_PLACE.z) < 14.) i += 5.;
    } else if (p.x < TIN_PLACE.x + 70. && p.x > TIN_PLACE.x + 24.) i = 4.;
    else if (p.x < TIN_PLACE.x + 24.) i = 8.;
    gloss = .35;
    return yarnTint(i) * (.72 + .4 * abs(sin(p.y * 2.2 + p.x * .12)));
  }
  if (id == FELT) { gloss = .05; return vec3(.5, .014, .022) * (.85 + .3 * fbm(p.xz * .5 + p.y * .4)); }
  if (id == TOMATO_PAD) {
    vec3 q = p - TOMATO_PLACE;
    gloss = .35;
    return vec3(.6, .03, .02) * (.8 + .25 * noise(q.xy * 1.4)) * mix(.45, 1., smoothstep(0., .16, abs(cos(atan(q.x, q.z) * 3.))));
  }
  if (id == LEAF) return vec3(.05, .24, .05) * (.8 + .3 * noise(p.xz));
  if (id == PIN_HEAD) {
    gloss = .9;
    return yarnTint(floor(p.x / 9. + .5) + 20.);
  }
  if (id == PIN_STEEL) { gloss = .9; mirror = .15; return vec3(.56, .58, .6); }
  if (id == SEWER) {
    vec3 q = p - vec3(SEWER_PLACE.x, 0, SEWER_PLACE.y);
    gloss = .7; mirror = .02;
    // O nome, no braço, e as faixas vermelhas
    vec2 u = vec2((q.x + 24.) / 112., (q.y - 108.) / 37.66);
    if (n.z > .8 && u.x > 0. && u.x < 1. && u.y > 0. && u.y < 1.) return radarPrint(14, u);
    if (abs(q.y - SEWER_SIZE.w + 8.) < 2.4 && abs(n.y) < .5) return vec3(.56, .014, .02);
    // A fenda em que a alavanca sobe e desce
    if (n.z > .8 && abs(q.x - NEEDLE_PLACE.x + SEWER_PLACE.x + 12.) < 2.2 && q.y > 104. && q.y < 136.) return vec3(.03);
    return vec3(.77, .72, .6);
  }
  if (id == NEEDLE_PLATE) { gloss = .9; mirror = .2; return vec3(.55, .57, .59); }
  if (id == KNOB) { gloss = .7; return vec3(.5, .014, .02); }
  if (id == UNIFORM_CLOTH) {
    // O pano do próximo Uniforme: vermelho, com a bainha pespontada de branco
    gloss = .08;
    vec3 q = p - vec3(NEEDLE_PLACE.x + 9., 0, NEEDLE_PLACE.y);
    float hem = smoothstep(.9, .4, abs(abs(q.x) - 21.5)) * step(.35, fract((p.y + p.z) * .18));
    float done = smoothstep(.9, .4, abs(q.x + 9.)) * step(.35, fract((p.y - p.z) * .18)) * step(0., q.z);
    return mix(weave(vec3(.5, .012, .018), p), vec3(.85, .83, .8), max(hem, done));
  }
  if (id == SCRAP || id == STRAND) {
    gloss = .06;
    bool cloth_ = id == SCRAP;
    int near = 0;
    float best = 1e4;
    for (int i = 0; i < (cloth_ ? SCRAPS : THREADS); i++) {
      float d = cloth_ ? scrap(p, i) : looseThread(p, i);
      if (d < best) { best = d; near = i; }
    }
    vec3 q = cloth_ ? fromScrap(p, SCRAP_AT[near]) : fromScrap(p, THREAD_AT[near]);
    float tint = cloth_ ? SCRAP_SIZE[near].z : THREAD_SIZE[near].z;
    // Vermelho do Uniforme, amarelo, azul, branco e verde
    vec3 c = tint < .5 ? vec3(.5, .012, .018) : tint < 1.5 ? vec3(.78, .52, .05) : tint < 2.5 ? vec3(.04, .15, .46) : tint < 3.5 ? vec3(.8, .79, .74) : vec3(.05, .32, .14);
    if (!cloth_) return c * (.75 + .35 * step(.5, fract(q.x * .35)));
    // Alguns são estampados: de bolinhas o amarelo, e listrado o branco
    if (tint > .5 && tint < 1.5 && length(fract(q.xz / 6.) - .5) < .24) c = vec3(.8, .79, .74);
    if (tint > 2.5 && tint < 3.5 && fract(q.x / 5.) < .35) c = vec3(.5, .012, .018);
    return weave(c, q.xzy);
  }
  if (id == CLOTHESPIN) return wood(p.xy * vec2(1., 2.), vec3(.74, .56, .34));
  if (id == DRAFT_PAPER || id == DRAFT_PAD || id == DRAFT_PENCIL) {
    vec3 q = p - DRAFT_PLACE;
    float c = cos(DRAFT_SIZE.z), d = sin(DRAFT_SIZE.z);
    vec3 k = vec3(q.x, q.y * d - q.z * c, q.y * c + q.z * d);
    if (id == DRAFT_PAPER) { gloss = .05; return radarPrint(15, k.xy / (DRAFT_SIZE.xy - 1.5) * .5 + .5); }
    // As folhas, na beirada, e a capa de papelão, atrás
    if (id == DRAFT_PAD) return k.z < -5. ? vec3(.3, .2, .11) : vec3(.72, .7, .64) * (.8 + .2 * cos(k.z * 9.));
    if (p.y > 22. && k.z > 0. && k.y < -DRAFT_SIZE.y + 12.) {
      // A borracha de duas cores e os toquinhos
      if (q.x > 32.) { gloss = .1; return q.x > 43. ? vec3(.06, .16, .4) : vec3(.62, .1, .07); }
      gloss = .7;
      return q.x < 11. ? vec3(.7, .5, .28) : vec3(.05, .36, .12);
    }
    gloss = .7;
    // Junto do chão: a ponta colorida, a madeira apontada e a tinta, com uma cor em cada lápis
    bool rear = p.z < DRAFT_FEET.x;
    bool across = abs(q.x) < DRAFT_SIZE.x - 13.;
    vec3 paint = across ? vec3(.82, .5, .03) : q.x < 0. ? (rear ? vec3(.04, .3, .1) : vec3(.56, .014, .02)) : rear ? vec3(.36, .06, .42) : vec3(.02, .14, .5);
    return !across && p.y > 3.6 && p.y < 11. ? vec3(.7, .5, .28) : paint;
  }
  if (id == THIMBLE) {
    vec3 q = p - vec3(ANVIL_PLACE.x, 0, ANVIL_PLACE.y);
    gloss = .9; mirror = .2;
    vec2 u = vec2(atan(q.x, q.z) * 4.2 + floor(q.y / 2.2) * .5, q.y / 2.2);
    float dent = q.y > ANVIL_SIZE.y + 4. ? smoothstep(.36, .2, length(fract(u) - .5)) : 0.;
    return vec3(.6, .6, .58) * (1. - .55 * dent);
  }
  if (id == ARMOR) {
    vec3 q = p - vec3(ANVIL_PLACE.x, 0, ANVIL_PLACE.y);
    gloss = .9; mirror = .2;
    // O metal, com as marcas do martelo
    return vec3(.6, .62, .64) * (.72 + .5 * noise(q.xz * .55));
  }
  if (id == CIRCUIT) {
    vec3 q = p - PAD_PLACE;
    q.yz = rot(-PAD_SIZE.y) * q.yz;
    gloss = .6;
    return n.z > .4 ? radarPrint(16, q.xy / PAD_SIZE.x * .5 + .5) : vec3(.02, .022, .03);
  }
  if (id == RED_BUTTON) { gloss = .9; return vec3(.7, .012, .018); }
  if (id == COIN_CELL) { gloss = .9; mirror = .2; return vec3(.56, .57, .58); }
  if (id == SKETCH) { gloss = .05; return radarPrint(17, (p.xy - SKETCH_PLACE.xy) / SKETCH_PLACE.zw * .5 + .5); }
  if (id == BUTTON) {
    gloss = .8;
    vec2 q = p.xy - BUTTONS_PLACE.xy;
    float i = clamp(floor(q.x / BUTTONS_PLACE.z + 2.), 0., 3.);
    q.x -= (i - 1.5) * BUTTONS_PLACE.z;
    vec3 c = yarnTint(i * 2.);
    // Os quatro furos, com a linha cruzada que o prende
    if (length(abs(q) - 2.1) < 1.15) return vec3(.02);
    if (min(abs(q.x - q.y), abs(q.x + q.y)) < .7 && length(q) < 2.9) return vec3(.8, .78, .72);
    return c;
  }
  if (id == TAPED) {
    vec3 q = p - vec3(ANVIL_PLACE.x, 0, ANVIL_PLACE.y);
    gloss = .4;
    // Duas voltas, uma em cima da outra, com os traços de meio em meio centímetro
    float half_ = ANVIL_SIZE.y * .5 - 4.6, y = mod(q.y - ANVIL_SIZE.y * .5, half_), x = atan(q.x, q.z) * ANVIL_SIZE.x * .86;
    if (abs(q.y - ANVIL_SIZE.y * .5) > half_ - .3) return vec3(.5, .34, .03);
    float tick = abs(fract(x / uCm * 2. + .5) - .5) * uCm * .5, whole = abs(fract(x / uCm + .5) - .5) * uCm;
    float ink = max(smoothstep(.7, .35, tick) * step(y, 3.), smoothstep(.8, .4, whole) * step(y, 6.));
    return mix(vec3(.8, .56, .05), vec3(.03), ink) * mix(.45, 1., smoothstep(0., .9, min(y, half_ - y)));
  }
  if (id == ZIP_TAPE) return weave(vec3(.5, .014, .02), p);
  if (id == ZIP_TEETH) { gloss = .85; return vec3(.68, .46, .14) * (fract(p.x / 3.) < .5 ? 1. : .3); }
  if (id == BRASS_BIT) { gloss = .85; mirror = .12; return vec3(.68, .46, .14); }
  return vec3(.5);
}
vec3 gymColor(float id, vec3 p, vec3 n, inout float gloss, inout float mirror) {
  gloss = .3;
  if (id == RACK_PENCIL) {
    float tall = RACK_SIZE.z;
    gloss = .6;
    if (p.y > tall - 4.) return vec3(.04);
    // A beirada ondulada da tinta, onde o apontador parou
    float a = atan(p.z - RACK_PLACE.y, abs(p.x - RACK_PLACE.x) - RACK_SIZE.x);
    if (p.y > tall - 15. + 1.6 * cos(a * 6.)) { gloss = .1; return vec3(.7, .5, .29); }
    return vec3(.82, .5, .03) * (abs(p.y - 24.) < 1.5 ? .3 : 1.);
  }
  if (id == NUT) { gloss = .85; mirror = .12; return vec3(.66, .46, .15); }
  if (id == SIGN) {
    gloss = .12;
    vec2 u = (p.xy - SIGN_PLACE.xy) / SIGN_SIZE * .5 + .5;
    return n.z > .5 ? radarPrint(18, u) : vec3(.7, .48, .24);
  }
  if (id == CHOPSTICK) { gloss = .2; return wood(abs(n.y) > .7 ? p.zx : p.yx * vec2(1., 2.), vec3(.84, .66, .4)); }
  if (id == BAND) { gloss = .45; return vec3(.62, .02, .03); }
  if (id == REEL) { gloss = .8; mirror = .06; return vec3(.66, .68, .7); }
  if (id == GUIDE || id == SHACKLE) { gloss = .9; mirror = .2; return vec3(.6, .62, .64); }
  if (id == CORD) return vec3(.8, .72, .55) * (.75 + .3 * step(.5, fract((p.x + p.y) * .4)));
  if (id == GANTRY_BASE) {
    // O pedaço de régua, com os milímetros na beirada da frente
    gloss = .5;
    float cm = (p.x - GANTRY_PLACE.x) / uCm, mm = abs(fract(cm * 2. + .5) - .5) * uCm * .5;
    return n.z > .5 && mm < .5 ? vec3(.05) : vec3(.78, .55, .2);
  }
  if (id == MIRROR) {
    vec2 q = p.xy - MIRROR_PLACE.xy;
    float r = length(q), a = atan(q.y, q.x);
    gloss = .9; mirror = .22;
    // O plástico transparente do meio
    if (r < 11.) { mirror = .05; return vec3(.5, .55, .58); }
    if (r < 20.) return vec3(.46, .48, .5) * (abs(r - 18.) < .8 ? .6 : 1.);
    // O arco-íris abre em leque, a partir de dois reflexos opostos
    float fan = abs(sin(a - .9)), hue = fract(fan * 1.5 + r * .004);
    vec3 rainbow = clamp(abs(fract(hue + vec3(0, .667, .333)) * 6. - 3.) - 1., 0., 1.);
    vec3 c = mix(vec3(.52, .55, .58), rainbow * .7 + .12, .62 * smoothstep(.05, .5, fan) * smoothstep(1., .75, fan));
    return c * (.94 + .06 * sin(r * 2.4));
  }
  if (id == POSTER) { gloss = .2; return radarPrint(19, (p.xy - POSTER_PLACE.xy) / POSTER_PLACE.zw * .5 + .5); }
  if (id == TUB) {
    vec3 q = p - vec3(TUB_PLACE.x, 0, TUB_PLACE.y);
    gloss = .6;
    vec2 u = vec2(atan(q.x, q.z) / 6.2832 * 1.25 + .5, (q.y - 5.) / (TUB_PLACE.w - 15.));
    return abs(n.y) < .5 && u.y > 0. && u.y < 1. && abs(u.x - .5) < .5 ? radarPrint(20, u) : vec3(.014, .014, .018);
  }
  if (id == TUB_LID) { gloss = .5; return vec3(.4, .4, .42) * (abs(n.y) < .5 && fract(atan(p.x - TUB_PLACE.x, p.z - TUB_PLACE.y) * 7.) < .4 ? .6 : 1.); }
  if (id == BAG) {
    vec3 q = p - BAG_PLACE;
    gloss = .1;
    vec2 u = vec2(atan(q.x, q.z) * BAG_SIZE.x, q.y);
    vec3 c = vec3(.64, .44, .26) * (.78 + .35 * fbm(u * .3)) * (1. - .5 * smoothstep(.68, .78, noise(u * vec2(.5, .9) + 9.)));
    // O alvo, pintado a canetinha, e a mancha de vinho embaixo
    c = mix(c, vec3(.5, .02, .03), smoothstep(1.3, .7, abs(length(u) - 6.5)) + smoothstep(2.4, 1.8, length(u)));
    return mix(c, vec3(.2, .02, .06), .8 * smoothstep(-BAG_SIZE.y * .5 + 5., -BAG_SIZE.y * .5 + 2., q.y + 2. * noise(u * .4)));
  }
  if (id == LOCK) {
    int i = length(p.xz - LOCK_AT[0].xy) < length(p.xz - LOCK_AT[1].xy) ? 0 : 1;
    vec3 k = fromLock(p, i);
    float half_ = LOCK_AT[i].z;
    gloss = .8; mirror = .1;
    vec2 u = vec2(k.x, k.y - half_ * .74) / half_;
    // O buraco da chave
    if (n.z > .4 && (length(u) < .17 || (abs(u.x) < .07 && u.y < 0. && u.y > -.42))) return vec3(.02);
    return vec3(.7, .5, .17) * (.9 + .12 * noise(vec2(k.x * .2, k.y * 2.)));
  }
  if (id == BOLT) { gloss = .85; mirror = .12; return vec3(.5, .52, .54) * (.6 + .5 * step(.4, fract(p.x * .55))); }
  if (id == MARBLE) {
    int i = length(p.xz - MARBLE_AT[0].xy) < length(p.xz - MARBLE_AT[1].xy) ? 0 : 1;
    gloss = 1.; mirror = .1;
    float swirl = smoothstep(.45, .6, noise(vec2(atan(p.y - MARBLE_AT[i].z, p.x - MARBLE_AT[i].x) * 1.6 + p.y * .2, p.y * .3)));
    return mix(vec3(.03, .2, .26), i == 0 ? vec3(.75, .32, .03) : vec3(.7, .7, .66), swirl);
  }
  return vec3(.5);
}
vec3 rangeColor(float id, vec3 p, vec3 n, inout float gloss, inout float mirror, inout vec3 glow) {
  gloss = .3;
  if (id == SPONGE) {
    vec3 q = fromSponge(p, laneOf(p, SPONGE_FROM));
    gloss = .03;
    vec2 across = vec2(cos(SPONGE_TURN), sin(SPONGE_TURN));
    vec2 u = abs(n.y) > .6 ? q.xz : abs(dot(n.xz, across)) > .7 ? q.zy : q.xy;
    // A espuma amarela, de poros miúdos
    if (q.z < SPONGE_SIZE.z - SPONGE_PAD) {
      float pore = smoothstep(.55, .85, noise(u * 1.7)) * .7 + smoothstep(.6, .85, noise(u * 2.9 + 50.)) * .5;
      vec3 foam = vec3(.97, .74, .035) * (.92 + .12 * fbm(u * .06)) * (1. - .2 * pore);
      if (abs(dot(n.xz, across)) < .7) return foam;
      // A lateral recebe mais ou menos luz conforme a raia: quase toda a cor é fixa, para as esponjas saírem iguais
      glow = foam * .7;
      return foam * .22;
    }
    // A fibra verde, de fios embolados: riscos finos em três direções
    float strands = 0.;
    for (int i = 0; i < 3; i++) {
      vec2 k = rot(.5 + float(i) * 1.05) * u + noise(u * .35 + float(i) * 17.) * 3.;
      strands = max(strands, noise(k * vec2(.38, 2.3) + float(i) * 31.));
    }
    vec3 c = mix(vec3(.002, .05, .028), vec3(.014, .24, .125), smoothstep(.42, .92, strands)) * (.8 + .35 * fbm(u * .09));
    // As balas que já pararam nela
    for (int i = 0; i < 9; i++) {
      float s = float(i) + (p.x > 60. ? 20. : 0.);
      vec2 at = vec2(hash(vec2(s, 1.)) - .5, hash(vec2(s, 7.)) - .5) * vec2(34., 38.) + vec2(0, 56.);
      c *= mix(.12, 1., smoothstep(1.3, 2.3, length(q.xy - at)));
    }
    return c;
  }
  if (id == RANGE_MATCHBOX) {
    // As partes da folha são as de matchbox. Aqui o rótulo olha para o vidro, e a lixa fica em cima e embaixo
    vec3 b = fromCounter(p, laneOf(p, COUNTER_FROM)), face = vec3(rot(COUNTER_TURN) * n.xz, n.y).xzy, size = vec3(COUNTER_SIZE.x * 2., COUNTER_SIZE.y, COUNTER_SIZE.z * 2.);
    vec3 f = clamp(b / size + vec3(.5, 0, .5), 0., 1.);
    vec2 u, wide; float top, tall;
    if (abs(face.z) > .6) { u = vec2(f.x, 1. - f.y); wide = size.xy; top = 0.; tall = 336.; }
    else if (abs(face.y) > .6) { u = f.xz; wide = size.xz; top = 336.; tall = 144.; }
    else { u = vec2(f.y, f.z); wide = size.yz; top = 480.; tall = 144.; }
    u = clamp(u, .015, .985);
    vec3 c = pow(texture(uMatchbox, vec2(u.x, 1. - (top + u.y * tall) / 624.)).rgb, vec3(2.2));
    vec2 edge = min(u, 1. - u) * wide;
    return c * mix(.5, 1., smoothstep(.1, .9, min(edge.x, edge.y))) * (.82 + .3 * fbm(b.xy * .09));
  }
  if (id == MUFF) { gloss = .5; return vec3(.86, .48, .03); }
  if (id == MUFF_PAD || id == GOGGLE_STRAP) { gloss = .3; return vec3(.035, .035, .04); }
  if (id == GOGGLE_CUP) {
    vec2 q = p.xy - GOGGLES_PLACE;
    bool lens = n.z > .6 && length(vec2(abs(q.x) - 4., q.y + 15.5)) < 2.5;
    gloss = lens ? .9 : .5;
    return lens ? vec3(.05, .055, .07) + .2 * smoothstep(.5, 0., abs(abs(q.x) - 4. + q.y + 14.8)) : vec3(.58, .01, .016);
  }
  if (id == COASTER) {
    vec2 q = p.xy - COASTER_PLACE.xy;
    float r = length(q) / COASTER_PLACE.z;
    gloss = .05;
    vec3 card = vec3(.72, .63, .46) * (.9 + .16 * fbm(q * .2));
    // Anéis a canetinha, um pouco tortos, e a marca molhada de um copo
    float ring_ = r + .012 * sin(atan(q.y, q.x) * 5.) ;
    float band = ring_ < .14 ? 1. : ring_ < .36 ? 0. : ring_ < .56 ? 1. : ring_ < .74 ? 0. : ring_ < .9 ? 1. : 0.;
    vec3 c = mix(card, vec3(.5, .016, .024) * (.85 + .25 * noise(q * vec2(.3, 1.4))), band);
    return c * mix(.72, 1., smoothstep(.6, 2., abs(length(q - vec2(9., 7.)) - 25.)));
  }
  if (id == MAP_PIN) { gloss = .8; return vec3(.62, .015, .025); }
  if (id == TACK_STEEL) { gloss = .9; mirror = .2; return vec3(.6, .62, .64); }
  if (id == THIMBLE_CAP) {
    vec3 q = p - vec3(THIMBLE_PLACE.x, 0, THIMBLE_PLACE.y);
    bool high = q.y > THIMBLE_PLACE.w;
    q = high ? q - vec3(0, THIMBLE_PLACE.w, 0) : vec3(abs(q.x) - THIMBLE_PLACE.z - 1.6, q.yz);
    gloss = .9; mirror = .16;
    // As covinhas que seguram a agulha, só do meio para cima
    vec2 u = abs(n.y) > .7 ? q.xz / 2.2 : vec2(atan(q.x, q.z) * 24. / 6.2832, q.y / 2.2);
    u.x += .5 * mod(floor(u.y), 2.);
    float dent = q.y > THIMBLE_PLACE.w * .36 ? smoothstep(.34, .2, length(fract(u) - .5)) : 0.;
    return vec3(.62, .63, .64) * (1. - .55 * dent);
  }
  return vec3(.5);
}
vec3 cardioColor(float id, vec3 p, vec3 n, inout float gloss, inout float mirror, inout vec3 glow) {
  gloss = .3;
  if (id == TREAD) { gloss = .12; return vec3(.03, .031, .035) * (.8 + .4 * hash(floor(p.xz * 1.1))); }
  if (id == BALM || id == BALM_CAP) {
    gloss = .7;
    vec3 c = id == BALM ? vec3(.86, .84, .78) : vec3(.6, .016, .024);
    // As estrias da tampa
    vec2 q = vec2(abs(p.x - TREAD_PLACE.x) - TREAD_SIZE.x, p.y - TREAD_SIZE.y);
    return id == BALM_CAP && abs(n.z) < .5 ? c * (.72 + .4 * step(.5, fract(atan(q.y, q.x) * 6.))) : c;
  }
  if (id == ICE_STICK) { gloss = .12; return wood(p.yx * vec2(1., 2.), vec3(.82, .64, .4)); }
  if (id == RED_PENCIL || id == BLUE_PENCIL) { gloss = .65; return (id == RED_PENCIL ? vec3(.62, .02, .03) : vec3(.02, .27, .36)) * (.92 + .12 * noise(p.xy * .3)); }
  if (id == CUT_WOOD) { gloss = .1; return vec3(.72, .52, .3); }
  if (id == LEAD) { gloss = .4; return vec3(.55, .02, .03); }
  if (id == END_RUBBER) { gloss = .05; return vec3(.72, .7, .66) * (.88 + .16 * noise(p.xz * .5)); }
  if (id == PEDOMETER) {
    vec3 q = p - PEDO_PLACE;
    q.xz = rot(PEDO_TURN) * q.xz;
    vec2 facing = rot(PEDO_TURN) * n.xz, u = q.xy / (PEDO_SIZE.xy - .8) * .5 + .5;
    gloss = .45;
    if (facing.y > .6 && max(abs(u.x - .5), abs(u.y - .5)) < .5) { vec3 c = radarPrint(21, u); glow = c * .3; return c * .8; }
    return vec3(.02, .022, .028);
  }
  if (id == PICK) {
    // Tartaruga de mentira, como em toda palheta
    gloss = .85;
    return mix(vec3(.55, .2, .03), vec3(.07, .02, .008), smoothstep(.42, .62, fbm(p.xz * .22 + 3.)));
  }
  if (id == DRIVE_BAND) { gloss = .3; return vec3(.72, .42, .13); }
  if (id == RED_CLIP) { gloss = .8; return vec3(.68, .016, .026); }
  if (id == CARDIO_POSTER) { gloss = .2; return radarPrint(22, (p.xy - CPOSTER_PLACE.xy) / CPOSTER_PLACE.zw * .5 + .5); }
  if (id == MEDAL_COIN) {
    vec2 q = p.xy - MEDAL_PLACE.xy;
    float r = length(q) / MEDAL_PLACE.z;
    gloss = .9; mirror = .15;
    vec3 c = vec3(.78, .53, .14) * (abs(r - .84) < .04 ? .55 : 1.);
    // O número 1, de primeiro lugar, riscado por um Red
    bool one = (abs(q.x) < .9 && abs(q.y) < 4.) || (abs(q.y + 4.) < .8 && abs(q.x) < 2.6) || (q.x < 0. && q.x > -2.6 && abs(q.y - 3.4 - q.x * .8) < .8);
    return one ? c * .3 : c;
  }
  if (id == RIBBON) { gloss = .4; vec3 s = p - vec3(MEDAL_PLACE.xy, 0); float k = abs(abs(s.x) - 1. - (s.y - MEDAL_PLACE.z) * .2); return k < 1.1 ? vec3(.85, .83, .76) : vec3(.56, .014, .024); }
  if (id == SKIP_ROPE) { gloss = .1; return vec3(.84, .8, .7) * (.7 + .35 * step(.5, fract((p.x + p.y) * .35))); }
  if (id == ROPE_HANDLE) { gloss = .8; return vec3(.02, .12, .5); }
  if (id == MICROFIBER) {
    vec2 q = p.xy - TOWEL_PLACE.xy;
    gloss = .03;
    vec3 c = vec3(.86, .5, .05) * (.84 + .2 * hash(floor(p.xy * 1.1)));
    return abs(q.y + TOWEL_PLACE.w - 9.) < 1.6 || abs(q.y + TOWEL_PLACE.w - 14.) < .9 ? vec3(.86, .84, .78) : c;
  }
  if (id == PING_PONG) {
    vec3 q = (p - BALL_PLACE) / BALL_PLACE.y;
    gloss = .35;
    // Uma faixa a canetinha, um pouco torta
    return mix(vec3(.9, .88, .82), vec3(.82, .3, .02), smoothstep(.2, .16, abs(q.y * .9 + q.x * .42)));
  }
  if (id == BANDAGE) {
    vec3 q = p - vec3(ROLL_PLACE.x, ROLL_HALF, ROLL_PLACE.z);
    gloss = .02;
    // Em cima, as voltas; por fora, a trama, e um pedaço de fita que não a deixa abrir
    if (abs(n.y) > .6) return vec3(.84, .8, .72) * (.55 + .5 * smoothstep(.2, .6, abs(fract(length(q.xz) * .5 + atan(q.x, q.z) / 6.2832) - .5) * 2.));
    if (abs(q.y - 9.) < 4.) return vec3(.62, .02, .03);
    return vec3(.86, .82, .74) * (.78 + .26 * step(.35, fract(p.y * .55)) * step(.3, fract(atan(q.x, q.z) * 6.)));
  }
  if (id == CARDIO_STEEL) {
    // O mostrador da bicicleta: um ponteiro riscado na pilha
    vec3 q = p - vec3(BIKE_PLACE.x + BIKE_HEAD.x - 4., BIKE_HEAD.y + 24., BIKE_PLACE.y);
    if (length(q) < 9.) {
      q.xz = rot(PEDO_TURN) * q.xz;
      float r = length(q.xy);
      if (q.z > .8 && r < 5.8) {
        bool needle = abs(q.x - q.y * .7) < .9 && q.y > -.8 && r < 4.6;
        bool tick = r > 4.3 && r < 5.4 && abs(fract(atan(q.y, q.x) * 1.2732) - .5) > .36;
        gloss = .6;
        return needle ? vec3(.8, .02, .03) : tick ? vec3(.8) : vec3(.02, .025, .03);
      }
    }
    gloss = .9; mirror = .2;
    return vec3(.6, .62, .64);
  }
  if (id == CARDIO_PIN) { gloss = .8; return vec3(.62, .015, .025); }
  return vec3(.5);
}
vec3 circuitColor(float id, vec3 p, vec3 n, inout float gloss, inout float mirror, inout vec3 glow) {
  if (id == EYE_BOLT) { gloss = .8; mirror = .15; return vec3(.5, .42, .2); }
  if (id == MAGIC_CUBE) {
    vec3 q = fromCube(p), k = n;
    k.xz = rot(CUBE_SIZE.y) * n.xz;
    // A face, e o adesivo dentro dela
    vec3 w = abs(k);
    float face = w.x > max(w.y, w.z) ? (k.x > 0. ? 1. : 2.) : w.y > w.z ? 3. : 5.;
    vec2 u = (face < 2.5 ? q.zy : face < 4. ? q.xz : q.xy) / CUBE_SIZE.x * 1.5 + 1.5;
    vec2 f = abs(fract(u) - .5);
    gloss = .7;
    if (max(f.x, f.y) + .25 * min(f.x, f.y) > .5 || max(w.x, max(w.y, w.z)) < .9) return vec3(.012);
    // Embaralhado
    float pick = floor(hash(floor(u) + face * 7.3) * 6.);
    return pick < 1. ? vec3(.68, .016, .026) : pick < 2. ? vec3(.02, .12, .52) : pick < 3. ? vec3(.01, .32, .09) : pick < 4. ? vec3(.85, .62, .02) : pick < 5. ? vec3(.86, .24, .01) : vec3(.82);
  }
  // As cores são as da corda do exercício (circuitShapes.ts), com as voltas do trançado
  if (id == LACE) { gloss = .12; return mix(vec3(.58, .25, .005), vec3(.87, .45, .012), smoothstep(-.3, .3, sin((p.y + (p.x + p.z) * 1.2) * 1.1))); }
  if (id == HOOK_PIN) { gloss = .9; mirror = .2; return vec3(.6, .62, .65); }
  if (id == HOOK_HEAD) { gloss = .9; return vec3(.84, .84, .8); }
  if (id == LACE_TIP) { gloss = .5; return vec3(.65, .014, .023); }
  if (id == SPARE_TIRE) {
    vec3 q = fromSpare(p);
    gloss = .16;
    if (n.z > .6 && length(q.xy) < SPARE_SIZE.x - 1.5) return radarPrint(25, q.xy / SPARE_SIZE.x * .5 + .5);
    return vec3(.035, .036, .041) * (.8 + .3 * noise(p.xy * .5));
  }
  if (id == STICKY_NOTE) { gloss = .03; return radarPrint(23, (p.xy - NOTE_PLACE.xy) / NOTE_PLACE.z * .5 + .5); }
  if (id == KITCHEN_TIMER) {
    vec2 u = (p.xy - TIMER_PLACE) / (TIMER_SIZE.xy - .6) * .5 + .5;
    gloss = .5;
    if (n.z > .6) { vec3 c = radarPrint(24, u); glow = c * .3; return c * .8; }
    return vec3(.62, .016, .026);
  }
  return vec3(.5);
}
vec3 material(float id, vec3 p, vec3 n, out float gloss, out float mirror, out vec3 glow) {
  gloss = .08; mirror = 0.; glow = vec3(0);
  if (id == STRIPE + 200.) { gloss = .55; return pipeColor(p) * .8; }
  if (id > CIRCUIT_AT) return circuitColor(id, vec3(inModule(p.x), p.yz), n, gloss, mirror, glow);
  if (id > CARDIO_AT) return cardioColor(id, vec3(inModule(p.x), p.yz), n, gloss, mirror, glow);
  if (id > RANGE_AT) return rangeColor(id, vec3(inModule(p.x), p.yz), n, gloss, mirror, glow);
  if (id > GYM_AT) return gymColor(id, vec3(inModule(p.x), p.yz), n, gloss, mirror);
  if (id > ATELIER_AT) return atelierColor(id, p, n, gloss, mirror);
  if (id > FACTORY_AT) return factoryColor(id, p, n, gloss, mirror, glow);
  if (id > RADAR_AT) return radarColor(id, p, n, gloss, mirror, glow);
  id = mod(id, 100.);
  // Da sala de vidro, só não são de vidro a porta e a tábua do teto da sala de baixo
  if (ALL_GLASS && id != DOOR && !(id == FLOOR && p.y < -SLAB * .5)) return clearGlass(p, n, gloss, glow);
  if (id == WALL) {
    if (room == LOOSE) return vec3(.1, .2, .22) * (.8 + .3 * noise(p.xy * .05));
    float side = abs(p.x) - W;
    if (side > .4 || p.z > FRONT + uAisle - 1.2) {
      // A grossura da tábua, de pé, na mesma luz das do piso e do teto
      gloss = 0.;
      glow = grain(vec2(p.y + 900. + sign(p.x) * 400. + W, side)) * mix(1.04, .84, side / BOARD);
      glow *= 1. - .25 * smoothstep(.86, 1., side / BOARD);
      if (p.z < FRONT + uAisle - 1.2) glow *= .4;
      return vec3(0);
    }
    vec2 u = abs(n.z) > .5 ? p.xy : vec2(p.z + 30., p.y);
    // O clarão dos discos do raio crescedor em volta deles
    if (room == 9 && n.z > .5) glow = vec3(.3, .012, .012) * exp(-max(length(fromDisc(vec3(inModule(p.x), p.yz)).xy) - DISC_RADIUS, 0.) / 9.);
    if (room == 0) return notebook(abs(n.z) > .5 ? u : u + 700. * sign(p.x));
    if (room == 2) {
      gloss = .3;
      // Nas paredes laterais, uma placa inteira logo depois da porta
      return motherboard(abs(n.z) > .5 ? u : vec2(sign(p.x) * (p.z - BACK) + 396., p.y));
    }
    if (room == 4) {
      gloss = .75;
      return tiles(abs(n.z) > .5 ? u : vec2(p.z - BACK, p.y));
    }
    if (room == 5) {
      gloss = .75;
      // Nas laterais, o primeiro começa inteiro na quina
      return metro(abs(n.z) > .5 ? u : vec2(p.z - BACK + 12. * uCm, p.y));
    }
    if (room == 7) {
      gloss = .2;
      return pegboard(abs(n.z) > .5 ? u : vec2(p.z - BACK, p.y));
    }
    if (room == 9) { gloss = .7; return solar(abs(n.z) > .5 ? u : vec2(p.z - BACK, p.y)); }
    if (room == 12) return denim(abs(n.z) > .5 ? u : vec2(p.z - BACK, p.y), abs(n.z) > .5, gloss);
    if (room == 13) return sandpaper(abs(n.z) > .5 ? u : vec2(p.z - BACK, p.y), gloss);
    if (room == 16) return bricks(abs(n.z) > .5 ? u : vec2(p.z - BACK, p.y), gloss);
    if (room == 15) return bamboo(abs(n.z) > .5 ? u : vec2(p.z - BACK, p.y), gloss);
    if (room == 14) return eggTray(abs(n.z) > .5 ? u : vec2(p.z - BACK, p.y), gloss);
    if (room == 11) return treadPlate(abs(n.z) > .5 ? u : vec2(p.z - BACK, p.y), 0., gloss);
    if (room == 10) return mousePad(p, abs(n.z) > .5 ? vec3(0, 0, 1.) : vec3(1., 0, 0), u, 0., gloss);
    if (room == 8) return cardiogram(abs(n.z) > .5 ? u : u + 700. * sign(p.x));
    return cardboard(abs(n.z) > .5 ? u : u + 700. * sign(p.x));
  }
  if (id == FLOOR) {
    float front = FRONT + uAisle;
    if (p.y < -.4 || p.z > front - 1.2) {
      // A mesma cor em toda sala: a frente das tábuas recebe a luz da casa, e não a das LEDs
      glow = boardEdge(p, front);
      gloss = 0.;
      return vec3(0);
    }
    gloss = .22; mirror = .05;
    vec3 c = board(p.xz);
    if (room == 4) { c = blueTiles(p.xz, 1., gloss); mirror = 0.; }
    if (room == 5) { c = shards(p.xz, gloss); mirror = 0.; }
    if (room == 8) { c = vinyl(p.xz, 1., gloss); mirror = 0.; }
    if (room == 9) { c = cuttingMat(p.xz, 1., gloss); mirror = 0.; }
    if (room == 10) { c = mousePad(vec3(p.x, 0, p.z), vec3(0, 1., 0), p.xz, 1., gloss); mirror = 0.; }
    if (room == 11) { c = treadPlate(p.xz, 1., gloss); mirror = 0.; }
    if (room == 12) { c = sewingFelt(p.xz, 1., gloss); mirror = 0.; }
    if (room == 13) { c = jigsaw(p.xz, 1., gloss); mirror = 0.; }
    if (room == 14) { c = corkSheet(p.xz, 1., gloss); mirror = 0.; }
    if (room == 15) { c = yogaMat(p.xz, 1., gloss); mirror = 0.; }
    if (room == 16) { c = carMat(p.xz, gloss); mirror = 0.; }
    if (room == 2) {
      c = rubber(p.xz, 1., gloss);
      mirror = 0.;
      // A sombra das rodas, que não estão na arte: mais forte onde elas quase tocam o chão
      float x = abs(abs(inModule(p.x)) - uWheel[0]), z = max(uWheel[4] - p.z, p.z - uWheel[3]);
      c *= 1. - (.3 * smoothstep(uWheel[2], 10., x) + .3 * smoothstep(34., 0., x)) * smoothstep(9., -7., z);
    }
    return c;
  }
  if (id == SLABM && p.y < H + 1. && n.y < -.5 && paintedCeiling()) return ceilingColor(p.xz, gloss);
  if (id == SLABM) return wood(p.xz, vec3(.3, .17, .1)) * (p.y < H + 1. ? .8 : 1.);
  if (id == WOOD) { gloss = .2; return wood(abs(n.y) > .6 ? p.xz : p.xy, vec3(.42, .26, .16)); }
  if (id == CARD) {
    // A marca pequena na ponta da caixa, virada para o vidro, e uma grande no lado
    // de fora da tampa, que se vê de baixo.
    int bed = BED;
    float x = p.x - uAt[bed];
    // Os dois lugares são os adesivos de bake-rooms.mjs, que dão mais nitidez às letras.
    vec2 u = vec2(9.);
    if (n.z > .7) u = vec2(x, mod(p.y, uRise) - uMarks.x) / 3.6;
    // Visto de baixo, o que está mais perto do vidro aparece mais alto.
    else if (n.y < -.7) u = vec2(x, p.z - BED_Z - uMarks.y) / 7.6;
    vec3 c = boxColor(bed, u, gloss, mirror);
    float upper = step(uRise - 3., p.y);
    vec3 at = vec3(x, p.y - upper * uRise - uBox.y * .5, p.z - BED_Z);
    return worn(c, at, n, float(bed) * 2. + upper + 1., bed % 2 == 0);
  }
  if (id == PENCIL) {
    gloss = .4;
    if (p.y > 121.) return vec3(.8, .3, .32); // borracha
    if (p.y > 113.) { mirror = .2; return vec3(.55, .54, .5) * (.8 + .2 * sin(p.y * 2.4)); }
    return BED % 2 == 0 ? vec3(.72, .42, .05) : vec3(.08, .34, .2);
  }
  if (id == MATCH) {
    int bed = BED;
    return (p.x - uAt[bed]) * INNER(bed) - uBunk.y > 14.8 ? vec3(.6, .06, .04) : vec3(.66, .47, .26) * (.85 + .25 * noise(p.xy * vec2(.4, .9)));
  }
  if (id == DOOR) { gloss = .35; return abs(p.y - 46.) < 2. ? vec3(.8, .7, .5) : vec3(.8, .02, .02); }
  if (id == COTTON) { gloss = .02; return vec3(.86, .87, .92); }
  if (id == CLOTH) {
    vec3 c = fabric(float(BED) + 1.);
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
  // Antes das roupas do armário, que usam o mesmo número que COIN
  if (room == 9 && (id == RAY || id == DISC || id == PHONE || id == CONSOLE || id == PLASTIC || id == TRIPOD || id == COIN))
    return labColor(id, vec3(inModule(p.x), p.yz), n, gloss, mirror, glow);
  if (id == CARTON) return cartonColor(vec3(inModule(p.x), p.y, p.z - BACK), n, gloss);
  if (id >= GARMENT && id < TOOTHPICK) return garmentColor(fromHanger(vec3(inModule(p.x), p.y, p.z - BACK), id - GARMENT), id - GARMENT);
  if (id == TOOTHPICK) return vec3(.72, .52, .3) * (.88 + .2 * noise(p.xy * vec2(.2, 2.)));
  if (id == FOLDED) {
    vec3 q = vec3(inModule(p.x), p.y, p.z - BACK);
    float pile = clamp(floor(q.x / 22. + .5), -1., 1.), up = q.y > CLOSET_SHELVES.y ? 1. : 0.;
    float layer = floor((q.y - (up > .5 ? CLOSET_SHELVES.y : CLOSET_SHELVES.x) - uCloset.w * .5) / 4.7);
    vec3 c = clothTint(mod(pile + 1. + layer * 2. + up * 4., 7.));
    // A dobra, no meio da frente
    if (n.z > .5) c *= 1. - .45 * smoothstep(.7, .2, abs(fract((q.y - (up > .5 ? CLOSET_SHELVES.y : CLOSET_SHELVES.x) - uCloset.w * .5) / 4.7) - .5) * 4.7);
    return c;
  }
  if (id == SHOE) {
    vec3 q = vec3(inModule(p.x), p.y, p.z - BACK);
    float pair = clamp(floor(q.x / 22. + .5), -1., 1.);
    if (q.y < uCloset.w + 2.2) return vec3(.78, .77, .74);
    return pair < 0. ? vec3(.55, .05, .06) : pair < .5 ? vec3(.7, .7, .68) : vec3(.05, .16, .36);
  }
  if (room == 8 && (id == GAUZE || id == TAPE || id == JAR || id == SKELETON || id == BLISTER || id == SMARTWATCH || id == DRIP || id == CAPSULE || id == TORCH || id == GURNEY))
    return clinicColor(id, vec3(inModule(p.x), p.yz), n, gloss, mirror, glow);
  if (id == DRAWER || id == TIN || id == PILLS || id == BRICK) return storageColor(id, vec3(inModule(p.x), p.yz), n, gloss, mirror);
  if (id == STRAW) return strawColor(p, gloss);
  if (id == PEN) return penColor(p, n, gloss);
  if (id == DRY) return dryPen(p, gloss);
  if (id == CAP) {
    gloss = .7;
    vec3 c = vec3(.012, .06, .5);
    // As ranhuras da tampa da garrafa
    vec3 q = room == 4 ? fromBottle(p) : vec3(99.);
    if (length(q.xz) < 16. && abs(n.y) < .5 && q.y > uStation[18] - 17.) c *= .8 + .35 * cos(atan(q.x, q.z) * 30.);
    return c;
  }
  if (id == GOLD) { gloss = .9; mirror = .25; return vec3(.72, .46, .14); }
  if (id == SPRAY) {
    gloss = .6;
    // O bico, por onde sairia a água
    vec3 s = vec3(fromSprinkler(p.x), p.y, p.z - uSprinklers.w);
    // Os de reposição, no chão
    if (p.y < 40.) for (int i = 0; i < 19; i++) if (uParts[i].w > 3.5 && uParts[i].w < 4.5) {
      vec3 q = fromPart(p, uParts[i]);
      if (length(q.xz) < 9. && abs(q.y - H + uWater[6] * .5 + uWater[5] * .5 + 6.) < 14.) s = q;
    }
    float hole = length(vec2(s.x, s.y - H + (uWater[6] + uWater[5] + 11.2) * .5));
    return s.z > 0. && hole < 1.75 ? vec3(.03) : vec3(.78, .8, .84);
  }
  if (id == PINION) {
    // Latão, com a ponta do eixo de aço no meio: as cores de GEAR_COLORS, em wheels.ts
    gloss = .7; mirror = .12;
    vec3 q = vec3(99.);
    for (int i = 0; i < 3; i++) {
      vec3 k = fromMotor(p, uMotors[i]);
      if (length(k) < length(q)) q = k;
    }
    return length(q.xy) < 1.2 ? vec3(.26, .29, .31) : vec3(.645, .323, .045);
  }
  if (id == COG) {
    // As mesmas cores e os mesmos 6 furos das que giram (GEAR_COLORS e GEAR_HOLES, em wheels.ts)
    gloss = .4;
    vec3 q = vec3(99.);
    for (int i = 0; i < 3; i++) {
      vec3 k = fromGear(p, uGears[i]);
      if (length(k) < length(q)) q = k;
    }
    float a = (floor(atan(q.y, q.x) / 1.0472) + .5) * 1.0472;
    if (length(q.xy) < 3.4 && abs(q.z) < uGear.z * .5 - .2) return vec3(.12, .11, .07);
    bool hole = length(q.xy - vec2(cos(a), sin(a)) * uGear.x * .58) < uGear.x * .17;
    return hole ? vec3(.267, .242, .13) : vec3(.84, .775, .456);
  }
  if (id == WIRE) { gloss = .45; return vec3(.72, .015, .02); }
  if (id == COPPER) {
    // Vários fiozinhos torcidos
    gloss = .85; mirror = .15;
    return vec3(.86, .4, .17) * (.7 + .3 * sin((p.x + p.z) * 3.2 + p.y * 4.));
  }
  if (id == CHARGER || id == BATTERY) {
    // Impresso só no que olha para a frente; a pilha é redonda, e o rótulo dá a volta nela
    vec4 ink = texture(uLabel, vec2(inModule(p.x) / (2. * uCharger.x) + .5, p.y / uCharger.y));
    if (id == CHARGER) { gloss = .3; if (n.z < .7) ink.a = 0.; }
    else { gloss = .7; mirror = .04; }
    return mix(vec3(.022, .022, .026), pow(ink.rgb, vec3(2.2)), ink.a);
  }
  if (id == LOOSE_BATTERY) {
    gloss = .7; mirror = .04;
    vec3 b = fromBattery(p, looseBattery(p));
    // O polo negativo é de metal
    if (b.y < .8) return vec3(.55, .54, .52);
    // O rótulo é o da primeira pilha do carregador. Atrás, só as cores dela
    float side = b.z > 0. ? b.x : sign(b.x) * uBattery.x * .97;
    vec4 ink = texture(uLabel, vec2((uBatteries[0] + side) / (2. * uCharger.x) + .5, (b.y + uBattery.z) / uCharger.y));
    return pow(ink.rgb, vec3(2.2));
  }
  if (id == PUMP) {
    gloss = .4; mirror = .03;
    vec3 q = vec3(inModule(p.x), p.yz) - PUMP_AT;
    // A etiqueta, na frente, em cima dos frisos
    vec2 u = (q.xy - vec2(-2., 59.)) / vec2(40., 18.6) + .5;
    if (n.z > .5 && q.x < 19. && u == clamp(u, 0., 1.)) return waterPrint(2, u).rgb;
    return vec3(.028, .028, .032);
  }
  if (id == FILTER) {
    gloss = .85;
    vec3 q = vec3(inModule(p.x), p.yz) - FILTER_AT;
    if (n.y > .7 && q.y < FILTER_WATER + 2.) return vec3(.3, .27, .17);
    return filterColor(q, max(length(q.xz), 1.));
  }
  if (id == HOSE) {
    gloss = .9;
    // Até o filtro, a água vai suja; dali em diante, limpa
    float x = inModule(p.x);
    bool dirty = p.y > 100. && x < uStation[5] + 20.;
    return (dirty ? vec3(.44, .34, .14) : vec3(.2, .5, .66)) * mix(.75, 1.5, smoothstep(.2, .9, n.y));
  }
  if (id == STICK) {
    gloss = .12;
    // A cadeira do depósito: a madeira clara, sem o letreiro do filtro
    if (room == 7) return vec3(.72, .53, .32) * (.84 + .24 * noise(vec2(p.x + p.z, p.y) * .5) * noise(p.xy * vec2(.9, .1)) + .08 * n.y);
    vec3 q = vec3(inModule(p.x), p.yz) - FILTER_AT;
    bool lying = abs(q.y - uStation[8]) < 4.6 || abs(q.y - 16.) < 4.6;
    vec3 c = vec3(.68, .5, .3) * (.86 + .22 * noise(lying ? q.xy * vec2(.05, 1.1) : q.xy * vec2(1.1, .05)));
    if (n.z > .7 && q.z > 0. && abs(q.y - uStation[8]) < 4.3) {
      vec4 ink = waterPrint(1, vec2(q.x / (2. * (uStation[7] + 9.)) + .5, (q.y - uStation[8]) / 8.6 + .5));
      c = mix(c, ink.rgb, ink.a);
    }
    return c;
  }
  if (id == BRONZE) {
    gloss = .6; mirror = .08;
    // Escurecido em manchas, e polido onde a mão e a chave esbarram
    float old = fbm(p.xy * .16 + p.z * .11);
    return mix(vec3(.2, .11, .05), vec3(.6, .36, .15), smoothstep(.25, .62, old)) * (.88 + .24 * noise(p.xy * 1.1));
  }
  if (id == BOTTLE || id == BOOTH) {
    gloss = .95;
    vec3 q = fromBottle(p);
    float r = uStation[17], tall = uStation[18], v = clamp(q.x / max(length(q.xz), 1.), -1., 1.), cut = 1.;
    if (id == BOOTH) {
      // Por dentro, a parede aparece através do plástico, mais escura
      if (q.y < uToilet[5] + 5.2 && length(q.xz) < r - bottleWaist(q) - SHELL + .6) {
        gloss = .3;
        return tiles(vec2(q.x * -.8 + 60., q.y)) * vec3(.38, .5, .58);
      }
      // A placa da porta
      vec2 sign_ = vec2(q.x, q.y - uToilet[9]) / vec2(uToilet[10], uToilet[11]);
      if (q.z > 0. && max(abs(sign_.x), abs(sign_.y)) < 1.) { gloss = .5; return waterPrint(3, sign_ * .5 + .5).rgb; }
      // O corte em volta da porta
      if (q.z > 0.) cut -= .5 * smoothstep(.9, .3, abs(max(abs(q.x) - uToilet[4], q.y - uToilet[5])));
    }
    // O rótulo dá a volta na garrafa
    if (abs(q.y - LABEL.x) < LABEL.y && n.z > -.2) { gloss = .5; return cut * waterPrint(0, vec2(q.x / (2. * r) + .5, (q.y - LABEL.x) / (2. * LABEL.y) + .5)).rgb; }
    // Quase sem cor: a parede aparece torta através da água, com veios claros e escuros
    vec3 c = tiles(vec2(q.x * -.8 + 60., q.y)) * vec3(.86, 1.02, 1.12);
    float swirl = noise(vec2(q.x * .055, q.y * .035) + 11.) + .4 * noise(q.xy * .12 + 30.);
    float vein = abs(fract(swirl * 3.) - .5) * 2.;
    float low = smoothstep(LABEL.x, LABEL.x - 30., q.y);
    c += vec3(.12, .135, .14) * smoothstep(.45, 1., vein) * mix(.35, 1., low);
    c *= 1. - vec3(.2, .13, .08) * smoothstep(.5, .0, vein) * mix(.3, 1., low);
    // A linha da água, no gargalo, e as gotinhas do lado de fora
    if (q.y > tall - 30.) c = mix(c, vec3(.6, .68, .72), .35);
    c += .25 * smoothstep(1.3, .4, abs(q.y - tall + 30.));
    vec2 dew = q.xy / 5.5, k = floor(dew);
    c += .22 * step(.72, hash(k + 21.)) * smoothstep(.22, .1, length(dew - k - .3 - .4 * vec2(hash(k), hash(k + 4.))));
    // O plástico escurece perto da beirada, e só ela clareia
    c *= 1. - vec3(.4, .3, .2) * smoothstep(.55, .88, abs(v)) * smoothstep(1., .92, abs(v));
    return throughPlastic(c, v) * cut;
  }
  if (id == BADGE) {
    gloss = .4;
    vec3 g = vec3(inModule(p.x), p.yz) - STOVE_AT;
    vec2 u = vec2(g.x, g.y - BADGE_FRONT.x) / BADGE_FRONT.y * vec2(.5, .5 * BADGE_RATIO) + .5;
    return n.z > .6 ? pow(texture(uBadge, clamp(u, .003, .997)).rgb, vec3(2.2)) : vec3(.011, .011, .012);
  }
  if (id == CALENDAR) {
    gloss = .3;
    vec2 u = (p.xy - CALENDAR_AT.xy) / (2. * CALENDAR_SIZE.xy) + .5;
    return n.z > .5 ? pow(texture(uCalendar, clamp(u, .003, .997)).rgb, vec3(2.2)) : vec3(.6, .58, .52);
  }
  if (id == RULER) {
    gloss = .3;
    vec3 k = p - vec3(uWall.z, SHELF_LOW, BACK);
    vec3 c = vec3(.72, .5, .22) * (.85 + .22 * noise(p.xy * vec2(.06, 1.4) + p.z * .9));
    // Os riscos de centímetro e de meio centímetro, a partir da beirada da frente
    float half_ = abs(fract(k.x / uCm * 2.) - .5), whole = abs(fract(k.x / uCm) - .5);
    float reach = SHELF_SIZE.y - k.z;
    bool mark = (half_ > .42 && reach < 4.) || (whole > .46 && reach < 8.);
    return n.y > .7 && mark ? vec3(.07, .05, .04) : c;
  }
  if (id == WATCH) {
    gloss = .85; mirror = .12;
    vec3 k = fromWatch(p);
    // Fora do aro e nos lados, o dourado liso
    return n.z > .6 && length(k.xy) < WATCH_SIZE.x ? pow(texture(uWatch, k.xy / (2. * WATCH_SIZE.x) + .5).rgb, vec3(2.2)) : vec3(.74, .46, .14);
  }
  if (id == SPOOL) {
    gloss = .3;
    vec3 t = vec3(inModule(p.x), p.yz) - vec3(uTable.x, 0, uTable.y);
    vec3 c = vec3(.72, .5, .28) * (.8 + .3 * noise(vec2(t.x * .9, t.z * .12 + t.y * .5)));
    // Em cima, o furo do meio e o selo de papel em volta dele
    float r = length(t.xz);
    if (n.y > .5 && t.y > 10.) {
      if (r < 3.2) return vec3(.03, .02, .015);
      if (r < 10.5) c = r > 8.6 && r < 9.6 ? vec3(.6, .03, .03) : vec3(.82, .76, .62);
    }
    return c;
  }
  // Uma volta de linha a cada meio milímetro sumiria: aqui elas são mais grossas
  if (id == THREAD) { gloss = .35; return vec3(.03, .3, .22) * (.72 + .4 * cos((p.y + .02 * p.x) * 4.2)); }
  if (id == CORK) {
    gloss = .12;
    vec3 c = fromStool(vec3(inModule(p.x), p.yz));
    vec2 u = n.y > .5 ? c.xz : vec2(atan(c.z, c.x) * uStool.x, c.y);
    vec3 col = vec3(.66, .43, .23) * (.82 + .3 * noise(u * .5) + .12 * noise(u * 2.));
    // Os poros da cortiça, compridos e deitados
    col *= 1. - .55 * smoothstep(.66, .8, noise(u * vec2(.55, 1.5) + 7.));
    // Em cima, a mancha do vinho, até perto da beirada
    if (n.y > .5) col = mix(col, vec3(.3, .05, .1), .6 * (1. - smoothstep(6.5, 9., length(c.xz) + 1.6 * noise(u * .6))));
    return col;
  }
  if (id == EXHAUST) {
    gloss = .7; mirror = .12;
    bool back = p.z < BACK + uExhaustSize.z + 2.;
    vec2 u = fromExhaust(p, back).xy / (2. * uExhaustSize.y) + .5;
    // Pintado só no que olha para a frente; os lados são de aço liso
    vec3 c = (back ? n.z : abs(n.x)) > .5 ? pow(texture(uExhaust, clamp(u, .003, .997)).rgb, vec3(2.2)) : vec3(.24, .26, .27);
    return c * (.9 + .18 * noise(p.xy * .35));
  }
  if (id >= COOLER && id <= POPCORN) {
    vec3 q = vec3(inModule(p.x), p.yz);
    if (id == COOLER) {
      gloss = .55;
      vec3 k = q - FRIDGE_AT;
      // Por dentro, o forro azulado
      bool inside = abs(k.x) < uKitchen[1] - 6. && k.y > 8. && k.y < uKitchen[2] - 6. && k.z < uKitchen[3] - 1.5;
      if (inside) { gloss = .3; return vec3(.34, .53, .66) * (.92 + .1 * noise(k.xy * .1)); }
      vec3 c = vec3(.74, .75, .76);
      // A emenda da casca, e as grades de ar do lado
      if (abs(k.z - uKitchen[3] + 14.) < .6 && abs(n.z) < .5) c *= .55;
      if (abs(n.x) > .7 && k.y < 62. && k.y > 14. && k.z < 8.) c *= mix(.45, 1., smoothstep(-.1, .5, cos(k.y * 1.5)));
      return c;
    }
    if (id == TRAY) { gloss = .4; return vec3(.03, .032, .036); }
    if (id == GELPACK) { gloss = .6; return vec3(.02, .16, .55) * (.8 + .5 * noise(q.xy * .12)); }
    if (id == ICE) { gloss = .95; return mix(vec3(.5, .68, .78), vec3(.85, .93, .96), smoothstep(.35, .7, fbm(q.xy * .16 + q.z * .1))); }
    if (id == GRIDDLE) {
      gloss = .4; mirror = .01;
      // Antiaderente escuro, com as ranhuras gastas e a gordura tostada
      vec3 c = vec3(.045, .045, .049) * (.85 + .3 * noise(q.xz * vec2(.05, .8)));
      float ridge = cos((n.y > .5 ? q.z - STOVE_AT.z : q.y - (STOVE_SIZE.y + uKitchen[9] - 16. + 2.) * .5) * .95);
      c *= mix(.55, 1.5, smoothstep(-.4, .9, ridge));
      return mix(c, vec3(.2, .1, .04), .35 * smoothstep(.5, .75, fbm(q.xz * .07 + q.y * .05 + 8.)));
    }
    if (id == SANDWICH) {
      gloss = .4; mirror = .008;
      // As duas luzinhas da frente: vermelha, ligada; verde, já quente
      vec2 light = abs(q.xy - vec2(STOVE_AT.x + 44., 22.));
      if (n.z > .4 && length(light - vec2(0, 3.4)) < 1.7) { glow = q.y > 22. ? vec3(1., .05, .03) : vec3(.05, .9, .15); return vec3(.02); }
      return vec3(.011, .011, .012);
    }
    if (id == POT) {
      gloss = .85;
      // Esmaltada, azul com pintinhas claras, e a borda preta
      vec3 c = q - STOVE_AT - POT_AT - vec3(0, uKitchen[8], 0);
      if (c.y > POT_TALL - .9) return vec3(.03);
      vec2 u = vec2(atan(c.x, c.z) * 15.5, c.y) / 2.6, k = floor(u);
      float dot_ = length(u - k - .3 - .4 * vec2(hash(k), hash(k + 5.)));
      return mix(vec3(.03, .12, .36), vec3(.7, .76, .8), smoothstep(.2, .12, dot_) * step(.45, hash(k + 9.)));
    }
    // As comidas do buffet têm a cor de prontas (FOOD_COLORS, em game/mechanisms/fridgeDoor.ts); as da geladeira, a de cruas
    vec3 served = q - BUFFET_AT - vec3(0, uKitchen[15], 0);
    bool cooked = served.x > -uKitchen[14] - 2. && q.y < SHELF_LOW - 2.;
    vec2 servedCell = dishCell(served);
    served -= vec3(dishAt(servedCell), dishLift(servedCell)).xzy;
    if (id == MATCHBOX) { gloss = .3; return matchbox(q - BUFFET_AT, n); }
    if (id == DISH) {
      gloss = .85;
      vec3 b = q - BUFFET_AT;
      return vec3(.8, .81, .8) * (dishId(dishCell(b), 0.) < .5 && n.y < .6 ? .62 + .38 * smoothstep(-.7, .5, cos((b.y - uKitchen[15] - dishLift(dishCell(b))) * 3.14)) : 1.);
    }
    if (id == LETTUCE) { gloss = .35; return mix(vec3(.2, .52, .04), vec3(.62, .88, .2), fbm(q.xz * .45 + q.y * .5)); }
    if (id == BROCCOLI) return n.y < -.2 ? vec3(.3, .44, .12) : (cooked ? vec3(.06, .24, .035) : vec3(.09, .32, .05)) * (.7 + .7 * noise(q.xz * 1.6 + q.y));
    if (id == CARROT) {
      gloss = .3;
      if (!cooked) return vec3(.86, .3, .03) * (.88 + .2 * noise(q.xz * .6 + q.y));
      vec3 k = sliceAt(served, 0.);
      for (int i = 1; i < 4; i++) { vec3 o = sliceAt(served, float(i)); if (abs(o.z) < abs(k.z)) k = o; }
      float r = length(k.xy);
      // O miolo mais claro, e a beirada tostada
      vec3 c = mix(vec3(.98, .4, .06), vec3(.8, .22, .025), smoothstep(3.4, 4.2, r));
      return mix(c, vec3(.34, .1, .015), .7 * smoothstep(6.6, 8.6, r + noise(k.xy * .7))) * (.9 + .2 * noise(k.xy * .5));
    }
    if (id == SHAKER) {
      gloss = .95;
      bool pepper = p.x > 0. && uLeds[2] < 4000.;
      float full = uKitchen[19] * .56, v = clamp((p.x - (pepper ? uLeds[2] : uLeds[1]) - uKitchen[21]) / uKitchen[18], -1., 1.);
      vec3 inside = p.y > full + 2. * noise(p.xz * .2) ? metro(p.xy) * .85
        : pepper ? pebbles(p.xy, 2., vec3(.13, .09, .06)) : vec3(1.05) * (.86 + .2 * noise(p.xy * 1.8));
      return throughPlastic(inside, v);
    }
    if (id == CHEESE) {
      gloss = .3;
      vec3 c = mix(vec3(.85, .52, .08), vec3(.55, .28, .03), smoothstep(.68, .74, noise(q.xy * .5 + q.z * .5)));
      return cooked ? mix(c * vec3(1.05, .8, .5), vec3(.4, .15, .02), .75 * smoothstep(.45, .8, noise(q.xz * .45 + q.y * .3))) : c;
    }
    if (id == EGG) {
      gloss = .6;
      vec3 o = q - STOVE_AT - vec3(-29., uKitchen[8], -15.);
      if (length(o.xz - vec2(2., 1.)) < 7.3) return vec3(.95, .48, .02);
      return mix(vec3(.88, .87, .82), vec3(.5, .27, .09), smoothstep(14., 19., length(o.xz)) * .7);
    }
    if (id == SAUSAGE) {
      gloss = .5;
      if (!cooked) return n.y > .7 ? mix(vec3(.72, .3, .22), vec3(.32, .12, .06), smoothstep(.5, .7, noise(q.xz * .4))) : vec3(.5, .1, .06);
      vec3 k = flatAt(served, 0.);
      for (int i = 1; i < 4; i++) { vec3 o = flatAt(served, float(i)); if (abs(o.z) < abs(k.z)) k = o; }
      vec3 c = mix(vec3(.78, .22, .13), vec3(.42, .1, .05), smoothstep(.5, .75, noise(k.xy * .5)));
      return mix(c, vec3(.36, .06, .03), smoothstep(6.6, 7.4, length(k.xy)));
    }
    if (id == TOMATO) {
      gloss = .85;
      if (cooked) {
        vec3 k = tomatoAt(served, 0.);
        for (int i = 1; i < 3; i++) { vec3 o = tomatoAt(served, float(i)); if (length(o) < length(k)) k = o; }
        // O cabinho em estrela, e a pele que murchou no calor
        float star = 2.6 + 1.7 * cos(atan(k.z, k.x) * 5.);
        return k.y > 0. && length(k.xz) < star ? vec3(.12, .32, .05) : mix(vec3(.72, .06, .025), vec3(.36, .03, .015), smoothstep(.55, .8, noise(k.xy * .5 + k.z * .4)));
      }
      vec3 r = p - vec3(uWall.z, SHELF_LOW, BACK);
      if (abs(r.x) < SHELF_SIZE.x && r.y > -2.) {
        bool upper = r.y > SHELF_HIGH - SHELF_LOW - 2.;
        r -= upper ? vec3(26., SHELF_HIGH - SHELF_LOW, 12.) : r.x < -20.3 ? vec3(-29., 0, 13.) : vec3(-11.6, 0, 11.);
        return r.y > 9. && length(r.xz) < 2.4 + 1.6 * cos(atan(r.z, r.x) * 5.) ? vec3(.1, .3, .05) : vec3(.72, .04, .02);
      }
      vec2 k = q.xz - FRIDGE_AT.xz;
      return q.y > 25. && min(length(k - vec2(6.4, 11.)), length(k - vec2(17., -2.))) < 3. ? vec3(.1, .3, .05) : vec3(.72, .04, .02);
    }
    if (id == POPCORN) return mix(vec3(.9, .83, .6), vec3(.72, .4, .08), .8 * smoothstep(.55, .75, noise(q.xy * .45 + q.z * .3)));
    return vec3(.5);
  }
  if (id == PVC) { gloss = .5; return vec3(.27, .115, .055) * (.88 + .22 * fbm(p.xy * .09)); }
  if (id == CHARGING) { glow = vec3(.06, .95, .16); return vec3(.02); }
  if (id == LED) {
    // Acesa: brilha por conta própria, mais forte no meio do que na aba
    float tip = smoothstep(H - 4., H - 9., p.y);
    glow = mix(vec3(.3, .4, .62), vec3(1.25, 1.4, 1.6), tip) * (.45 + .55 * max(n.z, -n.y));
    return vec3(.05);
  }
  if (id == BASIN) {
    gloss = .7;
    vec3 g = vec3(inModule(p.x), p.yz) - FOUNTAIN_AT;
    // Por dentro, a água, e a borda de plástico em volta dela
    if (length(g.xz) < uStation[26] - 2.2 && g.y > uStation[28] - 4.) return g.y < uStation[28] - 2.4 ? vec3(.3, .58, .72) : vec3(.02, .09, .55);
    // Por fora, as mesmas ranhuras da tampa da garrafa e, perto da borda, o anel do lacre
    float seal = uStation[28] - 3.6;
    vec3 c = vec3(.012, .06, .5);
    if (g.y < seal && abs(n.y) < .5) c *= .8 + .35 * cos(atan(g.x, g.z) * 30.);
    return c * (1. - .65 * smoothstep(.7, .2, abs(g.y - seal)));
  }
  if (id == METAL) { gloss = .9; mirror = .35; return vec3(.55, .54, .52); }
  if (id == BLACK) { gloss = .45; mirror = .05; return vec3(.035, .03, .045); }
  if (id == GRAVEL) {
    gloss = .3;
    float h = hash(floor(p.xy / 11.) + 4.);
    return h < .3 ? vec3(.5, .42, .32) : h < .6 ? vec3(.16, .36, .38) : h < .8 ? vec3(.6, .55, .48) : vec3(.3, .24, .2);
  }
  return vec3(.5);
}

struct Light { vec3 at; vec3 tint; float reach; };
Light lightAt(int i) {
  if (room == LOOSE) {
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
  vec3 ambient = room < LOOSE ? uAmbient : vec3(.34, .38, .42);
  vec3 sum = base * ambient * ao * (.75 + .25 * n.y) * 1.15;
  for (int i = 0; i < 3; i++) {
    Light l = lightAt(i);
    vec3 d = l.at - p;
    float len = length(d);
    d /= len;
    float fall = 1. / (1. + (len * len) / (l.reach * l.reach) * 1.6);
    float nl = max(dot(n, d), 0.);
    // As LEDs, junto ao teto, são luzes pequenas: a sombra fica mais nítida quanto mais longe se está
    float soft = room < LOOSE && l.at.y > H - 30. ? max(9., len / 12.) : 9.;
    float sh = full && nl > 0. ? shadowTo(p + n * .5, d, len - 16., soft) : 1.;
    sum += base * l.tint * nl * fall * sh * mix(.6, 1., ao) * 1.5;
    vec3 h = normalize(d - rd);
    sum += l.tint * gloss * pow(max(dot(n, h), 0.), mix(12., 90., gloss)) * sh * fall * .7;
  }
  return sum + glow;
}

/** Cor e cobertura de um raio. */
vec4 trace(vec2 at) {
  room = min(uPiece, LOOSE);
  // Um andar vai do teto (H) até embaixo do piso (-SLAB). O cascalho é avulso.
  float top = uPiece == PEBBLES ? 0. : H;
  // Na borda da frente, onde a profundidade do jogo é 0, a foto sai em tamanho real
  vec3 target = vec3(at.x - uSize.x * .5, top - at.y, uAisle + FRONT);
  vec3 ro = vec3(uEye, 900. + uAisle + FRONT), rd = normalize(target - ro);
  if (uPiece >= LOOSE) {
    // Embaixo do vidro já é o alto do elevador do andar de baixo: sem isto, o cano sairia na sombra do vidro
    if (uPiece != PEBBLES && target.y < BOARD - SLAB) target.y += H + SLAB;
    // Sem perspectiva: estas peças se emendam uma na outra
    rd = vec3(0, 0, -1.);
    ro = target - rd * EYE_Z;
  }

  float id, start = (uPiece >= LOOSE ? EYE_Z - 60. : 900. - 8.) / -rd.z;
  float far = uPiece == PIPE_FRONT ? 700. : 1500.;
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
  vec3 haze = room < LOOSE ? vec3(.05, .08, .19) : vec3(.04, .1, .12);
  c = mix(c, haze, .22 * smoothstep(uAisle, BACK, p.z));
  if (uPiece == PIPE_FRONT) {
    // Plástico opaco, com um reflexo comprido
    c += id == BLACK ? 0. : smoothstep(4., 1., abs(p.x + 24.)) * .12;
    c *= mix(1., .55, smoothstep(.6, 1., abs(p.x) / PIPE));
  }
  // O interior, visto pela entrada, é escuro
  if (uPiece == SHAFT && length(p.xz) < PIPE + 1. && p.y > -1.) c *= .09;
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
  vec3 haze = vec3(.05, .08, .19);
  return film(mix(c, haze, .22 * smoothstep(uAisle, BACK, p.z)));
}

void main() {
  room = min(uPiece, LOOSE);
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
