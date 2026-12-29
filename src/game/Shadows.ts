import {
  createProgram, createTexture, PROJECT, useAttributes, useProgram, type Program, type View,
} from './gl';

const VERTEX = `
  attribute vec3 aPoint;
  attribute vec3 aUvOrder;
  varying vec2 vUv;
  ${PROJECT}
  void main() {
    gl_Position = project(aPoint, aUvOrder.z);
    vUv = aUvOrder.xy;
  }`;
const FRAGMENT = `
  precision mediump float;
  uniform sampler2D uTexture;
  varying vec2 vUv;
  void main() { gl_FragColor = texture2D(uTexture, vUv); }`;

const FLOATS = 6;
const MAX_QUADS = 1024;

/** Manchas escuras no chão, sob os Reds. */
export class Shadows {
  private readonly program: Program;
  private readonly texture: WebGLTexture;
  private readonly data = new Float32Array(MAX_QUADS * 6 * FLOATS);
  private readonly buffer: WebGLBuffer;
  private used = 0;

  constructor(private readonly gl: WebGLRenderingContext) {
    this.program = createProgram(gl, VERTEX, FRAGMENT, ['aPoint', 'aUvOrder']);
    this.buffer = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    this.texture = createTexture(gl, softCircle(), gl.RGBA);
  }

  /** Mancha deitada no chão. O que passaria da borda da frente do piso é cortado. */
  add(x: number, y: number, depth: number, halfWidth: number, halfDepth: number): void {
    const front = Math.max(0, depth - halfDepth);
    const back = depth + halfDepth;
    const v = (front - (depth - halfDepth)) / (halfDepth * 2);
    const [left, right] = [x - halfWidth, x + halfWidth];
    this.quad(
      [left, y, back, 0, 1, back], [right, y, back, 1, 1, back],
      [right, y, front, 1, v, front], [left, y, front, 0, v, front],
    );
  }

  /** Desenha e esvazia a lista. */
  draw(view: View): void {
    const { gl, used } = this;
    this.used = 0;
    if (!used) return;
    useProgram(gl, this.program, view);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data.subarray(0, used * FLOATS));
    useAttributes(gl, FLOATS * 4, [[3, gl.FLOAT, false, 0], [3, gl.FLOAT, false, 12]]);
    gl.drawArrays(gl.TRIANGLES, 0, used);
  }

  private quad(a: number[], b: number[], c: number[], d: number[]): void {
    if (this.used + 6 > MAX_QUADS * 6) return;
    for (const corner of [a, b, c, a, c, d]) this.data.set(corner, this.used++ * FLOATS);
  }
}

function softCircle(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const context = canvas.getContext('2d')!;
  const gradient = context.createRadialGradient(32, 32, 4, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(10,5,15,0.85)');
  gradient.addColorStop(0.5, 'rgba(10,5,15,0.5)');
  gradient.addColorStop(1, 'rgba(10,5,15,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  return canvas;
}
