import type { Room } from '../../sim/aquarium/layout.ts';
import type { AtelierUnit } from '../mechanisms/atelierMachines.ts';
import { AtelierShapes, columns } from '../mechanisms/atelierShapes.ts';
import { floorY } from '../scenery/rooms.ts';
import { COLOR_FRAGMENT } from '../webgl/ColorMesh.ts';
import { createProgram, PROJECT, useProgram, type Program, type View } from '../webgl/gl.ts';
import { Mesh } from '../webgl/Mesh.ts';

// O que se mexe no ateliê, em 3D. As contas estão em atelierMachines.ts, e a forma, em atelierShapes.ts.

const VERTEX = `
  attribute vec3 aPoint;   // x, altura e profundidade, a partir do eixo da peça
  attribute vec4 aColor;
  uniform vec3 uPlace;     // lugar no mapa: x, altura e profundidade
  uniform mat3 uTurn;
  uniform float uLight;
  varying vec4 vColor;
  ${PROJECT}
  void main() {
    vec3 p = uTurn * vec3(aPoint.xy, -aPoint.z);
    float depth = uPlace.z - p.z;
    gl_Position = project(vec3(uPlace.x + p.x, uPlace.y - p.y, depth), depth);
    vColor = vec4(aColor.rgb * uLight, 1.);
  }`;
/** O que sobra de luz em uma sala trancada. */
const UNLIT = 0.3;

/** Desenha a tesoura, a agulha, o volante e as luzes de cada ateliê. */
export class Atelier3D {
  private readonly program: Program;
  private readonly shapes = new AtelierShapes();
  private readonly mesh: Mesh;

  constructor(private readonly gl: WebGLRenderingContext, private readonly units: readonly AtelierUnit[]) {
    this.program = createProgram(gl, VERTEX, COLOR_FRAGMENT, ['aPoint', 'aColor']);
    this.mesh = new Mesh(gl, this.shapes, [3]);
  }

  draw(view: View, rooms: ReadonlySet<Room>): void {
    const { gl, mesh, shapes, program: { uniforms } } = this;
    for (const unit of this.units) {
      if (!rooms.has(unit.room)) continue;
      useProgram(gl, this.program, view);
      mesh.bind();
      const base = floorY(unit.floor);
      const { scissors, machine, lights } = shapes.placed(unit);
      for (const list of [scissors, machine, lights]) for (const { part, at, turn, light } of list) {
        gl.uniform1f(uniforms.uLight!, unit.room.locked ? light * UNLIT : light);
        gl.uniform3f(uniforms.uPlace!, unit.x + at.x, base - at.y, at.depth);
        gl.uniformMatrix3fv(uniforms.uTurn!, false, columns(turn));
        mesh.draw(part);
      }
    }
  }
}
