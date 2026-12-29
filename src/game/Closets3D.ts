import { CLOSET, hasCloset, PHONE_BOX } from '../sim/furniture';
import type { Room } from '../sim/layout';
import { CLOSET_BRANDS, CLOSET_SHEET, closetBrands } from './closetBrand';
import { type Color, hex } from './ColorMesh';
import {
  createBuffer, createProgram, createTexture, loadImage, PROJECT, useAttributes, useProgram, type Program,
  type View,
} from './gl';
import { BACK_WALL, floorY } from './rooms';
import type { SaloonDoors } from './SaloonDoors';

// Closets: o vão escuro atrás da parede do fundo e a porta de saloon, feita de duas
// caixas de creme dental achatadas. A parede com a abertura e o batente fazem parte da malha da sala
// (tools/bake), e a estampa das folhas, da imagem closet-boxes.webp.

const VERTEX = `
  attribute vec4 aPoint;   // vão: x, altura, profundidade e 0. Folha: distância da dobradiça, altura, grossura e lado (-1 ou 1)
  attribute vec2 aUv;
  attribute vec4 aColor;   // opacidade 0 = usa a imagem
  uniform vec2 uPlace;     // meio da sala e altura do piso
  uniform vec2 uTurn;      // cosseno e seno do giro
  uniform vec2 uBoxes;     // coluna da caixa de cada folha: esquerda e direita
  varying vec2 vUv;
  varying vec4 vColor;
  ${PROJECT}
  void main() {
    vec3 p = aPoint.xyz;
    float side = aPoint.w, light = 1.;
    if (side != 0.) {
      p.x = side * (${CLOSET.halfWidth.toFixed(2)} - aPoint.x * uTurn.x + aPoint.z * uTurn.y);
      p.z = ${(BACK_WALL + 2).toFixed(1)} + aPoint.x * uTurn.y + aPoint.z * uTurn.x;
      light = .45 + .55 * abs(uTurn.x);
    }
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

type Corner = [x: number, height: number, depth: number, light?: number];

export class Closets3D {
  private readonly program: Program;
  private readonly vertices: WebGLBuffer;
  private readonly indices: WebGLBuffer;
  private readonly points: number[] = [];
  private readonly colors: number[] = [];
  private readonly triangles: number[] = [];
  private texture: WebGLTexture | null = null;

  constructor(private readonly gl: WebGLRenderingContext, private readonly doors: SaloonDoors, onLoad: () => void) {
    this.addNiche();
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
      console.error('Não foi possível carregar a porta do closet', error);
    });
  }

  /**
   * `closed`: todas fechadas, para a foto da visão de longe. `overPhoto`: só as que se mexem, por
   * cima dessa foto.
   */
  draw(view: View, rooms: Room[], mode: 'all' | 'closed' | 'overPhoto'): void {
    const { gl, program: { uniforms }, texture } = this;
    if (!texture) return;
    useProgram(gl, this.program, view);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vertices);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indices);
    useAttributes(gl, STRIDE, [
      [4, gl.FLOAT, false, 0], [2, gl.FLOAT, false, 16], [4, gl.UNSIGNED_BYTE, true, 24],
    ]);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    for (const room of rooms) {
      if (!hasCloset(room.activity)) continue;
      const angle = mode === 'closed' ? 0 : this.doors.angle(room);
      if (mode === 'overPhoto' && angle === 0) continue;
      const [left, right] = closetBrands(room);
      gl.uniform2f(uniforms.uBoxes!, CLOSET_BRANDS.indexOf(left), CLOSET_BRANDS.indexOf(right));
      gl.uniform2f(uniforms.uPlace!, room.left + room.width / 2, floorY(room.floor));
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
   * `side`: 0 = parado, no vão; senão, a folha. `print`: em vez da cor, usa a estampa, e diz que ponto
   * dela (0 a 1, a partir do alto à esquerda da caixa) cai em cada canto.
   */
  private quad(corners: [Corner, Corner, Corner, Corner], color: Color, side = 0, print?: [number, number][]): void {
    const at = this.points.length / 6;
    corners.forEach(([x, height, depth, light = 1], i) => {
      this.points.push(x, height, depth, side, ...(print?.[i] ?? [0, 0]));
      this.colors.push(...color.map((c, j) => Math.min(255, 255 * light * (print ? 1 : (c / 255) * TINT[j]!))), print ? 0 : 255);
    });
    this.triangles.push(at, at + 1, at + 2, at, at + 2, at + 3);
  }

  /** Quanto mais fundo, mais escuro. */
  private addNiche(): void {
    const { halfWidth: w, height: h, deep } = CLOSET;
    const [near, far] = [BACK_WALL, BACK_WALL + deep];
    const [plaster, wood] = [hex('#6b5a55'), hex('#8a6748')];
    for (const x of [-w, w]) {
      this.quad([[x, 0, near, 0.5], [x, 0, far, 0.14], [x, h, far, 0.08], [x, h, near, 0.3]], plaster);
    }
    this.quad([[-w, 0, far, 0.16], [w, 0, far, 0.16], [w, h, far, 0.08], [-w, h, far, 0.08]], plaster);
    this.quad([[-w, 0, near, 0.55], [w, 0, near, 0.55], [w, 0, far, 0.14], [-w, 0, far, 0.14]], wood);
    this.quad([[-w, h, near, 0.2], [w, h, near, 0.2], [w, h, far, 0.06], [-w, h, far, 0.06]], plaster);
  }

  /**
   * Uma caixa inteira, impressa dos seis lados. As beiradas esticam a borda da estampa, como o
   * papelão que dobra: assim cada marca tem a sua cor sem precisar de uma malha própria.
   */
  private addLeaf(side: -1 | 1): void {
    const [length, bottom, top] = [CLOSET.halfWidth - 0.3, 1, CLOSET.height - 0.5];
    // Bem achatada: uns 3 mm no total, um oitavo da altura da caixa das camas.
    const front = -PHONE_BOX.height / 16;
    const back = -front;
    // Longe da emenda com a caixa vizinha, senão a cor dela vaza para esta quando vista de longe.
    const [start, end] = [0.02, 0.98];
    /** `x` conta da dobradiça, que na folha direita fica no fim da estampa. */
    const [hinge, tip] = side < 0 ? [start, end] : [end, start];
    const quad = (corners: [Corner, Corner, Corner, Corner], print: [number, number][]) =>
      this.quad(corners, [255, 255, 255], side, print);
    quad([[0, bottom, front], [length, bottom, front], [length, top, front], [0, top, front]],
      [[hinge, 1], [tip, 1], [tip, 0], [hinge, 0]]);
    // O verso, espelhado, para o nome também se ler por trás
    quad([[0, bottom, back, 0.8], [length, bottom, back, 0.8], [length, top, back, 0.8], [0, top, back, 0.8]],
      [[tip, 1], [hinge, 1], [hinge, 0], [tip, 0]]);
    for (const [x, u] of [[0, hinge], [length, tip]] as const) {
      quad([[x, bottom, front, 0.75], [x, bottom, back, 0.75], [x, top, back, 0.75], [x, top, front, 0.75]],
        [[u, 1], [u, 1], [u, 0], [u, 0]]);
    }
    for (const [y, v, light] of [[top, 0.01, 1], [bottom, 0.99, 0.5]] as const) {
      quad([[0, y, front, light], [length, y, front, light], [length, y, back, light], [0, y, back, light]],
        [[hinge, v], [tip, v], [tip, v], [hinge, v]]);
    }
  }
}
