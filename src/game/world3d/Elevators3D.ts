import type { Elevator, Layout } from '../../sim/aquarium/layout.ts';
import type { Doors } from '../mechanisms/Doors.ts';
import { FLOOR_HEIGHT, floorY, PIPE_DEPTH, SHAFT_WIDTH } from '../scenery/rooms.ts';
import { COLOR_FRAGMENT } from '../webgl/ColorMesh.ts';
import { createProgram, PROJECT, useProgram, type Program, type View } from '../webgl/gl.ts';
import { Mesh } from '../webgl/Mesh.ts';
import { buildStorey } from './pipeMold.ts';
import { PipePrints } from './PipePrints.ts';

// Elevadores: canos de PVC com portas automáticas nas laterais, em 3D e sem imagem.
// Só a marca impressa neles usa uma textura (PipePrints.ts).

const VERTEX = `
  attribute vec3 aPoint;  // ângulo, raio, altura
  attribute vec2 aSlide;  // quanto gira com a porta esquerda e com a direita abertas
  attribute vec4 aColor;
  uniform vec2 uPlace;    // meio do cano e altura do piso
  uniform vec2 uOpen;     // abertura das portas esquerda e direita
  uniform float uDepth;   // do vidro ao meio do cano
  varying vec4 vColor;
  ${PROJECT}
  void main() {
    float angle = aPoint.x + dot(aSlide, uOpen);
    float depth = uDepth - cos(angle) * aPoint.y;
    gl_Position = project(vec3(uPlace.x + sin(angle) * aPoint.y, uPlace.y - aPoint.z, depth), depth);
    vColor = aColor;
  }`;

/** Com mais andares que isto na tela, a marca teria poucos pixels: nem é desenhada. */
const PRINT_FLOORS = 14;

/** Os canos dos elevadores e as portas deles. */
export class Elevators3D {
  private readonly program: Program;
  /** Um andar do cano, com as portas. */
  private readonly storey: Mesh;
  private readonly prints: PipePrints;
  /** Os que aparecem na tela. A lista é reaproveitada, para não criar outra a cada quadro. */
  private readonly visible: Elevator[] = [];

  constructor(
    private readonly gl: WebGLRenderingContext, private readonly layout: Layout, private readonly doors: Doors,
  ) {
    this.prints = new PipePrints(gl, layout.elevators);
    this.program = createProgram(gl, VERTEX, COLOR_FRAGMENT, ['aPoint', 'aSlide', 'aColor']);
    this.storey = new Mesh(gl, buildStorey(), [3, 2]);
  }

  draw(view: View): void {
    const { gl, doors, visible, program: { uniforms } } = this;
    useProgram(gl, this.program, view);
    this.storey.bind();
    gl.uniform1f(uniforms.uDepth!, PIPE_DEPTH);
    visible.length = 0;
    for (const elevator of this.layout.elevators) {
      const { x, floor, doors: [left, right] } = elevator;
      if (!isInView(elevator, view)) continue;
      visible.push(elevator);
      gl.uniform2f(uniforms.uPlace!, x, floorY(floor));
      gl.uniform2f(uniforms.uOpen!, doors.openness(left), doors.openness(right));
      this.storey.draw();
    }
    if (view.height < FLOOR_HEIGHT * PRINT_FLOORS) this.prints.draw(view, visible);
  }
}

const isInView = ({ x, floor }: Elevator, view: View): boolean => (
  Math.abs(x - view.x) <= view.width / 2 + SHAFT_WIDTH
  && Math.abs((floor + 0.5) * FLOOR_HEIGHT - view.y) <= (view.height + FLOOR_HEIGHT) / 2);
