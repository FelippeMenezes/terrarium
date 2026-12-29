import { CLOSET, hasCloset, PHONE_BOX } from '../sim/furniture';
import type { Room } from '../sim/layout';
import { CLOSET_BRANDS, type ClosetBrand, closetBrand, closetImage } from './closetBrand';
import { type Color, hex } from './ColorMesh';
import {
  createBuffer, createProgram, createTexture, loadImage, PROJECT, useAttributes, useProgram, type Program,
  type View,
} from './gl';
import { BACK_WALL, floorY } from './rooms';
import type { SaloonDoors } from './SaloonDoors';

// Closets: o vão escuro atrás da parede do fundo e a porta de saloon, feita de uma tampa de
// caixa de smartphone serrada ao meio. A parede com a abertura e o batente fazem parte da malha da sala
// (tools/bake), e a estampa das folhas, das imagens closet-doors-*.webp.

const VERTEX = `
  attribute vec4 aPoint;   // vão: x, altura, profundidade e 0. Folha: distância da dobradiça, altura, grossura e lado (-1 ou 1)
  attribute vec2 aUv;
  attribute vec4 aColor;   // opacidade 0 = usa a imagem
  uniform vec2 uPlace;     // meio da sala e altura do piso
  uniform vec2 uTurn;      // cosseno e seno do giro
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
    vUv = aUv;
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
const SHEET = { width: 256, height: 512 };

type Corner = [x: number, height: number, depth: number, light?: number];

export class Closets3D {
  private readonly program: Program;
  private readonly vertices: WebGLBuffer;
  private readonly indices: WebGLBuffer;
  private readonly points: number[] = [];
  private readonly colors: number[] = [];
  private readonly triangles: number[] = [];
  /** Trecho dos triângulos de cada marca: as folhas dela e o vão, que fica no meio e serve às duas. */
  private readonly parts: Record<ClosetBrand, { first: number; count: number }>;
  private readonly textures = new Map<ClosetBrand, WebGLTexture>();

  constructor(private readonly gl: WebGLRenderingContext, private readonly doors: SaloonDoors, onLoad: () => void) {
    this.addLeaves(hex('#17181c'));
    const niche = this.triangles.length;
    this.addNiche();
    const white = this.triangles.length;
    this.addLeaves(hex('#a9adb8'));
    this.parts = { peach: { first: 0, count: white }, sungsam: { first: niche, count: this.triangles.length - niche } };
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
    Promise.all(CLOSET_BRANDS.map((brand) => this.load(brand))).then(onLoad).catch((error: unknown) => {
      console.error('Não foi possível carregar a porta do closet', error);
    });
  }

  /**
   * `closed`: todas fechadas, para a foto da visão de longe. `overPhoto`: só as que se mexem, por
   * cima dessa foto.
   */
  draw(view: View, rooms: Room[], mode: 'all' | 'closed' | 'overPhoto'): void {
    const { gl, program: { uniforms }, textures } = this;
    if (textures.size < CLOSET_BRANDS.length) return;
    useProgram(gl, this.program, view);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vertices);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indices);
    useAttributes(gl, STRIDE, [
      [4, gl.FLOAT, false, 0], [2, gl.FLOAT, false, 16], [4, gl.UNSIGNED_BYTE, true, 24],
    ]);
    for (const room of rooms) {
      if (!hasCloset(room.activity)) continue;
      const angle = mode === 'closed' ? 0 : this.doors.angle(room);
      if (mode === 'overPhoto' && angle === 0) continue;
      const brand = closetBrand(room);
      const { first, count } = this.parts[brand];
      gl.bindTexture(gl.TEXTURE_2D, textures.get(brand)!);
      gl.uniform2f(uniforms.uPlace!, room.left + room.width / 2, floorY(room.floor));
      gl.uniform2f(uniforms.uTurn!, Math.cos(angle), Math.sin(angle));
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, first * 2);
    }
  }

  private async load(brand: ClosetBrand): Promise<void> {
    const image = await loadImage(`rooms/${closetImage(brand)}.webp`);
    const { gl } = this;
    const sheet = document.createElement('canvas');
    sheet.width = SHEET.width;
    sheet.height = SHEET.height;
    const context = sheet.getContext('2d')!;
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, SHEET.width, SHEET.height);
    this.textures.set(brand, createTexture(gl, sheet, gl.RGB));
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  }

  /** `side`: 0 = parado, no vão; senão, a folha. `printed`: usa a imagem, e não a cor. */
  private quad(corners: [Corner, Corner, Corner, Corner], color: Color, side = 0, printed = false): void {
    const at = this.points.length / 6;
    const { halfWidth, height: top } = CLOSET;
    for (const [x, height, depth, light = 1] of corners) {
      this.points.push(x, height, depth, side, 0.5 + (side * (halfWidth - x)) / (2 * halfWidth), 1 - height / top);
      this.colors.push(...color.map((c, i) => Math.min(255, printed ? 255 : c * light * TINT[i]!)), printed ? 0 : 255);
    }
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

  private addLeaves(card: Color): void {
    this.addLeaf(-1, card);
    this.addLeaf(1, card);
  }

  /** Metade de uma caixa, cortada no comprido: a face com a marca, as bordas e o avesso oco. */
  private addLeaf(side: -1 | 1, card: Color): void {
    const [length, bottom, top] = [CLOSET.halfWidth - 0.3, 1, CLOSET.height - 0.5];
    // Uma tampa rasa: metade da altura do fundo da caixa, que é o que vira cama.
    const front = -PHONE_BOX.height / 8;
    const back = -front;
    const wall = 0.9;
    const quad = (corners: [Corner, Corner, Corner, Corner], color = card, printed = false) =>
      this.quad(corners, color, side, printed);
    quad([[0, bottom, front], [length, bottom, front], [length, top, front], [0, top, front]], card, true);
    // Papelão cru no corte, onde as duas folhas se encontram
    quad([[length, bottom, front], [length, bottom, back], [length, top, back], [length, top, front]], hex('#a37d52'));
    quad([[0, bottom, front], [0, bottom, back], [0, top, back], [0, top, front]]);
    quad([[0, top, front, 1.2], [length, top, front, 1.2], [length, top, back, 1.2], [0, top, back, 1.2]]);
    quad([[0, bottom, front, 0.5], [length, bottom, front, 0.5], [length, bottom, back, 0.5], [0, bottom, back, 0.5]]);
    // O avesso: o fundo da caixa, mais escuro, e a beirada em volta
    const inner = front + wall;
    quad([[0, bottom, inner, 0.55], [length, bottom, inner, 0.7], [length, top, inner, 0.6], [0, top, inner, 0.45]]);
    for (const [from, to] of [[bottom, bottom + wall], [top - wall, top]] as const) {
      quad([[0, from, back, 0.9], [length, from, back, 0.9], [length, to, back, 0.9], [0, to, back, 0.9]]);
    }
    quad([[0, bottom, back, 0.9], [wall, bottom, back, 0.9], [wall, top, back, 0.9], [0, top, back, 0.9]]);
  }
}
