import type { Food } from '../sim/food';
import type { Look, Resident } from '../sim/types';
import type { ClothesId, Outfit } from '../sim/wardrobe';
import type { Actor } from './Actor';
import { CARRIED_ALPHA, CHARACTER_SCALE, SELECTION_COLOR } from './characters';
import {
  createBuffer, createProgram, loadBinary, loadImage, PROJECT, useAttributes, useProgram, type Program, type View,
} from './gl';
import { GARMENTS, underwear, WAISTBAND } from './garments';
import { MATERIALS as M, POSITION_SCALE, VERTEX_BYTES } from './modelFormat';
import { CAP_LINE, figureOf, HEAD_SCALE } from './poses';
import { PIPE_RADIUS } from './rooms';
import { foodColor, PAN_COLOR } from './Kitchen';
import { BONES, bonesOf, faceOf, isShown } from './skeleton';
import { CHARTS, CUFF, LIMB, LOOSE_MAX, REGIONS } from './skinLayout';

/** Número com ponto, como o shader exige. */
const float = (value: number) => value.toFixed(3);

const VERTEX = `
  attribute vec3 aPoint;
  attribute vec2 aBones;
  attribute vec3 aNormal;
  attribute vec4 aSurface;  // peso do 1º osso, luz nas dobras, material e parte do corpo
  attribute float aLoose;   // quanto um pano largo se afasta deste ponto
  attribute vec2 aSkin;     // lugar na skin
  uniform vec4 uBones[${BONES.length * 3}];
  uniform vec4 uPlace;      // x, y e profundidade dos pés; escala
  uniform vec2 uTurn;       // cosseno e seno do giro
  uniform float uInflate;   // engorda, para o contorno
  uniform vec4 uTop;        // camisa: folga, fim da manga e barra; 0 = sem camisa
  uniform vec2 uBottom;     // calça: folga e fim da perna
  uniform float uCap;       // 1 = de touca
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
  /** Barra dobrada: um rolinho de pano, dada a distância até o fim da roupa. */
  float cuff(float d) {
    float k = (d - ${float(CUFF.height / 2)}) / ${float(CUFF.height / 2 + 0.05)};
    return sqrt(max(0., 1. - k * k * k * k));
  }
  /** Quanto a roupa engorda o corpo neste ponto: é o que dá volume a uma skin. */
  float cloth() {
    float part = aSurface.w;
    if (part < .5) return 0.;
    float loose = aLoose * ${float(LOOSE_MAX)};
    if (part < ${REGIONS.torso}.5) {
      float y = mix(${float(CHARTS.torso.top)}, ${float(CHARTS.torso.bottom)}, aSkin.y);
      // Perto da gola, o pano encosta.
      if (y > -uTop.z && uTop.w > .5) return (.18 + loose * uTop.x) * smoothstep(18., 13., y) + .22 * cuff(y + uTop.z);
      return y < ${float(WAISTBAND)} && uBottom.y > 0. ? .3 : 0.;
    }
    if (part < ${REGIONS.arm}.5) {
      float t = mix(${float(CHARTS.arm.top)}, ${float(CHARTS.arm.bottom)}, aSkin.y);
      if (t > uTop.y) return 0.;
      return .12 + loose * uTop.x + ${float(CUFF.thick)} * cuff((uTop.y - t) * ${float(LIMB.arm)});
    }
    float t = mix(${float(CHARTS.leg.top)}, ${float(CHARTS.leg.bottom)}, aSkin.y);
    if (t > uBottom.y) return 0.;
    return .12 + loose * uBottom.x * smoothstep(-.02, .15, t) + ${float(CUFF.thick)} * cuff((uBottom.y - t) * ${float(LIMB.leg)});
  }
  void main() {
    vLocal = aPoint / ${POSITION_SCALE}.;
    vSkin = aSkin;
    float weight = aSurface.x / 255.;
    if (uCap > .5 && abs(aSurface.z - ${M.HAIR}.) < .5) {
      // A touca amassa o cabelo: qualquer penteado, até o coque, cabe embaixo dela.
      vec3 q = vLocal / ${float(HEAD_SCALE)} - vec3(0., 2., -.7);
      float over = q.y + 2. - ${float(CAP_LINE.height)} - ${float(CAP_LINE.slope)} * (q.z - .7);
      float size = length(q);
      q *= mix(1., min(1., 9.9 / size), smoothstep(-4.5, -.5, over));
      vLocal = (q + vec3(0., 2., -.7)) * ${float(HEAD_SCALE)};
    }
    vec4 rest = vec4(vLocal + aNormal * cloth(), 1.), normal = vec4(aNormal, 0.);
    vec3 p = mix(follow(aBones.y, rest), follow(aBones.x, rest), weight);
    vNormal = turn(mix(follow(aBones.y, normal), follow(aBones.x, normal), weight));
    p = turn(p) + normalize(vNormal + 1e-4) * uInflate;
    vec3 at = uPlace.xyz + vec3(p.x, -p.y, -p.z) * uPlace.w;
    vSurface = vec3(aSurface.y / 255., aSurface.z, at.x);
    gl_Position = project(at, at.z);
  }`;

// O rosto é pintado aqui: olhos e boca se mexem sem precisar de malha nem de textura. As medidas são
// as da régua do rosto (HEAD_SCALE), em que a cabeça tem uns 10 de raio.
const FRAGMENT = `
  precision mediump float;
  uniform vec3 uSkin, uHair, uCloth;
  uniform sampler2D uTopSkin, uBottomSkin;
  uniform vec3 uTopColor, uBottomColor;
  uniform float uFemale;
  uniform float uFace[5];      // olho aberto, sorriso, boca aberta, olhar x e y
  uniform vec3 uLight[7];      // ver roomLights.ts
  uniform vec4 uPlain;         // cor única (contorno e silhueta) quando a opacidade é > 0
  uniform vec2 uStrip;         // meio e meia largura da faixa em que aparece
  varying vec3 vLocal;
  varying vec3 vNormal;
  varying vec3 vSurface;
  varying vec2 vSkin;

  bool is(float id) { return abs(vSurface.y - id) < .5; }
  /** 1 dentro da forma e 0 fora, com a borda macia. */
  float inside(float d) { return smoothstep(.09, -.09, d); }

  /** Cor do rosto. "skin" diz quanto ainda é pele. */
  vec3 face(vec3 q, out float skin, inout float gloss) {
    skin = 1.;
    float front = smoothstep(3., 6.5, q.z);
    // Bochechas, nariz e orelhas coradas
    vec2 cheek = vec2(abs(q.x) - 5.6, (q.y + 3.) * 1.15);
    float blush = front * .34 * exp(-dot(cheek, cheek) * .16)
      + .42 * smoothstep(2.3, .5, length(q - vec3(0, -2.2, 10.6))) + .3 * smoothstep(9.2, 10.6, abs(q.x));
    vec3 color = uSkin * mix(vec3(1), vec3(1.02, .7, .64), blush);
    if (front < .5) return color;

    // Olho: um oval alto, quase todo tomado pela íris
    vec2 e = vec2(abs(q.x) - 3.55, q.y - .35);
    float open = uFace[0];
    float top = mix(-1.4, 1.95, open) - .13 * e.x * e.x;
    float low = -1.68 + .1 * e.x * e.x;
    float oval = (length(e / vec2(1.42, 1.88)) - 1.) * 1.6;
    float ball = max(oval, max(e.y - top, low - e.y));
    // Vinco da pálpebra e sombra em volta
    color *= 1. - .16 * smoothstep(1., 0., abs(oval - .3)) * step(0., e.y) * open;
    if (open > .15) {
      vec2 g = vec2(e.x * sign(q.x) - uFace[3] * .4, e.y - .02 - uFace[4] * .5);
      // O olhar converge um pouco: os dois olham para o mesmo lugar.
      g.x += sign(q.x) * .16;
      float iris = length(g / vec2(1.2, 1.55));
      vec3 inner = mix(vec3(.035, .018, .012), vec3(.34, .17, .07), smoothstep(-.2, -1.1, g.y) * smoothstep(1., .75, iris));
      inner = mix(vec3(.93, .91, .89), inner, inside((iris - 1.) * 1.2));
      inner = mix(inner, vec3(.012), inside((length(g) - .58)));
      inner *= mix(.55, 1., smoothstep(0., .8, top - e.y));
      inner = mix(inner, vec3(1), inside(length(g - vec2(-.4, .66)) - .27));
      inner = mix(inner, vec3(.75), .7 * inside(length(g - vec2(.45, -.68)) - .16));
      float eye = inside(ball);
      color = mix(color, inner, eye);
      skin -= eye;
    }
    // Cílios: a linha da pálpebra, que engrossa para fora
    float rim = max(abs(e.y - min(top, 1.88 * sqrt(max(0., 1. - e.x * e.x / 2.1)))) - .16 - .1 * uFemale - .05 * e.x, abs(e.x) - 1.42 - .2 * uFemale);
    float lash = inside(rim);
    if (uFemale > .5) {
      // Duas pontas viradas para fora
      vec2 c = e - vec2(1.25, mix(-1.6, .85, open));
      lash = max(lash, inside(max(abs(c.y - c.x * .55) - .2 + c.x * .16, abs(c.x - .45) - .55)));
    }
    color = mix(color, vec3(.09, .05, .04), lash);
    skin *= 1. - lash;

    // Boca: um traço, que se abre
    float smile = uFace[1], wide = 2.1 + .5 * max(smile, 0.);
    float curve = q.y + 5.35 - smile * (q.x * q.x * .1 - .28);
    float mouth = inside(max(abs(curve) - .14 * (1.3 - abs(q.x) / wide), abs(q.x) - wide));
    if (uFace[2] > .05) {
      vec2 o = vec2(q.x / (1.5 + .5 * max(smile, 0.)), (curve + uFace[2] * .7) / (.25 + uFace[2] * 1.15));
      float hole = inside(length(o) - 1.);
      vec3 inner = o.y < -.3 ? vec3(.78, .3, .28) : vec3(.25, .05, .05);
      if (o.y > .45 && smile > .3) inner = vec3(.96, .94, .9);
      color = mix(color, inner, hole);
      skin *= 1. - hole;
    } else {
      // Lábio de baixo, mais rosado, e a sombra dele
      color *= mix(vec3(1), mix(vec3(.96, .82, .78), vec3(.95, .66, .64), uFemale), inside(max(abs(curve + .55) - .4 + q.x * q.x * .1, -curve - 1.1)));
      color = mix(color, uSkin * vec3(.42, .26, .24), mouth);
    }
    gloss = mix(gloss, .12, 1. - skin);
    return color;
  }

  /** Tinge o cinza da skin: 0,5 é a cor pura; abaixo, sombra; acima, a caminho do branco. */
  vec3 dyed(vec4 skin, vec3 tint) {
    float gray = skin.r / max(skin.a, .01);
    return gray < .5 ? tint * gray * 2. : mix(tint, vec3(1), gray * 2. - 1.);
  }

  void main() {
    if (abs(vSurface.z - uStrip.x) > uStrip.y) discard;
    if (uPlain.a > 0.) { gl_FragColor = uPlain; return; }

    vec3 color = vec3(1);
    float gloss = .05, skin = 0.;
    if (is(${M.FACE}.)) {
      gloss = .1;
      color = face(vLocal / ${float(HEAD_SCALE)}, skin, gloss);
    } else if (is(${M.SKIN}.)) {
      vec4 lower = texture2D(uBottomSkin, vSkin), upper = texture2D(uTopSkin, vSkin);
      color = mix(uSkin, dyed(lower, uBottomColor), lower.a);
      color = mix(color, dyed(upper, uTopColor), upper.a);
      skin = 1. - max(lower.a, upper.a);
      gloss = mix(.025, .1, skin);
    } else if (is(${M.HAIR}.)) {
      gloss = .2;
      // As dobras entre as mechas escurecem, e as pontas pegam mais luz.
      color = uHair * mix(vec3(.72, .56, .5), vec3(1.1), smoothstep(.45, .95, vSurface.x));
    } else if (is(${M.CLOTH}.)) { color = uCloth; gloss = .14; }
    else if (is(${M.SOLE}.)) color = vec3(.93, .91, .87);
    else if (is(${M.BREAD}.)) { gloss = .3; color = vec3(.89, .68, .4); }
    else if (is(${M.METAL}.)) { gloss = .8; color = vec3(.6, .62, .66); }
    else if (is(${M.LEAF}.)) color = vec3(.48, .77, .31);
    else color = vec3(.5, .31, .22);

    // A luz da sala, mais uma luz suave de quem olha pelo vidro, para o rosto se ler bem.
    vec3 n = normalize(vNormal);
    float ao = vSurface.x;
    // Na pele a passagem para a sombra é avermelhada, como em pele de verdade.
    vec3 wrap = mix(vec3(.2), vec3(.55, .27, .2), skin);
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

    vec3 tone = pow(min(light, 1.), vec3(1. / 2.2));
    // Pele na sombra fica mais quente, e não cinza.
    color *= mix(vec3(1), mix(vec3(1., .82, .74), vec3(1), smoothstep(.45, .95, tone.g)), skin);
    gl_FragColor = vec4(mix(color * tone, vec3(1), clamp(shine * .8, 0., 1.)), 1.);
  }`;

interface Part { first: number; count: number }
/** Peças de um arquivo, juntas em um só par de buffers. */
interface Pack { parts: Map<string, Part>; vertices: WebGLBuffer; indices: WebGLBuffer }
/** O que se precisa saber para desenhar um Red. */
export type Posed = Pick<Actor, 'x' | 'y' | 'depth' | 'yaw' | 'shaft' | 'pose' | 'light'> & {
  resident: Pick<Resident, 'personality' | 'look'> & { meal?: Food | null; cooked?: boolean };
  /** Quanto é maior que os outros. Só a imagem que o cursor carrega usa. */
  scale?: number;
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

/** Modo de desenho: normal, contorno da seleção, silhueta no cano, o contorno dela e a imagem que o cursor carrega. */
export type Pass = 'solid' | 'outline' | 'silhouette' | 'glow' | 'carried' | 'refused';
const PLAIN: Record<Pass, [number, number, number, number]> = {
  solid: [0, 0, 0, 0],
  outline: [...rgb(SELECTION_COLOR), 1],
  silhouette: [0.11, 0.04, 0.063, 0.5],
  glow: [...rgb(SELECTION_COLOR), 0.8],
  carried: [...rgb(SELECTION_COLOR), CARRIED_ALPHA.welcome],
  refused: [...rgb(SELECTION_COLOR), CARRIED_ALPHA.refused],
};
const OUTLINE_WIDTH = 1.5;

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
    await Promise.all(['residents', `skins/${top.item}`, `skins/${bottom.item}`, ...(shoes ? [`shoes/${shoes.item}`] : [])].map((name) => this.load(name)));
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
    gl.uniform4f(uniforms.uPlace!, actor.x, actor.y, actor.depth, CHARACTER_SCALE * (actor.scale ?? 1));
    gl.uniform2f(uniforms.uTurn!, Math.cos(actor.yaw), Math.sin(actor.yaw));
    if (clipped && actor.shaft !== null) gl.uniform2f(uniforms.uStrip!, actor.shaft, PIPE_RADIUS);
    this.dress(actor, look);

    const level = far ? '-low' : '';
    this.drawPart(residents, `head-${personality}-${look.gender}${level}`);
    this.drawPart(residents, `body-${figure}${level}`);
    if (isShown(pose, 'board')) this.drawPart(residents, `board${level}`);
    else if (isShown(pose, 'pencil')) this.drawPart(residents, `spatula${level}`);
    if (isShown(pose, 'pan')) {
      gl.uniform3f(uniforms.uCloth!, ...rgb(PAN_COLOR));
      this.drawPart(residents, `pan${level}`);
    }
    const { meal, cooked = false } = actor.resident;
    if (meal && isShown(pose, 'food')) {
      gl.uniform3f(uniforms.uCloth!, ...rgb(foodColor(meal, cooked)));
      this.drawPart(residents, `food-${meal}${level}`);
    }
    this.drawPart(residents, `hair-${look.hairStyle}${level}`);

    const { cap, shoes } = look.outfit;
    if (cap) {
      gl.uniform3f(uniforms.uCloth!, ...rgb(cap));
      this.drawPart(residents, `cap${level}`);
    }
    const pair = shoes && this.shoes.get(shoes.item);
    if (shoes && pair) {
      gl.uniform3f(uniforms.uCloth!, ...rgb(shoes.color));
      this.drawPart(pair, `${figure}${level}`);
    } else {
      if (shoes) this.want(`shoes/${shoes.item}`);
      this.drawPart(residents, `feet-${figure}${level}`);
    }
  }

  /** Só a frigideira, onde estaria nas mãos de alguém com esta pose. */
  drawPan({ x, y, depth, yaw, pose, light }: Pick<Posed, 'x' | 'y' | 'depth' | 'yaw' | 'pose' | 'light'>, far: boolean): void {
    const { gl, residents, program: { uniforms } } = this;
    if (!residents) return;
    gl.uniform4fv(uniforms.uBones!, bonesOf(pose));
    gl.uniform4f(uniforms.uPlace!, x, y, depth, CHARACTER_SCALE);
    gl.uniform2f(uniforms.uTurn!, Math.cos(yaw), Math.sin(yaw));
    gl.uniform3fv(uniforms.uLight!, light);
    gl.uniform3f(uniforms.uCloth!, ...rgb(PAN_COLOR));
    this.drawPart(residents, far ? 'pan-low' : 'pan');
  }

  /** Só a comida, sem ninguém: o modo de imagens a desenha por cima da foto de quem a segura. */
  drawFood(food: Food, cooked: boolean, pose: Float32Array, light: Float32Array): void {
    const { gl, residents, program: { uniforms } } = this;
    if (!residents) return;
    gl.uniform4fv(uniforms.uBones!, bonesOf(pose));
    gl.uniform4f(uniforms.uPlace!, 0, 0, 0, CHARACTER_SCALE);
    gl.uniform2f(uniforms.uTurn!, 1, 0);
    gl.uniform3fv(uniforms.uLight!, light);
    gl.uniform3f(uniforms.uCloth!, ...rgb(foodColor(food, cooked)));
    this.drawPart(residents, `food-${food}`);
  }

  private dress({ pose, light }: Posed, look: Look): void {
    const { gl, program: { uniforms } } = this;
    const { top, bottom, cap } = look.outfit;
    const [shirt, trousers] = [GARMENTS[top.item], GARMENTS[bottom.item]];
    gl.uniform3f(uniforms.uSkin!, ...rgb(look.skin));
    gl.uniform3f(uniforms.uHair!, ...rgb(look.hair));
    gl.uniform1f(uniforms.uCap!, cap ? 1 : 0);
    gl.uniform1f(uniforms.uFemale!, look.gender === 'female' ? 1 : 0);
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
  load(name: string): Promise<void> {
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
