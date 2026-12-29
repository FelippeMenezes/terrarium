import { CLOSET, hasCloset } from '../sim/furniture';
import type { Room } from '../sim/layout';
import { type Color, COLOR_FRAGMENT, hex } from './ColorMesh';
import { BANDS, CLOTH_TINT, clothLight, COLUMNS, foldAt, GATHER, HALF_CLOTH } from './curtainCloth';
import type { Curtains } from './Curtains';
import {
  createBuffer, createProgram, PROJECT, useAttributes, useProgram, type Program, type View,
} from './gl';
import { BACK_WALL, floorY } from './rooms';

// Closets: o vão escuro atrás da parede do fundo e a cortina. A parede com a abertura, o
// batente e o varão fazem parte da malha da sala (tools/bake).

const VERTEX = `
  attribute vec3 aPoint;   // distância do meio da sala, altura a partir do piso, profundidade
  attribute float aSlide;  // quanto vai para o lado com a cortina aberta
  attribute vec4 aColor;
  uniform vec2 uPlace;     // meio da sala e altura do piso
  uniform float uOpen;
  varying vec4 vColor;
  ${PROJECT}
  void main() {
    gl_Position = project(vec3(uPlace.x + aPoint.x + aSlide * uOpen, uPlace.y - aPoint.y, aPoint.z), aPoint.z);
    vColor = aColor;
  }`;
/** Ponto e recuo (4 x Float32) e cor (4 x Uint8). */
const STRIDE = 20;
/** O pano fica pendurado na frente da parede. */
const CLOTH_DEPTH = BACK_WALL - 7;
const FOLD = 1.8;

type Corner = [x: number, height: number, depth: number, light: number, slide?: number];

export class Closets3D {
  private readonly program: Program;
  private readonly vertices: WebGLBuffer;
  private readonly indices: WebGLBuffer;
  private readonly points: number[] = [];
  private readonly colors: number[] = [];
  private readonly triangles: number[] = [];

  constructor(private readonly gl: WebGLRenderingContext, private readonly curtains: Curtains) {
    this.addNiche();
    this.addCurtain(-1);
    this.addCurtain(1);
    const total = this.points.length / 4;
    const data = new ArrayBuffer(total * STRIDE);
    const floats = new Float32Array(data);
    const bytes = new Uint8Array(data);
    for (let i = 0; i < total; i++) {
      floats.set(this.points.slice(i * 4, i * 4 + 4), i * 5);
      bytes.set(this.colors.slice(i * 4, i * 4 + 4), i * STRIDE + 16);
    }
    this.program = createProgram(gl, VERTEX, COLOR_FRAGMENT, ['aPoint', 'aSlide', 'aColor']);
    this.vertices = createBuffer(gl, gl.ARRAY_BUFFER, bytes);
    this.indices = createBuffer(gl, gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(this.triangles));
  }

  /**
   * `closed`: todas fechadas, para a foto da visão de longe. `overPhoto`: só as que estão
   * abertas, por cima dessa foto.
   */
  draw(view: View, rooms: Room[], mode: 'all' | 'closed' | 'overPhoto'): void {
    const { gl, program: { uniforms } } = this;
    useProgram(gl, this.program, view);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vertices);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indices);
    useAttributes(gl, STRIDE, [
      [3, gl.FLOAT, false, 0], [1, gl.FLOAT, false, 12], [4, gl.UNSIGNED_BYTE, true, 16],
    ]);
    for (const room of rooms) {
      if (!hasCloset(room.activity)) continue;
      const open = mode === 'closed' ? 0 : this.curtains.openness(room);
      if (mode === 'overPhoto' && open === 0) continue;
      gl.uniform2f(uniforms.uPlace!, room.left + room.width / 2, floorY(room.floor));
      gl.uniform1f(uniforms.uOpen!, open);
      gl.drawElements(gl.TRIANGLES, this.triangles.length, gl.UNSIGNED_SHORT, 0);
    }
  }

  private quad(corners: [Corner, Corner, Corner, Corner], color: Color): void {
    const at = this.points.length / 4;
    for (const [x, height, depth, light, slide = 0] of corners) {
      this.points.push(x, height, depth, slide);
      this.colors.push(...color.map((c, i) => Math.min(255, c * light * CLOTH_TINT[i]!)), 255);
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

  /** Metade da cortina, que se recolhe para o lado dela. */
  private addCurtain(side: -1 | 1): void {
    const corner = (column: number, height: number): Corner => {
      const x = (column / COLUMNS) * HALF_CLOTH;
      return [
        side * x, height, CLOTH_DEPTH - foldAt(column) * FOLD, clothLight(column, height),
        side * (HALF_CLOTH - x) * GATHER,
      ];
    };
    for (let i = 0; i < COLUMNS; i++) {
      for (const [from, to, color] of BANDS) {
        this.quad([corner(i, from), corner(i + 1, from), corner(i + 1, to), corner(i, to)], color);
      }
    }
  }
}
