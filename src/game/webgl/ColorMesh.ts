import { createProgram, PROJECT, useProgram, type Program, type View } from './gl.ts';
import { Mesh, type MeshBuilder } from './Mesh.ts';

// Peças 3D sem imagem: a cor, já com luz e sombra, fica pronta em cada ponto. São as mais baratas de desenhar.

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
/** Pinta cada ponto da tela com a cor que veio dos vértices, sem mais nenhuma conta. */
export const COLOR_FRAGMENT = `
  precision mediump float;
  varying vec4 vColor;
  void main() { gl_FragColor = vColor; }`;

/** Deslocamento de uma cópia da malha no mapa. */
export interface Placement { x: number; y: number }
const HERE: readonly Placement[] = [{ x: 0, y: 0 }];

/** Uma malha sem imagem: a cor de cada ponto, já com luz e sombra, vai nela mesma. */
export class ColorMesh {
  private readonly program: Program;
  private readonly mesh: Mesh;

  /** Cada ponto de `builder` leva x, y e profundidade. */
  constructor(private readonly gl: WebGLRenderingContext, builder: MeshBuilder) {
    this.program = createProgram(gl, VERTEX, COLOR_FRAGMENT, ['aPoint', 'aColor']);
    this.mesh = new Mesh(gl, builder, [3]);
  }

  /** `places`: onde a malha se repete. */
  draw(view: View, places: readonly Placement[] = HERE): void {
    const { gl } = this;
    useProgram(gl, this.program, view);
    this.mesh.bind();
    for (const { x, y } of places) {
      gl.uniform2f(this.program.uniforms.uOffset!, x, y);
      this.mesh.draw();
    }
  }
}
