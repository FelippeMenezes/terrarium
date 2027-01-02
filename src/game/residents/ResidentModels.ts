import type { Food } from '../../sim/residents/food.ts';
import type { WeaponId } from '../../sim/residents/weapons.ts';
import type { Look, Resident } from '../../sim/types.ts';
import { foodColor, PAN_COLOR } from '../mechanisms/cooking.ts';
import { PIPE_RADIUS } from '../scenery/rooms.ts';
import { type Color, hex } from '../webgl/color.ts';
import { createProgram, useAttributes, useProgram, type Program, type View } from '../webgl/gl.ts';
import type { Actor } from './Actor.ts';
import { CARRIED_ALPHA, CHARACTER_SCALE, RED_COLOR, SELECTION_COLOR } from './characters.ts';
import { GARMENTS, underwear, UNIFORM_COLOR, UNIFORM_SKIN } from './garments.ts';
import { VERTEX_BYTES } from './modelFormat.ts';
import { figureOf } from './poses/index.ts';
import { RESIDENT_FRAGMENT, RESIDENT_VERTEX } from './residentShaders.ts';
import { bonesOf, faceOf, isShown } from './skeleton.ts';
import { type Pack, Wardrobe3D } from './Wardrobe3D.ts';

/** O vermelho dos óculos de proteção do laboratório (pedido do dono). */
const GOGGLES_COLOR = '#c8141c';
/** A borracha dos abafadores de ouvido: amarela, para aparecer em qualquer cabelo. */
const MUFFS_COLOR = '#f0b92a';

/** O que se precisa saber para desenhar um Red. */
export type Posed = Pick<Actor, 'x' | 'y' | 'depth' | 'yaw' | 'shaft' | 'pose' | 'light' | 'mood'> & {
  resident: Pick<Resident, 'look'> & { meal?: Food | null; cooked?: boolean };
  /** A arma nas mãos, se a pose tiver uma. */
  weapon?: WeaponId | null;
  /** Quanto é maior que os outros. Só a imagem que o cursor carrega usa. */
  scale?: number;
};
const colors = new Map<string, Color>();
/** Cor escrita como #rrggbb, em números de 0 a 1, como o shader espera. Guardada: a mesma cor é pedida a cada quadro. */
function rgb(text: string): Color {
  let color = colors.get(text);
  if (!color) {
    const [red, green, blue] = hex(text);
    colors.set(text, color = [red / 255, green / 255, blue / 255]);
  }
  return color;
}

/** Modo de desenho: normal, contorno da seleção, silhueta no cano, o contorno dela e a imagem que o cursor carrega. */
type Pass = 'solid' | 'outline' | 'silhouette' | 'glow' | 'carried' | 'refused';
const PLAIN: Record<Pass, [number, number, number, number]> = {
  solid: [0, 0, 0, 0],
  outline: [...rgb(SELECTION_COLOR), 1],
  silhouette: [0.11, 0.04, 0.063, 0.5],
  glow: [...rgb(SELECTION_COLOR), 0.8],
  carried: [...rgb(SELECTION_COLOR), CARRIED_ALPHA.welcome],
  refused: [...rgb(SELECTION_COLOR), CARRIED_ALPHA.refused],
};
/** Quanto o contorno da seleção engorda o corpo, em unidades do Red. */
const OUTLINE_WIDTH = 1.5;

/**
 * Reds em 3D. Cada um é corpo, cabeça, cabelo e pés, com cores próprias: um visual novo não gasta
 * memória. Camisa e calça são skins, imagens vestidas no corpo pela placa; o calçado é um modelo.
 */
export class ResidentModels {
  private readonly program: Program;
  /** Os modelos e as imagens de roupa, que chegam aos poucos. */
  readonly wardrobe: Wardrobe3D;
  /** Transparente: ocupa o lugar de uma skin que falta. */
  private readonly blank: WebGLTexture;
  /** O que está ligado agora: religar à toa custa CPU. */
  private bound: Pack | null = null;
  private readonly worn: (WebGLTexture | null)[] = [null, null, null];

  constructor(private readonly gl: WebGLRenderingContext, onLoad: () => void) {
    this.program = createProgram(gl, RESIDENT_VERTEX, RESIDENT_FRAGMENT, [
      'aPoint',
      'aBones',
      'aNormal',
      'aSurface',
      'aLoose',
      'aSkin',
    ]);
    this.blank = createBlank(gl);
    this.wardrobe = new Wardrobe3D(gl, onLoad);
  }

  /** Prepara a placa para uma sequência de `draw`. Falso enquanto os modelos não chegam. */
  begin(view: View, pass: Pass): boolean {
    const { gl, program: { uniforms } } = this;
    if (!this.wardrobe.residents) return false;
    useProgram(gl, this.program, view);
    this.bound = null;
    this.worn.fill(null);
    gl.uniform1i(uniforms.uTopSkin!, 0);
    gl.uniform1i(uniforms.uBottomSkin!, 1);
    gl.uniform1i(uniforms.uBaseSkin!, 2);
    gl.uniform4f(uniforms.uPlain!, ...PLAIN[pass]);
    gl.uniform1f(uniforms.uInflate!, pass === 'outline' || pass === 'glow' ? OUTLINE_WIDTH : 0);
    gl.uniform2f(uniforms.uStrip!, 0, 1e6);
    return true;
  }

  /** `far`: usa o modelo de longe. `clipped`: só a parte dentro do cano. */
  draw(actor: Posed, far: boolean, clipped: boolean): void {
    const { gl, wardrobe: { residents }, program: { uniforms } } = this;
    if (!residents) return;
    const { pose } = actor;
    const { look } = actor.resident;
    const figure = figureOf(look);
    gl.uniform4fv(uniforms.uBones!, bonesOf(pose));
    gl.uniform4f(uniforms.uPlace!, actor.x, actor.y, actor.depth, CHARACTER_SCALE * (actor.scale ?? 1));
    gl.uniform2f(uniforms.uTurn!, Math.cos(actor.yaw), Math.sin(actor.yaw));
    if (clipped && actor.shaft !== null) gl.uniform2f(uniforms.uStrip!, actor.shaft, PIPE_RADIUS);
    this.dress(actor, look);

    const level = far ? '-low' : '';
    this.drawPart(residents, `head-${figure}${level}`);
    // À parte da cabeça, porque o jeito muda durante o jogo. O resto da expressão vai na pose
    this.drawPart(residents, `brows-${actor.mood}-${look.gender}${level}`);
    this.drawPart(residents, `body-${figure}${level}`);
    if (isShown(pose, 'board')) this.drawPart(residents, `board${level}`);
    else if (isShown(pose, 'pencil')) this.drawPart(residents, `spatula${level}`);
    if (isShown(pose, 'goggles')) {
      gl.uniform3f(uniforms.uCloth!, ...rgb(GOGGLES_COLOR));
      this.drawPart(residents, `goggles${level}`);
    }
    if (isShown(pose, 'remote')) this.drawPart(residents, `remote${level}`);
    for (const tool of ['hammer', 'needle'] as const) {
      if (!isShown(pose, tool)) continue;
      // A cabeça do alfinete e a linha
      gl.uniform3f(uniforms.uCloth!, ...rgb(RED_COLOR));
      this.drawPart(residents, `${tool}${level}`);
    }
    if (actor.weapon && isShown(pose, 'weapon')) {
      gl.uniform3f(uniforms.uCloth!, ...rgb(RED_COLOR));
      this.drawPart(residents, `weapon-${actor.weapon}${level}`);
      if (actor.weapon === 'bow') {
        this.drawPart(residents, `cord${level}`);
        if (isShown(pose, 'arrow')) this.drawPart(residents, `arrow${level}`);
      }
      // Quem atira protege os ouvidos (pedido do dono)
      gl.uniform3f(uniforms.uCloth!, ...rgb(MUFFS_COLOR));
      this.drawPart(residents, `muffs${level}`);
    }
    const { meal, cooked = false } = actor.resident;
    if (meal && isShown(pose, 'food')) {
      gl.uniform3f(uniforms.uCloth!, ...rgb(foodColor(meal, cooked)));
      this.drawPart(residents, `food-${meal}${level}`);
    }
    this.drawPart(residents, `hair-${look.hairStyle}${level}`);

    const { shoes } = look.outfit;
    const pair = this.wardrobe.shoesOf(shoes.item);
    if (pair) {
      gl.uniform3f(uniforms.uCloth!, ...rgb(shoes.color));
      this.drawPart(pair, `${figure}${level}`);
    } else {
      // O calçado ainda está chegando
      this.drawPart(residents, `feet-${figure}${level}`);
    }
  }

  /** Só a frigideira, a partir de quem cozinharia ali. */
  drawPan({ x, y, depth, yaw, pose, light }: Pick<Posed, 'x' | 'y' | 'depth' | 'yaw' | 'pose' | 'light'>, far: boolean): void {
    const { gl, wardrobe: { residents }, program: { uniforms } } = this;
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
    const { gl, wardrobe: { residents }, program: { uniforms } } = this;
    if (!residents) return;
    gl.uniform4fv(uniforms.uBones!, bonesOf(pose));
    gl.uniform4f(uniforms.uPlace!, 0, 0, 0, CHARACTER_SCALE);
    gl.uniform2f(uniforms.uTurn!, 1, 0);
    gl.uniform3fv(uniforms.uLight!, light);
    gl.uniform3f(uniforms.uCloth!, ...rgb(foodColor(food, cooked)));
    this.drawPart(residents, `food-${food}`);
  }

  /** Passa à placa as cores, o rosto e a roupa deste Red. */
  private dress({ pose, light }: Posed, look: Look): void {
    const { gl, program: { uniforms } } = this;
    const { top, bottom } = look.outfit;
    const [shirt, trousers] = [top && GARMENTS[top.item], bottom && GARMENTS[bottom.item]];
    gl.uniform3f(uniforms.uSkin!, ...rgb(look.skin));
    gl.uniform3f(uniforms.uHair!, ...rgb(look.hair));
    gl.uniform3f(uniforms.uHairTips!, ...rgb(look.hairTips ?? look.hair));
    gl.uniform3fv(uniforms.uIris!, irisOf(look.eyes));
    gl.uniform1f(uniforms.uBelly!, look.pregnant ? 1 : 0);
    gl.uniform1f(uniforms.uFemale!, look.gender === 'female' ? 1 : 0);
    gl.uniform1fv(uniforms.uFace!, faceOf(pose));
    gl.uniform3fv(uniforms.uLight!, light);

    // O que ainda não chegou não aparece: por baixo, há o Uniforme
    const [upper, lower] = [top && this.wardrobe.skinOf(top.item), bottom && this.wardrobe.skinOf(bottom.item)];
    this.wear(0, upper ?? this.blank);
    this.wear(1, lower ?? this.blank);
    if (top) gl.uniform3f(uniforms.uTopColor!, ...rgb(top.color));
    if (bottom) gl.uniform3f(uniforms.uBottomColor!, ...rgb(bottom.color));
    if (upper && shirt?.kind === 'top') gl.uniform4f(uniforms.uTop!, shirt.fit, shirt.sleeve || -1, shirt.hem, 1);
    else gl.uniform4f(uniforms.uTop!, 0, -1, 0, 0);
    if (lower && trousers?.kind === 'bottom') gl.uniform2f(uniforms.uBottom!, trousers.fit, trousers.leg);
    else gl.uniform2f(uniforms.uBottom!, 0, -1);

    const uniform = look.noUniform ? null : this.wardrobe.skinOf(UNIFORM_SKIN);
    // Até a roupa chegar, aparece a de baixo
    const waiting = look.noUniform ? !upper || !lower : !uniform;
    this.wear(2, uniform ?? (waiting ? this.wardrobe.skinOf(underwear(look.gender)) : null) ?? this.blank);
    gl.uniform3f(uniforms.uBaseColor!, ...rgb(uniform ? UNIFORM_COLOR : '#b9bcc6'));
    gl.uniform1f(uniforms.uUniform!, uniform ? 1 : 0);
  }

  /** Liga a imagem da roupa: 0 = camisa; 1 = calça; 2 = Uniforme. */
  private wear(unit: 0 | 1 | 2, skin: WebGLTexture): void {
    if (this.worn[unit] === skin) return;
    const { gl } = this;
    this.worn[unit] = skin;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, skin);
    // O cenário conta com a primeira.
    gl.activeTexture(gl.TEXTURE0);
  }

  /** Desenha uma peça do arquivo, pelo nome que a ferramenta de modelos lhe deu. */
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
}

/** O olho castanho de quase todos: tão escuro que, no alto, é quase preto. */
const BROWN_EYES = new Float32Array([0.035, 0.018, 0.012, 0.34, 0.17, 0.07]);
const irises = new Map<string, Float32Array>();
/** As duas cores da íris, guardadas para não refazer a conta a cada quadro. Olho claro é claro por inteiro: senão, de longe, pareceria preto. */
function irisOf(eyes: string | undefined): Float32Array {
  if (!eyes) return BROWN_EYES;
  let iris = irises.get(eyes);
  if (!iris) {
    const color = rgb(eyes);
    iris = new Float32Array([...color.map((v) => v * 0.6), ...color.map((v) => Math.min(1, v * 1.35))]);
    irises.set(eyes, iris);
  }
  return iris;
}

/** Uma imagem de um ponto só, transparente. */
function createBlank(gl: WebGLRenderingContext): WebGLTexture {
  const texture = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE_ALPHA, 1, 1, 0, gl.LUMINANCE_ALPHA, gl.UNSIGNED_BYTE, new Uint8Array(2));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  return texture;
}
