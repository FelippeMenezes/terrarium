import { MAX_RESIDENTS } from '../sim/World';
import type { Actor } from './Actor';
import { createProgram, createTexture, PROJECT, useAttributes, useProgram, type Program, type View } from './gl';
import { drawLetter, type Letter, letterAt, LETTERS, mouthOf, snoreSide } from './snore';

const VERTEX = `
  attribute vec3 aPoint;
  attribute vec3 aLook;   // lugar na imagem e opacidade
  varying vec3 vLook;
  ${PROJECT}
  void main() {
    gl_Position = project(aPoint, aPoint.z);
    vLook = aLook;
  }`;
const FRAGMENT = `
  precision mediump float;
  uniform sampler2D uTexture;
  varying vec3 vLook;
  void main() { gl_FragColor = texture2D(uTexture, vLook.xy) * vLook.z; }`;

const FLOATS = 6;
const MAX_POINTS = MAX_RESIDENTS * LETTERS * 6;
/** Os dois triângulos de uma letra, em cantos de -1 a 1. */
const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] as const;

/** Os "z z z z" de quem dorme, no 3D. Todas as letras saem em um desenho só. */
export class Snores3D {
  private readonly program: Program;
  private readonly texture: WebGLTexture;
  private readonly buffer: WebGLBuffer;
  private readonly data = new Float32Array(MAX_POINTS * FLOATS);
  private readonly letter: Letter = { x: 0, y: 0, size: 0, turn: 0, alpha: 0 };

  constructor(private readonly gl: WebGLRenderingContext) {
    this.program = createProgram(gl, VERTEX, FRAGMENT, ['aPoint', 'aLook']);
    this.buffer = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    // Cor já multiplicada pela opacidade: sem isso, as beiradas ganham uma linha escura.
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    this.texture = createTexture(gl, drawLetter(64), gl.RGBA);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  }

  draw(view: View, actors: Actor[]): void {
    const { gl } = this;
    let used = 0;
    for (const actor of actors) if (actor.asleep) used = this.add(actor, used);
    if (!used) return;
    useProgram(gl, this.program, view);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data.subarray(0, used * FLOATS));
    useAttributes(gl, FLOATS * 4, [[3, gl.FLOAT, false, 0], [3, gl.FLOAT, false, 12]]);
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLES, 0, used);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
  }

  private add({ x, y, depth, motion }: Actor, start: number): number {
    const { letter, data } = this;
    const { clip, cycle, asleepSince, resident } = motion;
    const mouth = mouthOf(resident.look, clip);
    let used = start;
    for (let i = 0; i < LETTERS; i++) {
      if (used + 6 > MAX_POINTS || !letterAt(letter, i, cycle, asleepSince, snoreSide(clip))) continue;
      const half = letter.size / 2;
      const [cos, sin] = [Math.cos(letter.turn) * half, Math.sin(letter.turn) * half];
      for (const [right, down] of CORNERS) {
        const at = used++ * FLOATS;
        data[at] = x + mouth[0] + letter.x + right * cos - down * sin;
        data[at + 1] = y - mouth[1] - letter.y + right * sin + down * cos;
        data[at + 2] = depth - mouth[2];
        data[at + 3] = right * 0.5 + 0.5;
        data[at + 4] = down * 0.5 + 0.5;
        data[at + 5] = letter.alpha;
      }
    }
    return used;
  }
}
