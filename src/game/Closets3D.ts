import { CLOSET } from '../sim/furniture';
import type { Room } from '../sim/layout';
import { CLOSET_BRANDS, CLOSET_SHEET } from './closetBrand';
import { CARDBOARD, cardboardLight, CLOSET_FRONT } from './closetVisit';
import type { ClosetDoors } from './ClosetDoors';
import { type Color, hex } from './ColorMesh';
import {
  createBuffer, createProgram, createTexture, loadImage, PROJECT, useAttributes, useProgram, type Program,
  type View,
} from './gl';
import { floorY } from './rooms';

// As portas dos armários: duas caixas de creme dental achatadas. O armário e as roupas fazem parte da malha da sala
// (tools/bake), e a estampa das folhas, da imagem closet-boxes.webp.

const VERTEX = `
  attribute vec4 aPoint;   // distância da dobradiça, altura, grossura e lado (-1 ou 1)
  attribute vec2 aUv;
  attribute vec4 aColor;   // opacidade 0 = usa a imagem
  uniform vec2 uPlace;     // meio do armário e altura do piso
  uniform vec2 uTurn;      // cosseno e seno do giro
  uniform vec2 uBoxes;     // coluna da caixa de cada folha: esquerda e direita
  varying vec2 vUv;
  varying vec4 vColor;
  ${PROJECT}
  void main() {
    vec3 p = aPoint.xyz;
    float side = aPoint.w, light = .66 + .34 * abs(uTurn.x);
    // A mesma conta de leafPoint, em closetVisit.ts
    p.x = side * (${CLOSET.halfWidth.toFixed(2)} - aPoint.x * uTurn.x - aPoint.z * uTurn.y);
    p.z = ${CLOSET_FRONT.toFixed(2)} - aPoint.x * uTurn.y + aPoint.z * uTurn.x;
    gl_Position = project(vec3(uPlace.x + p.x, uPlace.y - p.y, p.z), p.z);
    vUv = vec2((aUv.x + (side < 0. ? uBoxes.x : uBoxes.y)) / ${CLOSET_BRANDS.length.toFixed(1)}, aUv.y);
    vColor = vec4(aColor.rgb * light, aColor.a);
  }`;
const FRAGMENT = `
  precision mediump float;
  uniform sampler2D uTexture;
  varying vec2 vUv;
  varying vec4 vColor;
  void main() {
    vec3 print = texture2D(uTexture, vUv).rgb;
    gl_FragColor = vec4(mix(print, vec3(1.), vColor.a) * vColor.rgb, 1.);
  }`;
/** Ponto (4 x Float32), imagem (2 x Float32) e cor (4 x Uint8). */
const STRIDE = 28;
/** A luz fria do quarto. */
const TINT: Color = [0.72, 0.76, 0.98];
/** Lados em potência de 2, para ter versões menores (mipmap) e não cintilar de longe. */
const SHEET = 1024;

/** Sem a luz do quarto, que `quad` põe. */
const LINING = hex(CARDBOARD.color).map((c, i) => c / TINT[i]!) as Color;

type Corner = [x: number, height: number, depth: number, light?: number];

export class Closets3D {
  private readonly program: Program;
  private readonly vertices: WebGLBuffer;
  private readonly indices: WebGLBuffer;
  private readonly points: number[] = [];
  private readonly colors: number[] = [];
  private readonly triangles: number[] = [];
  private texture: WebGLTexture | null = null;

  constructor(private readonly gl: WebGLRenderingContext, private readonly doors: ClosetDoors, onLoad: () => void) {
    this.addLeaf(-1);
    this.addLeaf(1);
    const total = this.points.length / 6;
    const data = new ArrayBuffer(total * STRIDE);
    const floats = new Float32Array(data);
    const bytes = new Uint8Array(data);
    for (let i = 0; i < total; i++) {
      floats.set(this.points.slice(i * 6, i * 6 + 6), i * 7);
      bytes.set(this.colors.slice(i * 4, i * 4 + 4), i * STRIDE + 24);
    }
    this.program = createProgram(gl, VERTEX, FRAGMENT, ['aPoint', 'aUv', 'aColor']);
    this.vertices = createBuffer(gl, gl.ARRAY_BUFFER, bytes);
    this.indices = createBuffer(gl, gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(this.triangles));
    this.load().then(onLoad).catch((error: unknown) => {
      console.error('Não foi possível carregar a porta do armário', error);
    });
  }

  draw(view: View, rooms: Room[]): void {
    const { gl, program: { uniforms }, texture } = this;
    if (!texture) return;
    useProgram(gl, this.program, view);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vertices);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indices);
    useAttributes(gl, STRIDE, [
      [4, gl.FLOAT, false, 0], [2, gl.FLOAT, false, 16], [4, gl.UNSIGNED_BYTE, true, 24],
    ]);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    for (const closet of this.doors.closets) {
      const { room, x, brands: [left, right] } = closet;
      if (!rooms.includes(room)) continue;
      const angle = this.doors.angle(closet);
      gl.uniform2f(uniforms.uBoxes!, CLOSET_BRANDS.indexOf(left), CLOSET_BRANDS.indexOf(right));
      gl.uniform2f(uniforms.uPlace!, room.left + room.width / 2 + x, floorY(room.floor));
      gl.uniform2f(uniforms.uTurn!, Math.cos(angle), Math.sin(angle));
      gl.drawElements(gl.TRIANGLES, this.triangles.length, gl.UNSIGNED_SHORT, 0);
    }
  }

  private async load(): Promise<void> {
    const image = await loadImage(`rooms/${CLOSET_SHEET}.webp`);
    const { gl } = this;
    const sheet = document.createElement('canvas');
    sheet.width = sheet.height = SHEET;
    const context = sheet.getContext('2d')!;
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, SHEET, SHEET);
    this.texture = createTexture(gl, sheet, gl.RGB);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  }

  /**
   * `side`: a folha, -1 = esquerda. `print`: em vez da cor, usa a estampa, e diz que ponto
   * dela (0 a 1, a partir do alto à esquerda da caixa) cai em cada canto.
   */
  private quad(corners: [Corner, Corner, Corner, Corner], color: Color, side: number, print?: [number, number][]): void {
    const at = this.points.length / 6;
    corners.forEach(([x, height, depth, light = 1], i) => {
      this.points.push(x, height, depth, side, ...(print?.[i] ?? [0, 0]));
      this.colors.push(...color.map((c, j) => Math.min(255, 255 * light * (print ? 1 : (c / 255) * TINT[j]!))), print ? 0 : 255);
    });
    this.triangles.push(at, at + 1, at + 2, at, at + 2, at + 3);
  }

  /**
   * Uma caixa impressa por fora e forrada de papelão por dentro. As beiradas esticam a borda da estampa, como o
   * papelão que dobra: assim cada marca tem a sua cor sem precisar de uma malha própria.
   */
  private addLeaf(side: -1 | 1): void {
    const [length, bottom, top] = [CLOSET.halfWidth - 0.3, 1, CLOSET.height - 0.5];
    const front = -CLOSET.thick / 2;
    const back = -front;
    // Longe da emenda com a caixa vizinha, senão a cor dela vaza para esta quando vista de longe.
    const [start, end] = [0.02, 0.98];
    /** `x` conta da dobradiça, que na folha direita fica no fim da estampa. */
    const [hinge, tip] = side < 0 ? [start, end] : [end, start];
    const quad = (corners: [Corner, Corner, Corner, Corner], print: [number, number][]) =>
      this.quad(corners, [255, 255, 255], side, print);
    quad([[0, bottom, front], [length, bottom, front], [length, top, front], [0, top, front]],
      [[hinge, 1], [tip, 1], [tip, 0], [hinge, 0]]);
    // O verso, em faixas: quatro por onda do papelão
    const strips = Math.ceil((length / CARDBOARD.wave) * 4);
    for (let i = 0; i < strips; i++) {
      const [from, to] = [(i / strips) * length, ((i + 1) / strips) * length];
      const [a, b] = [cardboardLight(from), cardboardLight(to)];
      this.quad([[from, bottom, back, a], [to, bottom, back, b], [to, top, back, b], [from, top, back, a]], LINING, side);
    }
    for (const [x, u] of [[0, hinge], [length, tip]] as const) {
      quad([[x, bottom, front, 0.75], [x, bottom, back, 0.75], [x, top, back, 0.75], [x, top, front, 0.75]],
        [[u, 1], [u, 1], [u, 0], [u, 0]]);
    }
    for (const [y, v, light] of [[top, 0.01, 1], [bottom, 0.99, 0.5]] as const) {
      quad([[0, y, front, light], [length, y, front, light], [length, y, back, light], [0, y, back, light]],
        [[hinge, v], [tip, v], [tip, v], [hinge, v]]);
    }
    this.addKnob(side, front);
  }

  /** O puxador: a cabeça de um alfinete, espetado na caixa. */
  private addKnob(side: -1 | 1, front: number): void {
    const { inset, height, radius, out } = CLOSET.knob;
    const [middle, pearl] = [CLOSET.halfWidth - inset, hex('#fff3e4')];
    const SIDES = 8;
    /** Anéis, da caixa até a frente: raio, distância e luz. */
    const rings = [[0.35, 0, 0.4], [0.35, 0.3, 0.5], [0.92, 0.48, 0.72], [1, 0.68, 0.95], [0.72, 0.9, 1.1], [0, 1, 1.2]] as const;
    const corner = ([size, along, light]: typeof rings[number], i: number): Corner => {
      const turn = (i / SIDES) * Math.PI * 2;
      const [x, y] = [Math.cos(turn), Math.sin(turn)];
      return [middle + x * size * radius, height + y * size * radius, front - along * out, light * (0.85 + 0.2 * y)];
    };
    rings.slice(1).forEach((ring, at) => {
      for (let i = 0; i < SIDES; i++) {
        this.quad([corner(rings[at]!, i), corner(rings[at]!, i + 1), corner(ring, i + 1), corner(ring, i)], pearl, side);
      }
    });
  }
}
