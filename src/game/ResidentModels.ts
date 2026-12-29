import type { Look, Resident } from '../sim/types';
import type { ClothesId, Outfit } from '../sim/wardrobe';
import type { Actor } from './Actor';
import { CHARACTER_SCALE, SELECTION_COLOR } from './characters';
import {
  createBuffer, createProgram, loadBinary, loadImage, PROJECT, useAttributes, useProgram, type Program, type View,
} from './gl';
import { GARMENTS, underwear, WAISTBAND } from './garments';
import { MATERIALS as M, POSITION_SCALE, VERTEX_BYTES } from './modelFormat';
import { FACES, figureOf, FIGURES, footOf } from './poses';
import { PIPE_RADIUS } from './rooms';
import { boneIndex, BONES, bonesOf, faceOf, type Bone } from './skeleton';
import { CHARTS, CLOTH_LIFT, LOOSE_MAX, REGIONS } from './skinLayout';

const VERTEX = `
  attribute vec3 aPoint;
  attribute vec2 aBones;
  attribute vec3 aNormal;
  attribute vec4 aSurface;  // peso do 1º osso, luz nas dobras, material + 16 x parte do corpo, altura nela
  attribute float aLoose;   // quanto um pano largo se afasta deste ponto
  attribute vec2 aSkin;     // lugar na skin
  uniform vec4 uBones[${BONES.length * 3}];
  uniform vec4 uPlace;      // x, y e profundidade dos pés; escala
  uniform vec2 uTurn;       // cosseno e seno do giro
  uniform vec3 uPartScale;
  uniform float uInflate;   // engorda, para o contorno
  uniform vec4 uTop;        // camisa: folga, fim da manga e barra; 0 = sem camisa
  uniform vec2 uBottom;     // calça: folga e fim da perna
  varying vec3 vLocal;
  varying vec3 vNormal;
  varying vec3 vSurface;    // luz nas dobras, material, x no mapa
  ${PROJECT}
  vec3 follow(float bone, vec4 p) {
    int i = int(bone + .5) * 3;
    return vec3(dot(uBones[i], p), dot(uBones[i + 1], p), dot(uBones[i + 2], p));
  }
  vec3 turn(vec3 p) { return vec3(uTurn.x * p.x + uTurn.y * p.z, p.y, uTurn.x * p.z - uTurn.y * p.x); }
  varying vec2 vSkin;
  /** Quanto a roupa engorda o corpo neste ponto: é o que dá volume a uma skin. */
  float cloth() {
    float part = floor(aSurface.z / 16.), height = aSurface.w / 255.;
    if (part < .5) return 0.;
    float loose = aLoose * ${LOOSE_MAX}.;
    if (part < ${REGIONS.torso}.5) {
      float y = mix(${CHARTS.torso.top.toFixed(1)}, ${CHARTS.torso.bottom.toFixed(1)}, height);
      // Perto da gola, o pano encosta.
      if (y > -uTop.z && uTop.w > .5) return loose * uTop.x * smoothstep(17., 11., y);
      return y < ${WAISTBAND.toFixed(1)} ? .45 * uBottom.x : 0.;
    }
    if (part < ${REGIONS.arm}.5) {
      float t = mix(${CHARTS.arm.top}, ${CHARTS.arm.bottom}, height);
      // A manga abre em direção à barra.
      return t < uTop.y ? loose * uTop.x * (.7 + t) : 0.;
    }
    float t = mix(${CHARTS.leg.top}, ${CHARTS.leg.bottom}, height);
    return t < uBottom.y ? loose * uBottom.x : 0.;
  }
  void main() {
    vLocal = aPoint * uPartScale / ${POSITION_SCALE}.;
    vSkin = aSkin;
    float weight = aSurface.x / 255.;
    vec4 rest = vec4(vLocal + aNormal * vec3(1., ${CLOTH_LIFT}, 1.) * cloth(), 1.), normal = vec4(aNormal, 0.);
    vec3 p = mix(follow(aBones.y, rest), follow(aBones.x, rest), weight);
    vNormal = turn(mix(follow(aBones.y, normal), follow(aBones.x, normal), weight));
    p = turn(p) + normalize(vNormal + 1e-4) * uInflate;
    vec3 at = uPlace.xyz + vec3(p.x, -p.y, -p.z) * uPlace.w;
    vSurface = vec3(aSurface.y / 255., mod(aSurface.z, 16.), at.x);
    gl_Position = project(at, at.z);
  }`;

// O rosto é pintado aqui: olhos e boca se mexem sem precisar de malha nem de textura. O lugar dos
// olhos (EYE_AT, EYE_R e lidEdge) é o mesmo de tools/bake/shader.glsl, que modela as pálpebras.
const FRAGMENT = `
  precision mediump float;
  uniform vec3 uSkin, uHair, uCloth;
  uniform sampler2D uTopSkin, uBottomSkin;
  uniform vec3 uTopColor, uBottomColor;
  uniform float uFemale, uBrowTilt, uBrowY;
  uniform float uLaces;        // tênis: distância do pé ao meio do corpo; 0 = sem cadarço
  uniform float uFace[5];      // olho aberto, sorriso, boca aberta, olhar x e y
  uniform vec3 uHeadScale;
  uniform vec3 uLight[7];      // ver roomLights.ts
  uniform vec4 uPlain;         // cor única (contorno e silhueta) quando a opacidade é > 0
  uniform vec2 uStrip;         // meio e meia largura da faixa em que aparece
  varying vec3 vLocal;
  varying vec3 vNormal;
  varying vec3 vSurface;
  varying vec2 vSkin;

  const vec3 EYE_AT = vec3(3.75, .2, 6.1);
  const float EYE_R = 2.55;
  bool is(float id) { return abs(vSurface.y - id) < .5; }
  float lidEdge(float x) {
    return mix(-EYE_R, EYE_R * .62, uFace[0]) + uBrowTilt * x * .16 * step(.2, uFace[0]) - .11 * x * x * uFace[0];
  }
  /**
   * Cílios. Com o olho aberto, a pálpebra é da malha do rosto; fechando, passa a ser da malha do
   * olho. Por isso as duas pintam esta linha.
   */
  bool isLash(vec3 e) {
    float width = .2 + .16 * uFemale;
    if (uFace[0] < .1) return abs(e.y + 1.05 - e.x * e.x * .1) < width && abs(e.x) < 2.2;
    float above = e.y - lidEdge(e.x);
    return above > -.1 && above < width;
  }

  /** Cor do rosto: 'dye' diz se ela multiplica a cor da pele. */
  vec3 face(vec3 q, out bool dye, inout float gloss) {
    dye = false;
    if (q.z > 2.) {
      vec3 e = vec3(abs(q.x), q.yz) - EYE_AT;
      if (e.z > 0. && length(e) < EYE_R + .7 && isLash(e)) return vec3(.1, .06, .05);
      float curve = q.y + 6.3 - uFace[1] * (q.x * q.x * .09 - .3);
      if (uFace[2] > .05) {
        vec2 o = vec2(q.x / 2.5, (q.y + 6.4 - uFace[1] * q.x * q.x * .05) / (.35 + uFace[2] * 1.7));
        if (dot(o, o) < 1.) {
          gloss = .1;
          if (o.y > .4 && uFace[1] > .3) return vec3(.95, .93, .9);
          return o.y < -.35 ? vec3(.7, .25, .25) : vec3(.22, .05, .06);
        }
        if (dot(o, o) < 1.5) { dye = true; return vec3(.86, .6, .57); }
      } else if (abs(q.x) < 2.7) {
        // Dois lábios, com a linha da boca entre eles
        float taper = 1. - q.x * q.x / 7.3;
        dye = true;
        if (abs(curve) < .07 + .12 * taper) return vec3(.45, .26, .25);
        float full = mix(.8, 1.05, uFemale);
        if (curve > -1.15 * taper * full && curve < .8 * taper * full) {
          return mix(vec3(.88, .66, .62), vec3(.86, .52, .52), uFemale);
        }
      }
    }
    dye = true;
    vec2 cheek = vec2(abs(q.x) - 5.4, q.y + 3.);
    float front = smoothstep(4., 8., q.z);
    vec3 tint = mix(vec3(1), vec3(1., .8, .76), front * .3 * exp(-dot(cheek, cheek) * .14));
    return mix(tint, vec3(1., .88, .85), .4 * smoothstep(2.2, .6, length(q - vec3(0, -2.8, 10.8))));
  }

  /** Sobrancelha: um arco que afina para fora. */
  float brow(vec3 q) {
    float t = (abs(q.x) - 1.6) / 4.8;
    if (q.z < 2. || t < 0. || t > 1.) return 0.;
    float middle = uBrowY + uBrowTilt * (t - .55) * .9 + .9 * sin(t * 2.4) - .5;
    float thick = mix(.62, .4, uFemale) * (1. - .7 * t * t);
    return .85 * smoothstep(thick + .18, thick - .18, abs(q.y - middle)) * smoothstep(0., .08, t);
  }

  vec3 eye(vec3 q, out bool dye, inout float gloss) {
    vec3 e = vec3(abs(q.x), q.yz) - EYE_AT;
    float edge = lidEdge(e.x);
    dye = false;
    if (isLash(e)) return vec3(.1, .06, .05);
    if (e.y > edge) { dye = true; return vec3(1); }
    gloss = .9;
    vec3 n = normalize(e);
    n.x *= sign(q.x);
    vec3 look = normalize(vec3(uFace[3], uFace[4], 1.));
    float a = dot(n, look);
    if (dot(n, normalize(look + vec3(-.16, .24, 0))) > .99) return vec3(1.8);
    // A pálpebra faz sombra no alto do olho.
    float shade = mix(.5, 1., smoothstep(0., 1.3, edge - e.y));
    if (a > .955) return vec3(.012);
    if (a > .81) return mix(vec3(.08, .045, .025), vec3(.3, .17, .07), smoothstep(.81, .9, a)) * shade;
    return vec3(.74, .72, .71) * shade;
  }

  /** Tinge o cinza da skin: 0,5 é a cor pura; abaixo, sombra; acima, a caminho do branco. */
  vec3 dyed(vec4 skin, vec3 tint) {
    float gray = skin.r / max(skin.a, .01);
    return gray < .5 ? tint * gray * 2. : mix(tint, vec3(1), gray * 2. - 1.);
  }

  void main() {
    if (abs(vSurface.z - uStrip.x) > uStrip.y) discard;
    if (uPlain.a > 0.) { gl_FragColor = uPlain; return; }

    vec3 base = vec3(1), color = vec3(1);
    float gloss = .05;
    bool dye = true, skin = false;
    if (is(${M.FACE}.) || is(${M.EYE}.)) {
      vec3 q = vLocal / uHeadScale;
      gloss = .12;
      base = is(${M.EYE}.) ? eye(q, dye, gloss) : face(q, dye, gloss);
      skin = dye;
      color = mix(uSkin, uHair * .6, is(${M.FACE}.) ? brow(q) : 0.);
    } else if (is(${M.SKIN}.)) {
      color = uSkin;
      vec4 lower = texture2D(uBottomSkin, vSkin), upper = texture2D(uTopSkin, vSkin);
      color = mix(color, dyed(lower, uBottomColor), lower.a);
      color = mix(color, dyed(upper, uTopColor), upper.a);
      skin = lower.a + upper.a < .5;
      gloss = skin ? .1 : .02;
    } else if (is(${M.HAIR}.)) {
      gloss = .22; color = uHair;
      // Fios: listras finas que acompanham a cabeça
      base = vec3(.92 + .08 * sin(atan(vLocal.x, vLocal.z + 1.) * 40. + vLocal.y * .5));
    } else if (is(${M.CLOTH}.)) {
      color = uCloth; gloss = .16;
      if (uLaces > 0.) {
        // Cadarço, biqueira clara e uma faixa do lado
        vec3 s = vec3(abs(vLocal.x) - uLaces - vLocal.z * .12, vLocal.yz);
        float lace = step(abs(s.x), .95) * step(.9, s.z) * step(s.z, 4.3) * step(.35, fract(s.z * 1.15 + abs(s.x) * .25)) * step(2.2, s.y);
        float toe = smoothstep(4.9, 5.1, s.z - s.x * s.x * .15);
        float stripe = step(1.2, abs(s.x)) * step(abs(s.z - .4 - s.y * .45), .5);
        color = mix(color, vec3(.95), max(max(lace, toe), stripe) * .9);
        base = vec3(1. - .22 * step(abs(s.x), 1.15) * step(.7, s.z) * step(s.z, 4.5) * step(2., s.y) * (1. - lace));
      }
    } else {
      dye = false;
      if (is(${M.SOLE}.)) base = vec3(.8, .77, .7);
      else if (is(${M.BREAD}.)) { gloss = .3; base = vec3(.78, .42, .13); }
      else if (is(${M.LEAF}.)) base = vec3(.2, .55, .08);
      else base = vec3(.22, .08, .04);
    }

    // A luz da sala, mais uma luz suave de quem olha pelo vidro, para o rosto se ler bem.
    vec3 n = normalize(vNormal);
    float ao = vSurface.x;
    // Na pele a passagem para a sombra é avermelhada, como em pele de verdade.
    vec3 wrap = skin ? vec3(.5, .24, .18) : vec3(.12);
    vec3 light = uLight[0] * (.75 + .25 * n.y) * ao * 1.15;
    vec3 shine = vec3(0);
    for (int i = 0; i < 3; i++) {
      vec3 to = uLight[1 + i * 2], tint = uLight[2 + i * 2];
      light += tint * max((vec3(dot(n, to)) + wrap) / (1. + wrap), 0.) * mix(.6, 1., ao) * 1.5;
      float s = max(dot(n, normalize(to + vec3(0, 0, 1.))), 0.);
      shine += tint * gloss * pow(s, mix(14., 90., gloss * gloss));
    }
    light += vec3(.42, .4, .38) * max(dot(n, normalize(vec3(-.35, .5, .8))), 0.) * ao;
    if (is(${M.HAIR}.)) {
      // Fios brilham em uma faixa que dá a volta na cabeça, e não em um ponto.
      vec3 strand = normalize(vec3(0, 1, 0) - n * n.y + 1e-3);
      float along = dot(strand, normalize(vec3(-.18, .35, 1.)));
      shine += light * .2 * pow(max(1. - along * along, 0.), 24.) * ao;
    }
    float rim = pow(1. - max(n.z, 0.), 3.) * max(n.y + .4, 0.) * ao;
    shine += (uLight[0] + uLight[6]) * rim * .5;

    if (dye) {
      vec3 tone = pow(min(light * min(base, 1.), 1.), vec3(1. / 2.2));
      vec3 white = clamp(shine * .8 + max(base.r - 1., 0.) * 1.6 * light, 0., 1.);
      gl_FragColor = vec4(mix(color * tone, vec3(1), white), 1.);
    } else {
      gl_FragColor = vec4(pow(clamp(base * light + shine * .6, 0., 1.), vec3(1. / 2.2)), 1.);
    }
  }`;

interface Part { first: number; count: number }
/** Peças de um arquivo, juntas em um só par de buffers. */
interface Pack { parts: Map<string, Part>; vertices: WebGLBuffer; indices: WebGLBuffer }
/** O que se precisa saber para desenhar um Red. */
export type Posed = Pick<Actor, 'x' | 'y' | 'depth' | 'yaw' | 'shaft' | 'pose' | 'light'> & {
  resident: Pick<Resident, 'personality' | 'look'>;
};
const colors = new Map<string, [number, number, number]>();
function rgb(hex: string): [number, number, number] {
  let color = colors.get(hex);
  if (!color) {
    const channel = (at: number) => parseInt(hex.slice(at, at + 2), 16) / 255;
    color = [channel(1), channel(3), channel(5)];
    colors.set(hex, color);
  }
  return color;
}

/** Modo de desenho: normal, contorno da seleção, silhueta no cano e o contorno dela. */
export type Pass = 'solid' | 'outline' | 'silhouette' | 'glow';
const PLAIN: Record<Pass, [number, number, number, number]> = {
  solid: [0, 0, 0, 0],
  outline: [...rgb(SELECTION_COLOR), 1],
  silhouette: [0.11, 0.04, 0.063, 0.5],
  glow: [...rgb(SELECTION_COLOR), 0.8],
};
const OUTLINE_WIDTH = 1.5;

/** Um osso encolhido a zero esconde a peça presa nele. */
function isShown(pose: Float32Array, bone: Bone): boolean {
  const at = boneIndex(bone) * 12;
  return Math.abs(pose[at]!) + Math.abs(pose[at + 4]!) + Math.abs(pose[at + 8]!) > 0.02;
}

/**
 * Reds em 3D. Cada um é corpo, cabeça, cabelo e pés, com cores próprias: um visual novo não gasta
 * memória. Camisa e calça são skins, imagens vestidas no corpo pela placa; o calçado é um modelo.
 * Cada roupa vem em um arquivo, só quando alguém a veste. Por isso o guarda-roupa pode crescer sem
 * pesar na abertura do jogo.
 */
export class ResidentModels {
  private readonly program: Program;
  private residents: Pack | null = null;
  /** null = ainda está chegando. */
  private readonly shoes = new Map<ClothesId, Pack | null>();
  private readonly skins = new Map<string, WebGLTexture | null>();
  private readonly loading = new Map<string, Promise<void>>();
  /** Transparente: ocupa o lugar de uma skin que falta. */
  private readonly blank: WebGLTexture;
  /** O que está ligado agora: religar à toa custa CPU. */
  private bound: Pack | null = null;
  private readonly worn: (WebGLTexture | null)[] = [null, null];

  constructor(private readonly gl: WebGLRenderingContext, private readonly onLoad: () => void) {
    this.program = createProgram(gl, VERTEX, FRAGMENT, ['aPoint', 'aBones', 'aNormal', 'aSurface', 'aLoose', 'aSkin']);
    this.blank = createSkin(gl, null);
    this.want('residents');
  }

  /** Espera tudo o que é preciso para desenhar alguém com esta roupa. */
  async ready({ top, bottom, shoes }: Outfit): Promise<void> {
    await Promise.all(['residents', `skins/${top.item}`, `skins/${bottom.item}`, `shoes/${shoes.item}`].map((name) => this.load(name)));
  }

  /** Prepara a placa para uma sequência de `draw`. Falso enquanto os modelos não chegam. */
  begin(view: View, pass: Pass): boolean {
    const { gl, program: { uniforms } } = this;
    if (!this.residents) return false;
    useProgram(gl, this.program, view);
    this.bound = null;
    this.worn.fill(null);
    gl.uniform1i(uniforms.uTopSkin!, 0);
    gl.uniform1i(uniforms.uBottomSkin!, 1);
    gl.uniform4f(uniforms.uPlain!, ...PLAIN[pass]);
    gl.uniform1f(uniforms.uInflate!, pass === 'outline' || pass === 'glow' ? OUTLINE_WIDTH : 0);
    gl.uniform2f(uniforms.uStrip!, 0, 1e6);
    return true;
  }

  /** `far`: usa o modelo de longe. `clipped`: só a parte dentro do cano. */
  draw(actor: Posed, far: boolean, clipped: boolean): void {
    const { gl, residents, program: { uniforms } } = this;
    if (!residents) return;
    const { pose } = actor;
    const { personality, look } = actor.resident;
    const figure = figureOf(look);
    gl.uniform4fv(uniforms.uBones!, bonesOf(pose));
    gl.uniform4f(uniforms.uPlace!, actor.x, actor.y, actor.depth, CHARACTER_SCALE);
    gl.uniform2f(uniforms.uTurn!, Math.cos(actor.yaw), Math.sin(actor.yaw));
    if (clipped && actor.shaft !== null) gl.uniform2f(uniforms.uStrip!, actor.shaft, PIPE_RADIUS);
    this.dress(actor, look);

    const level = far ? '-low' : '';
    gl.uniform3f(uniforms.uPartScale!, 1, 1, 1);
    this.drawPart(residents, `head-${personality}-${look.gender}${level}`);
    this.drawPart(residents, `body-${figure}${level}`);
    if (isShown(pose, 'food')) this.drawPart(residents, `food${level}`);
    gl.uniform3f(uniforms.uPartScale!, ...FACES[personality].head);
    this.drawPart(residents, `hair-${look.hairStyle}${level}`);

    gl.uniform3f(uniforms.uPartScale!, 1, 1, 1);
    const shoes = this.shoes.get(look.outfit.shoes.item);
    if (shoes) {
      const cut = GARMENTS[look.outfit.shoes.item];
      gl.uniform1f(uniforms.uLaces!, cut.kind === 'shoes' && cut.model === 'sneaker' ? footOf(FIGURES[figure]) : 0);
      this.drawPart(shoes, `${figure}${level}`);
    } else {
      this.want(`shoes/${look.outfit.shoes.item}`);
      this.drawPart(residents, `feet-${figure}${level}`);
    }
  }

  private dress({ resident: { personality }, pose, light }: Posed, look: Look): void {
    const { gl, program: { uniforms } } = this;
    const face = FACES[personality];
    const { top, bottom, shoes } = look.outfit;
    const [shirt, trousers] = [GARMENTS[top.item], GARMENTS[bottom.item]];
    gl.uniform3f(uniforms.uSkin!, ...rgb(look.skin));
    gl.uniform3f(uniforms.uHair!, ...rgb(look.hair));
    gl.uniform3f(uniforms.uCloth!, ...rgb(shoes.color));
    gl.uniform1f(uniforms.uFemale!, look.gender === 'female' ? 1 : 0);
    gl.uniform1f(uniforms.uBrowTilt!, face.browTilt);
    gl.uniform1f(uniforms.uBrowY!, face.browY);
    gl.uniform3f(uniforms.uHeadScale!, ...face.head);
    gl.uniform1fv(uniforms.uFace!, faceOf(pose));
    gl.uniform3fv(uniforms.uLight!, light);

    const [upper, lower] = [this.skinOf(top.item), this.skinOf(bottom.item)];
    if (upper && lower && shirt.kind === 'top' && trousers.kind === 'bottom') {
      this.wear(0, upper);
      this.wear(1, lower);
      gl.uniform3f(uniforms.uTopColor!, ...rgb(top.color));
      gl.uniform3f(uniforms.uBottomColor!, ...rgb(bottom.color));
      gl.uniform4f(uniforms.uTop!, shirt.fit, shirt.sleeve || -1, shirt.hem, 1);
      gl.uniform2f(uniforms.uBottom!, trousers.fit, trousers.leg);
    } else {
      // Até a roupa chegar, aparece a de baixo.
      this.wear(0, this.blank);
      this.wear(1, this.skinOf(underwear(look.gender)) ?? this.blank);
      gl.uniform3f(uniforms.uBottomColor!, ...rgb('#b9bcc6'));
      gl.uniform4f(uniforms.uTop!, 0, -1, 0, 0);
      gl.uniform2f(uniforms.uBottom!, 0, -1);
    }
  }

  private wear(unit: 0 | 1, skin: WebGLTexture): void {
    if (this.worn[unit] === skin) return;
    const { gl } = this;
    this.worn[unit] = skin;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, skin);
    // O cenário conta com a primeira.
    gl.activeTexture(gl.TEXTURE0);
  }

  private drawPart(pack: Pack, name: string): void {
    const { gl } = this;
    const part = pack.parts.get(name);
    if (!part) return;
    if (this.bound !== pack) {
      this.bound = pack;
      gl.bindBuffer(gl.ARRAY_BUFFER, pack.vertices);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, pack.indices);
      useAttributes(gl, VERTEX_BYTES, [
        [3, gl.SHORT, false, 0], [2, gl.UNSIGNED_BYTE, false, 6], [3, gl.BYTE, true, 8],
        [4, gl.UNSIGNED_BYTE, false, 11], [1, gl.UNSIGNED_BYTE, true, 15], [2, gl.UNSIGNED_SHORT, true, 16],
      ]);
    }
    gl.drawElements(gl.TRIANGLES, part.count, gl.UNSIGNED_SHORT, part.first * 2);
  }

  private skinOf(name: string): WebGLTexture | null {
    const skin = this.skins.get(name);
    if (skin === undefined) this.want(`skins/${name}`);
    return skin ?? null;
  }

  /** Pede algo que alguém usa e ainda não chegou. */
  private want(name: string): void {
    if (this.loading.has(name)) return;
    this.load(name).catch((error: unknown) => console.error(`Não foi possível carregar ${name}`, error));
  }

  /** Cada arquivo é baixado uma vez só. */
  private load(name: string): Promise<void> {
    let loaded = this.loading.get(name);
    if (!loaded) {
      loaded = this.fetch(name).then(this.onLoad);
      this.loading.set(name, loaded);
    }
    return loaded;
  }

  private async fetch(name: string): Promise<void> {
    const [folder, item] = name.split('/') as [string, string | undefined];
    if (folder === 'skins') {
      this.skins.set(item!, null);
      this.skins.set(item!, createSkin(this.gl, await loadImage(`${name}.webp`)));
      return;
    }
    const pack = this.read(await loadBinary(`models/${name}.bin`), name);
    if (item) this.shoes.set(item as ClothesId, pack);
    else this.residents = pack;
  }

  private read(file: ArrayBuffer, name: string): Pack {
    const { gl } = this;
    const [size] = new Uint32Array(file, 0, 1) as unknown as [number];
    const header = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, size))) as {
      name: string; vertices: number; indices: number;
    }[];
    const total = (key: 'vertices' | 'indices') => header.reduce((sum, part) => sum + part[key], 0);
    if (total('vertices') > 65535) throw new Error(`${name}: vértices demais para índices de 16 bits`);
    const vertices = new Uint8Array(total('vertices') * VERTEX_BYTES);
    const indices = new Uint16Array(total('indices'));
    const parts = new Map<string, Part>();
    let [at, vertex, index] = [4 + size, 0, 0];
    for (const part of header) {
      const bytes = part.vertices * VERTEX_BYTES;
      vertices.set(new Uint8Array(file, at, bytes), vertex * VERTEX_BYTES);
      const own = new Uint16Array(file, at + bytes, part.indices);
      for (let i = 0; i < own.length; i++) indices[index + i] = own[i]! + vertex;
      parts.set(part.name, { first: index, count: part.indices });
      at += bytes + Math.ceil(part.indices / 2) * 4;
      vertex += part.vertices;
      index += part.indices;
    }
    return {
      parts,
      vertices: createBuffer(gl, gl.ARRAY_BUFFER, vertices),
      indices: createBuffer(gl, gl.ELEMENT_ARRAY_BUFFER, indices),
    };
  }
}

/** Só cinza e transparência: metade da memória de uma imagem colorida. */
function createSkin(gl: WebGLRenderingContext, image: HTMLImageElement | null): WebGLTexture {
  const texture = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, texture);
  const format = gl.LUMINANCE_ALPHA;
  if (image) {
    // Cinza já multiplicado pela transparência: sem isso, a borda da roupa ganharia um risco.
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, format, format, gl.UNSIGNED_BYTE, image);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
  } else {
    gl.texImage2D(gl.TEXTURE_2D, 0, format, 1, 1, 0, format, gl.UNSIGNED_BYTE, new Uint8Array(2));
  }
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, image ? gl.LINEAR_MIPMAP_LINEAR : gl.NEAREST);
  return texture;
}
