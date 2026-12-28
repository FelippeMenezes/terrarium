import {
  createBuffer, createProgram, PROJECT, useAttributes, useProgram, type Program, type View,
} from './gl';

// Peças 3D sem imagem: a cor, já com luz e sombra, fica pronta em cada vértice.

const VERTEX = `
  attribute vec3 aPoint;
  attribute vec4 aColor;
  uniform vec2 uOffset;
  varying vec4 vColor;
  ${PROJECT}
  void main() {
    gl_Position = project(aPoint + vec3(uOffset, 0), aPoint.z);
    vColor = aColor;
  }`;
export const COLOR_FRAGMENT = `
  precision mediump float;
  varying vec4 vColor;
  void main() { gl_FragColor = vColor; }`;

export type Color = [red: number, green: number, blue: number];

export const hex = (color: string): Color =>
  [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16)) as Color;

/** x, y e profundidade (3 x Float32) e cor com opacidade (4 x Uint8). */
const STRIDE = 16;

export interface Placement { x: number; y: number }

export class ColorMesh {
  private readonly program: Program;
  private readonly vertices: WebGLBuffer;
  private readonly indices: WebGLBuffer;
  private readonly count: number;

  /** `points`: x, y e profundidade; `colors`: vermelho, verde, azul e opacidade, de 0 a 255. */
  constructor(private readonly gl: WebGLRenderingContext, points: number[], colors: number[], indices: number[]) {
    const total = points.length / 3;
    if (total > 65535) throw new Error('Vértices demais para índices de 16 bits');
    const data = new ArrayBuffer(total * STRIDE);
    const floats = new Float32Array(data);
    const bytes = new Uint8Array(data);
    for (let i = 0; i < total; i++) {
      floats.set(points.slice(i * 3, i * 3 + 3), i * 4);
      bytes.set(colors.slice(i * 4, i * 4 + 4), i * STRIDE + 12);
    }
    this.program = createProgram(gl, VERTEX, COLOR_FRAGMENT, ['aPoint', 'aColor']);
    this.vertices = createBuffer(gl, gl.ARRAY_BUFFER, bytes);
    this.indices = createBuffer(gl, gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices));
    this.count = indices.length;
  }

  /** `places`: deslocamentos em que a malha se repete. */
  draw(view: View, places: Placement[] = [{ x: 0, y: 0 }]): void {
    const { gl } = this;
    useProgram(gl, this.program, view);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vertices);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indices);
    useAttributes(gl, STRIDE, [[3, gl.FLOAT, false, 0], [4, gl.UNSIGNED_BYTE, true, 12]]);
    for (const { x, y } of places) {
      gl.uniform2f(this.program.uniforms.uOffset!, x, y);
      gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0);
    }
  }
}
