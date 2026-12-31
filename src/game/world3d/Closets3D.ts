import type { Layout, Room } from '../../sim/aquarium/layout.ts';
import { CM } from '../../sim/aquarium/map.ts';
import { CLOSET } from '../../sim/furniture/index.ts';
import { loadImage } from '../files.ts';
import { CLOSET_BRANDS, CLOSET_SHEET } from '../scenery/closetBrand.ts';
import { AJAR, type Closet, closetsIn, leafPoint } from '../scenery/closets.ts';
import { floorY } from '../scenery/rooms.ts';
import { type Color, hex } from '../webgl/color.ts';
import { createProgram, PROJECT, useProgram, type Program, type View } from '../webgl/gl.ts';
import { Mesh, MeshBuilder } from '../webgl/Mesh.ts';
import { createTexture } from '../webgl/textures.ts';

// As portas dos armários (scenery/closets.ts). A estampa das folhas vem da imagem closet-boxes.webp.

const VERTEX = `
  attribute vec4 aPoint;   // a partir do meio do armário, do piso e do vidro; e lado (-1 ou 1)
  attribute vec2 aUv;
  attribute vec4 aColor;   // opacidade 0 = usa a imagem
  uniform vec2 uPlace;     // meio do armário e altura do piso
  uniform vec2 uBoxes;     // coluna da caixa de cada folha: esquerda e direita
  varying vec2 vUv;
  varying vec4 vColor;
  ${PROJECT}
  void main() {
    gl_Position = project(vec3(uPlace.x + aPoint.x, uPlace.y - aPoint.y, aPoint.z), aPoint.z);
    vUv = vec2((aUv.x + (aPoint.w < 0. ? uBoxes.x : uBoxes.y)) / ${CLOSET_BRANDS.length.toFixed(1)}, aUv.y);
    vColor = aColor;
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
/** A luz fria do quarto. */
const TINT: Color = [0.72, 0.76, 0.98];
/** Lados em potência de 2, para ter versões menores (mipmap) e não cintilar de longe. */
const SHEET = 1024;

/** De lado, a folha pega menos luz. */
const LIGHT = 0.66 + 0.34 * Math.cos(AJAR);
/** Papelão cru, com que as portas são forradas por dentro (pedido do dono): já na luz fria do quarto. */
const CARDBOARD = { color: '#9b8169', wave: 0.7 * CM };
/** As ondas de dentro do papelão marcam a folha, como nas paredes das salas vazias. `along`: a partir da dobradiça. */
const cardboardLight = (along: number) => 0.94 + 0.06 * Math.cos((along / CARDBOARD.wave) * Math.PI * 2);
/** Sem a luz do quarto, que `quad` põe. */
const LINING = hex(CARDBOARD.color).map((c, i) => c / TINT[i]!) as Color;

/** `along`: a partir da dobradiça; `back`: para trás da folha. */
type Corner = [along: number, height: number, back: number, light?: number];

/** As portas dos armários do quarto. O resto do armário vem na malha da sala. */
export class Closets3D {
  private readonly program: Program;
  private readonly builder = new MeshBuilder(6);
  private readonly mesh: Mesh;
  private readonly closets: Closet[];
  /** null: as estampas ainda estão chegando. */
  private texture: WebGLTexture | null = null;

  constructor(private readonly gl: WebGLRenderingContext, layout: Layout, onLoad: () => void) {
    this.closets = closetsIn(layout);
    this.addLeaf(-1);
    this.addLeaf(1);
    this.program = createProgram(gl, VERTEX, FRAGMENT, ['aPoint', 'aUv', 'aColor']);
    this.mesh = new Mesh(gl, this.builder, [4, 2]);
    this.load().then(onLoad).catch((error: unknown) => {
      console.error('Não foi possível carregar a porta do armário', error);
    });
  }

  /** As estampas já chegaram? */
  get loaded(): boolean {
    return this.texture !== null;
  }

  /** Desenha as portas dos armários destas salas. */
  draw(view: View, rooms: ReadonlySet<Room>): void {
    const { gl, program: { uniforms }, texture } = this;
    if (!texture) return;
    useProgram(gl, this.program, view);
    this.mesh.bind();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    for (const { room, x, brands: [left, right] } of this.closets) {
      if (!rooms.has(room)) continue;
      gl.uniform2f(uniforms.uBoxes!, CLOSET_BRANDS.indexOf(left), CLOSET_BRANDS.indexOf(right));
      gl.uniform2f(uniforms.uPlace!, room.left + room.width / 2 + x, floorY(room.floor));
      this.mesh.draw();
    }
  }

  /** Baixa a folha com as caixas de creme dental. */
  private async load(): Promise<void> {
    const image = await loadImage(`rooms/${CLOSET_SHEET}.webp`);
    const { gl } = this;
    const sheet = document.createElement('canvas');
    sheet.width = sheet.height = SHEET;
    const context = sheet.getContext('2d')!;
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, SHEET, SHEET);
    this.texture = createTexture(gl, sheet, gl.RGB, { mipmap: true });
  }

  /**
   * `side`: a folha, -1 = esquerda. `print`: em vez da cor, usa a estampa, e diz que ponto
   * dela (0 a 1, a partir do alto à esquerda da caixa) cai em cada canto.
   */
  private quad(corners: [Corner, Corner, Corner, Corner], color: Color, side: number, print?: [number, number][]): void {
    const [a, b, c, d] = corners.map(([along, height, back, light = 1], i) => {
      const { x, depth } = leafPoint(along, -back);
      return this.builder.vertex(
        [side * x, height, depth, side, ...(print?.[i] ?? [0, 0])],
        color.map((channel, j) => 255 * LIGHT * light * (print ? 1 : (channel / 255) * TINT[j]!)), print ? 0 : 255,
      );
    }) as [number, number, number, number];
    this.builder.quad(a, b, c, d);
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
