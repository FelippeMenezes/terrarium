import type { Room } from '../../sim/aquarium/layout.ts';
import { LAB } from '../../sim/furniture/index.ts';
import type { LabUnit } from '../mechanisms/labMachines.ts';
import { LabShapes, MOTORS, poseWeights } from '../mechanisms/labShapes.ts';
import { floorY } from '../scenery/rooms.ts';
import { COLOR_FRAGMENT } from '../webgl/ColorMesh.ts';
import { createProgram, PROJECT, useProgram, type Program, type View } from '../webgl/gl.ts';
import { Mesh } from '../webgl/Mesh.ts';
import type { Shadows } from './Shadows.ts';

// O robô e o drone do laboratório, em 3D. As contas estão em labMachines.ts, e a forma, em labShapes.ts.

const VERTEX = `
  attribute vec3 aRest;    // o ponto na pose parada: x, altura e profundidade
  attribute vec3 aGuard;   // na guarda
  attribute vec3 aDuck;    // esquivando
  attribute vec4 aColor;
  uniform vec3 uPlace;     // lugar no mapa: x, altura e profundidade
  uniform vec3 uPose;      // quanto vale cada pose
  uniform vec2 uTurn;      // cosseno e seno do giro das hélices
  uniform float uLight;
  varying vec4 vColor;
  ${PROJECT}
  void main() {
    vec3 p = aRest * uPose.x + aGuard * uPose.y + aDuck * uPose.z;
    p = vec3(p.x * uTurn.x - p.z * uTurn.y, p.y, p.x * uTurn.y + p.z * uTurn.x);
    float depth = uPlace.z + p.z;
    gl_Position = project(vec3(uPlace.x + p.x, uPlace.y - p.y, depth), depth);
    vColor = vec4(aColor.rgb * uLight, 1.);
  }`;
/** O que sobra de luz em uma sala trancada. */
const UNLIT = 0.3;

/** Desenha os de cada módulo do laboratório. */
export class LabMachines3D {
  private readonly program: Program;
  private readonly shapes = new LabShapes();
  private readonly mesh: Mesh;

  constructor(private readonly gl: WebGLRenderingContext, private readonly units: readonly LabUnit[]) {
    this.program = createProgram(gl, VERTEX, COLOR_FRAGMENT, ['aRest', 'aGuard', 'aDuck', 'aColor']);
    this.mesh = new Mesh(gl, this.shapes, [3, 3, 3]);
  }

  draw(view: View, rooms: ReadonlySet<Room>): void {
    const { gl, mesh, shapes, program: { uniforms } } = this;
    let ready = false;
    for (const { room, x, floor, dodge, height, blades } of this.units) {
      if (!rooms.has(room)) continue;
      if (!ready) {
        useProgram(gl, this.program, view);
        mesh.bind();
        ready = true;
      }
      const base = floorY(floor);
      gl.uniform1f(uniforms.uLight!, room.locked ? UNLIT : 1);
      gl.uniform2f(uniforms.uTurn!, 1, 0);
      gl.uniform3f(uniforms.uPose!, ...poseWeights(dodge));
      gl.uniform3f(uniforms.uPlace!, x + LAB.robot.x, base, LAB.robot.depth);
      mesh.draw(shapes.robot);
      const [droneX, droneY] = [x + LAB.drone.x, base - height];
      gl.uniform3f(uniforms.uPose!, 1, 0, 0);
      gl.uniform3f(uniforms.uPlace!, droneX, droneY, LAB.drone.depth);
      mesh.draw(shapes.drone);
      MOTORS.forEach(([aside, up, front], i) => {
        // Vizinhas giram ao contrário, como em um drone de verdade
        const angle = (i === 0 || i === 3 ? 1 : -1) * blades + 0.6 + i;
        gl.uniform2f(uniforms.uTurn!, Math.cos(angle), Math.sin(angle));
        gl.uniform3f(uniforms.uPlace!, droneX + aside, droneY - up, LAB.drone.depth - front);
        mesh.draw(shapes.blade);
      });
    }
  }

  /** As manchas no chão. A do drone encolhe quando ele sobe. */
  addShadows(shadows: Shadows, rooms: ReadonlySet<Room>): void {
    for (const { room, x, floor, height } of this.units) {
      if (!rooms.has(room)) continue;
      const y = floorY(floor) - 0.8;
      shadows.add(x + LAB.robot.x + 2, y, LAB.robot.depth, 24, 27);
      const size = 30 / (1 + height / 90);
      shadows.add(x + LAB.drone.x, y, LAB.drone.depth, size, size);
    }
  }
}
