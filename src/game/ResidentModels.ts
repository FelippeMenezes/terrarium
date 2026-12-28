import type { Look, Personality } from '../sim/types';
import type { Actor } from './Actor';
import { CHARACTER_SCALE } from './characters';
import {
  createBuffer, createProgram, loadBinary, PROJECT, useAttributes, useProgram, type Program, type View,
} from './gl';
import { MATERIALS as M, POSITION_SCALE, VERTEX_BYTES } from './modelFormat';
import { BODIES } from './poses';
import { STRIP_HALF } from './rooms';
import { boneIndex, BONES, bonesOf, faceOf, type Bone } from './skeleton';

const VERTEX = `
  attribute vec3 aPoint;
  attribute vec2 aBones;
  attribute vec3 aNormal;
  attribute vec3 aSurface;  // peso do 1º osso, luz nas dobras, material
  uniform vec4 uBones[${BONES.length * 3}];
  uniform vec4 uPlace;      // x, y e profundidade dos pés; escala
  uniform vec2 uTurn;       // cosseno e seno do giro
  uniform vec3 uPartScale;
  uniform float uInflate;   // engorda, para o contorno
  varying vec3 vLocal;
  varying vec3 vNormal;
  varying vec3 vSurface;    // luz nas dobras, material, x no mapa
  ${PROJECT}
  vec3 follow(float bone, vec4 p) {
    int i = int(bone + .5) * 3;
    return vec3(dot(uBones[i], p), dot(uBones[i + 1], p), dot(uBones[i + 2], p));
  }
  vec3 turn(vec3 p) { return vec3(uTurn.x * p.x + uTurn.y * p.z, p.y, uTurn.x * p.z - uTurn.y * p.x); }
  void main() {
    vLocal = aPoint * uPartScale / ${POSITION_SCALE}.;
    float weight = aSurface.x / 255.;
    vec4 rest = vec4(vLocal, 1.), normal = vec4(aNormal, 0.);
    vec3 p = mix(follow(aBones.y, rest), follow(aBones.x, rest), weight);
    vNormal = turn(mix(follow(aBones.y, normal), follow(aBones.x, normal), weight));
    p = turn(p) + normalize(vNormal + 1e-4) * uInflate;
    vec3 at = uPlace.xyz + vec3(p.x, -p.y, -p.z) * uPlace.w;
    vSurface = vec3(aSurface.y / 255., aSurface.z, at.x);
    gl_Position = project(at, at.z);
  }`;

// O rosto é pintado aqui, com as mesmas fórmulas de tools/bake/shader.glsl: olhos e boca
// se mexem sem precisar de malha nem de textura.
const FRAGMENT = `
  precision mediump float;
  uniform vec3 uSkin, uHair, uShirt;
  uniform int uKind;           // 0 guloso, 1 preguiçoso, 2 sociável, 3 ranzinza
  uniform float uChestY, uHipY, uBrowTilt;
  uniform float uFace[5];      // olho aberto, sorriso, boca aberta, olhar x e y
  uniform vec3 uHeadScale;
  uniform vec3 uLight[7];      // ver roomLights.ts
  uniform vec4 uPlain;         // cor única (contorno e silhueta) quando a opacidade é > 0
  uniform vec2 uStrip;         // meio e meia largura da faixa em que aparece
  varying vec3 vLocal;
  varying vec3 vNormal;
  varying vec3 vSurface;

  const vec3 EYE_AT = vec3(4.2, 1.2, 6.9);
  bool is(float id) { return abs(vSurface.y - id) < .5; }
  float lidEdge(float x) {
    return mix(-3.9, 3.2, uFace[0]) + uBrowTilt * x * .22 * step(.2, uFace[0]);
  }

  /** Cor do rosto: 'dye' diz se ela multiplica a cor da pele. */
  vec3 face(vec3 q, out bool dye, inout float gloss) {
    dye = false;
    vec3 e = vec3(abs(q.x), q.yz) - EYE_AT;
    if (q.z > 2.) {
      float curve = q.y + 6.7 - uFace[1] * (q.x * q.x * .11 - .7);
      if (uFace[2] > .05) {
        vec2 o = vec2(q.x / 3.7, (q.y + 7. - uFace[1] * q.x * q.x * .06) / (.4 + uFace[2] * 2.6));
        if (dot(o, o) < 1.) {
          gloss = .1;
          if (o.y > .45 && uFace[1] > .3) return vec3(1., .98, .95);
          return o.y < -.35 ? vec3(.85, .3, .3) : vec3(.28, .05, .06);
        }
      } else if (abs(q.x) < 3.9 && abs(curve) < .42) {
        dye = true;
        return vec3(.42, .25, .24);
      }
    }
    dye = true;
    vec2 cheek = vec2(abs(q.x) - 6.6, q.y + 3.6);
    float front = step(2., q.z);
    vec3 tint = mix(vec3(1), vec3(1., .72, .68), front * .75 * exp(-dot(cheek, cheek) * .16));
    return mix(tint, vec3(1., .8, .76), .6 * smoothstep(3., 1., length(q - vec3(0, -2.4, 12.))));
  }

  vec3 eye(vec3 q, out bool dye, inout float gloss) {
    vec3 e = vec3(abs(q.x), q.yz) - EYE_AT;
    float edge = lidEdge(e.x);
    dye = false;
    if (uFace[0] < .1) {
      if (abs(e.y + 1.9 - e.x * e.x * .1) < .5 && abs(e.x) < 3.3) return vec3(.12, .07, .06);
    } else if (abs(e.y - edge) < .45) return vec3(.1, .06, .05);
    if (e.y > edge) { dye = true; return vec3(1); }
    gloss = .9;
    vec3 n = normalize(e);
    n.x *= sign(q.x);
    vec3 look = normalize(vec3(uFace[3], uFace[4], 1.));
    float a = dot(n, look);
    if (dot(n, normalize(look + vec3(-.24, .3, 0))) > .984) return vec3(3.);
    if (a > .945) return vec3(.012);
    if (a > .83) return mix(vec3(.16, .07, .025), vec3(.5, .25, .08), smoothstep(.93, .84, a) * step(n.y, look.y + .1) + .15);
    return vec3(.93, .93, .95);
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
      color = uSkin;
    } else if (is(${M.SKIN}.)) {
      gloss = .12; skin = true; color = uSkin;
    } else if (is(${M.HAIR}.)) {
      gloss = .4; color = uHair;
    } else if (is(${M.BROW}.)) {
      base = vec3(.72); color = uHair;
    } else if (is(${M.SHIRT}.)) {
      color = uShirt;
      float y = vLocal.y - uChestY;
      if (uKind == 0 && y < 1. && abs(fract(y / 6.) - .5) < .17) base = vec3(1.38);
      if (uKind == 2 && vLocal.z > 0. && abs(y + 5.) < 1.6) base = vec3(1.38);
      if (uKind == 3 && abs(abs(vLocal.x) - 5.) < 1.1) { dye = false; base = vec3(.2, .13, .1); }
    } else if (is(${M.BLANKET}.)) {
      color = uShirt; base = vec3(vLocal.x < 0. ? 1.32 : 1.);
    } else {
      dye = false;
      if (is(${M.PANTS}.)) base = vLocal.y > uHipY + 1.6 ? vec3(.13, .07, .04)
        : uKind == 1 ? vec3(.085, .09, .12) : uKind == 3 ? vec3(.22, .15, .1) : vec3(.075, .13, .29);
      else if (is(${M.SHOE}.)) { gloss = .3; base = uKind == 3 ? vec3(.09, .045, .03) : uKind == 1 ? vec3(.62, .64, .68) : vec3(.6, .07, .05); }
      else if (is(${M.SOLE}.)) base = vec3(.8, .77, .7);
      else if (is(${M.BREAD}.)) { gloss = .3; base = vec3(.78, .42, .13); }
      else if (is(${M.LEAF}.)) base = vec3(.2, .55, .08);
      else if (is(${M.MEAT}.)) base = vec3(.22, .08, .04);
      else base = vec3(.88, .9, .96);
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
/** Modo de desenho: normal, contorno amarelo, silhueta no cano e o amarelo dela. */
export type Pass = 'solid' | 'outline' | 'silhouette' | 'glow';
const PLAIN: Record<Pass, [number, number, number, number]> = {
  solid: [0, 0, 0, 0],
  outline: [1, 0.886, 0.478, 1],
  silhouette: [0.11, 0.04, 0.063, 0.5],
  glow: [1, 0.886, 0.478, 0.8],
};
const OUTLINE_WIDTH = 1.5;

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

/** Um osso encolhido a zero esconde a peça presa nele. */
function isShown(pose: Float32Array, bone: Bone): boolean {
  const at = boneIndex(bone) * 12;
  return Math.abs(pose[at]!) + Math.abs(pose[at + 4]!) + Math.abs(pose[at + 8]!) > 0.02;
}

/**
 * Bonecos em 3D. Todas as peças ficam em um só par de buffers, e cada boneco é a soma de
 * corpo, cabeça e cabelo, com cores próprias. Um visual novo não gasta memória nenhuma.
 */
export class ResidentModels {
  private readonly program: Program;
  private readonly parts = new Map<string, Part>();
  private buffers: { vertices: WebGLBuffer; indices: WebGLBuffer } | null = null;

  constructor(private readonly gl: WebGLRenderingContext, onLoad: () => void) {
    this.program = createProgram(gl, VERTEX, FRAGMENT, ['aPoint', 'aBones', 'aNormal', 'aSurface']);
    loadBinary('models/residents.bin').then((file) => {
      this.read(file);
      onLoad();
    }).catch((error: unknown) => console.error('Não foi possível carregar os bonecos', error));
  }

  /** Prepara a placa para uma sequência de `draw`. Falso enquanto os modelos não chegam. */
  begin(view: View, pass: Pass): boolean {
    const { gl, program: { uniforms }, buffers } = this;
    if (!buffers) return false;
    useProgram(gl, this.program, view);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers.vertices);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers.indices);
    useAttributes(gl, VERTEX_BYTES, [
      [3, gl.SHORT, false, 0], [2, gl.UNSIGNED_BYTE, false, 6],
      [3, gl.BYTE, true, 8], [3, gl.UNSIGNED_BYTE, false, 11],
    ]);
    gl.uniform4f(uniforms.uPlain!, ...PLAIN[pass]);
    gl.uniform1f(uniforms.uInflate!, pass === 'outline' || pass === 'glow' ? OUTLINE_WIDTH : 0);
    gl.uniform2f(uniforms.uStrip!, 0, 1e6);
    return true;
  }

  /** `far`: usa o modelo de longe. `clipped`: só a parte atrás da faixa fechada do cano. */
  draw(actor: Actor, far: boolean, clipped: boolean): void {
    const { gl, program: { uniforms } } = this;
    const { pose } = actor;
    const { personality, look } = actor.resident;
    const body = BODIES[personality];
    gl.uniform4fv(uniforms.uBones!, bonesOf(pose));
    gl.uniform4f(uniforms.uPlace!, actor.x, actor.y, actor.depth, CHARACTER_SCALE);
    gl.uniform2f(uniforms.uTurn!, Math.cos(actor.yaw), Math.sin(actor.yaw));
    if (clipped && actor.shaft !== null) gl.uniform2f(uniforms.uStrip!, actor.shaft, STRIP_HALF);
    this.dress(actor, personality, look);

    const level = far ? '-low' : '';
    gl.uniform3f(uniforms.uPartScale!, 1, 1, 1);
    this.drawPart(`head-${personality}${level}`);
    if (isShown(pose, 'chest')) this.drawPart(`body-${personality}${level}`);
    if (isShown(pose, 'food')) this.drawPart(`food${level}`);
    if (isShown(pose, 'blanket')) this.drawPart(`bed${level}`);
    gl.uniform3f(uniforms.uPartScale!, ...body.head);
    this.drawPart(`hair-${look.hairStyle}${level}`);
  }

  private dress(actor: Actor, personality: Personality, look: Look): void {
    const { gl, program: { uniforms } } = this;
    const body = BODIES[personality];
    gl.uniform3f(uniforms.uSkin!, ...rgb(look.skin));
    gl.uniform3f(uniforms.uHair!, ...rgb(look.hair));
    gl.uniform3f(uniforms.uShirt!, ...rgb(look.shirt));
    gl.uniform1i(uniforms.uKind!, body.kind);
    gl.uniform1f(uniforms.uChestY!, body.hipY + body.torso - 3);
    gl.uniform1f(uniforms.uHipY!, body.hipY);
    gl.uniform1f(uniforms.uBrowTilt!, body.browTilt);
    gl.uniform3f(uniforms.uHeadScale!, ...body.head);
    gl.uniform1fv(uniforms.uFace!, faceOf(actor.pose));
    gl.uniform3fv(uniforms.uLight!, actor.light);
  }

  private drawPart(name: string): void {
    const part = this.parts.get(name);
    if (part) this.gl.drawElements(this.gl.TRIANGLES, part.count, this.gl.UNSIGNED_SHORT, part.first * 2);
  }

  /** Junta todas as peças do arquivo em um só par de buffers. */
  private read(file: ArrayBuffer): void {
    const { gl } = this;
    const [size] = new Uint32Array(file, 0, 1) as unknown as [number];
    const header = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, size))) as {
      name: string; vertices: number; indices: number;
    }[];
    const total = (key: 'vertices' | 'indices') => header.reduce((sum, part) => sum + part[key], 0);
    if (total('vertices') > 65535) throw new Error('Vértices demais para índices de 16 bits');
    const vertices = new Uint8Array(total('vertices') * VERTEX_BYTES);
    const indices = new Uint16Array(total('indices'));
    let [at, vertex, index] = [4 + size, 0, 0];
    for (const part of header) {
      const bytes = part.vertices * VERTEX_BYTES;
      vertices.set(new Uint8Array(file, at, bytes), vertex * VERTEX_BYTES);
      const own = new Uint16Array(file, at + bytes, part.indices);
      for (let i = 0; i < own.length; i++) indices[index + i] = own[i]! + vertex;
      this.parts.set(part.name, { first: index, count: part.indices });
      at += bytes + Math.ceil(part.indices / 2) * 4;
      vertex += part.vertices;
      index += part.indices;
    }
    this.buffers = {
      vertices: createBuffer(gl, gl.ARRAY_BUFFER, vertices),
      indices: createBuffer(gl, gl.ELEMENT_ARRAY_BUFFER, indices),
    };
  }
}
