import type { Elevator } from '../sim/layout';
import {
  createBuffer, createProgram, createTexture, PROJECT, useAttributes, useProgram, type Program, type View,
} from './gl';
import { drawPrints, NARROW, PIPE_SIDES, pipeSide, PRINT } from './pipeBrand';
import { DOOR_DEPTH, floorY, PIPE_RADIUS } from './rooms';

// A marca do fabricante sobre os canos do 3D: uma película curva, logo à frente do PVC.

const VERTEX = `
  attribute vec2 aPoint;   // ângulo em volta do cano e altura
  uniform vec3 uPlace;     // meio do cano, altura do piso e lado impresso
  varying vec2 vUv;
  varying float vLight;
  ${PROJECT}
  void main() {
    float r = ${(PIPE_RADIUS + 0.4).toFixed(1)};
    float depth = ${DOOR_DEPTH.toFixed(1)} - cos(aPoint.x) * r;
    gl_Position = project(vec3(uPlace.x + sin(aPoint.x) * r, uPlace.y - aPoint.y, depth), depth);
    vUv = vec2((uPlace.z + .5 + aPoint.x / ${(2 * PRINT.angle).toFixed(5)}) / ${PIPE_SIDES.toFixed(1)},
      (${PRINT.top.toFixed(1)} - aPoint.y) / ${(PRINT.top - PRINT.bottom).toFixed(1)});
    vLight = .5 + .46 * max(0., cos(aPoint.x + .36));
  }`;
const FRAGMENT = `
  precision mediump float;
  uniform sampler2D uTexture;
  varying vec2 vUv;
  varying float vLight;
  void main() {
    vec4 ink = texture2D(uTexture, vUv) * .9;
    gl_FragColor = vec4(ink.rgb * vLight, ink.a);
  }`;
/** Lados em potência de 2, para ter versões menores (mipmap) e não cintilar de longe. */
const SHEET = { width: 1024, height: 512 };

export class PipePrints {
  private readonly program: Program;
  private readonly vertices: WebGLBuffer;
  private readonly indices: WebGLBuffer;
  private readonly count: number;
  private readonly texture: WebGLTexture;
  private readonly sides = new Map<Elevator, number>();

  constructor(private readonly gl: WebGLRenderingContext, elevators: Elevator[]) {
    for (const elevator of elevators) this.sides.set(elevator, pipeSide(elevator.x, elevator.floor));
    const points: number[] = [];
    const indices: number[] = [];
    const steps = 12;
    for (const [angle, bottom, top] of [
      [NARROW.angle, PRINT.bottom, NARROW.below], [PRINT.angle, NARROW.below, PRINT.top],
    ] as const) {
      for (let i = 0; i <= steps; i++) {
        const at = points.length / 2;
        const turn = angle * ((2 * i) / steps - 1);
        points.push(turn, bottom, turn, top);
        if (i < steps) indices.push(at, at + 1, at + 3, at, at + 3, at + 2);
      }
    }
    this.count = indices.length;
    this.program = createProgram(gl, VERTEX, FRAGMENT, ['aPoint']);
    this.vertices = createBuffer(gl, gl.ARRAY_BUFFER, new Float32Array(points));
    this.indices = createBuffer(gl, gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices));
    // Cor já multiplicada pela opacidade: sem isso, as beiradas ganham uma linha escura.
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    this.texture = createTexture(gl, drawPrints(SHEET.width, SHEET.height), gl.RGBA);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  }

  draw(view: View, elevators: Elevator[]): void {
    const { gl } = this;
    useProgram(gl, this.program, view);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vertices);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indices);
    useAttributes(gl, 0, [[2, gl.FLOAT, false, 0]]);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    for (const elevator of elevators) {
      gl.uniform3f(this.program.uniforms.uPlace!, elevator.x, floorY(elevator.floor), this.sides.get(elevator)!);
      gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0);
    }
    gl.disable(gl.BLEND);
  }
}
